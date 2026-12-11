import { createServerFn } from "@tanstack/react-start";
import { getRequestHeader } from "@tanstack/react-start/server";
import { createClient } from "@supabase/supabase-js";
import { queryOptions } from "@tanstack/react-query";
import { z } from "zod";

import type { Database } from "@/integrations/supabase/types";
import { REFERRAL_CODE_PATTERN } from "@/lib/business-rules";

function createPublicClient(url: string, key: string) {
  return createClient<Database>(url, key, {
    auth: {
      storage: undefined,
      persistSession: false,
      autoRefreshToken: false,
    },
    global: {
      fetch: (input, init) => {
        const headers = new Headers(
          typeof Request !== "undefined" && input instanceof Request ? input.headers : undefined,
        );
        if (init?.headers) {
          new Headers(init.headers).forEach((value, name) => headers.set(name, value));
        }
        if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`) {
          headers.delete("Authorization");
        }
        headers.set("apikey", key);
        return fetch(input, { ...init, headers });
      },
    },
  });
}

const publicProjectsFunction = createServerFn({ method: "GET" }).handler(async () => {
  const url = process.env["SUPABASE_URL"];
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
  if (!url || !key) throw new Error("The project data service is not configured.");

  const { data, error } = await createPublicClient(url, key)
    .from("projects")
    .select("id, name, url, thumb_key, sort_order, visible, created_at")
    .eq("visible", true)
    .order("sort_order", { ascending: true })
    .limit(200);
  if (error) throw new Error("We could not load the project list right now.");

  const projects = data ?? [];
  const newest = [...projects]
    .sort((left, right) => Date.parse(right.created_at) - Date.parse(left.created_at))
    .slice(0, 3)
    .map((project) => project.id);

  return { projects, newest };
});

export const publicProjectsQueryOptions = queryOptions({
  queryKey: ["agency", "public-projects"],
  queryFn: () => publicProjectsFunction(),
  staleTime: 60_000,
});

export const validateReferralCode = createServerFn({ method: "GET" })
  .inputValidator((input: unknown) => z.object({ code: z.string().max(16) }).parse(input))
  .handler(async ({ data }) => {
    if (!REFERRAL_CODE_PATTERN.test(data.code)) return { valid: false };
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: partner, error } = await supabaseAdmin
      .from("partners")
      .select("id")
      .eq("code", data.code.toUpperCase())
      .eq("status", "approved")
      .maybeSingle();
    if (error) return { valid: false };
    return { valid: Boolean(partner) };
  });

const quoteSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().email().max(320),
  phone: z.string().regex(/^\+?[\d\s()-]{7,20}$/),
  business_type: z.string().max(80),
  message: z.string().trim().min(5).max(2000),
  ref_code: z.string().max(16),
  ref_captured_at: z.number().int().positive().nullable(),
  website: z.string().max(200),
});

async function hashRateKey(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export const submitQuote = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => quoteSchema.parse(input))
  .handler(async ({ data }) => {
    const sourceIp =
      getRequestHeader("cf-connecting-ip") ??
      getRequestHeader("x-forwarded-for")?.split(",")[0]?.trim() ??
      "unknown";
    const rateKey = await hashRateKey(sourceIp);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.rpc("submit_quote", {
      p_name: data.name,
      p_email: data.email,
      p_phone: data.phone,
      p_business_type: data.business_type,
      p_message: data.message,
      p_ref_code: data.ref_code,
      p_ref_captured_at: new Date(data.ref_captured_at ?? Date.now()).toISOString(),
      p_website: data.website,
      p_rate_key: rateKey,
    });

    if (error) {
      const message = error.message.toLowerCase();
      if (message.includes("too many")) {
        throw new Error("Too many requests. Please try again later.");
      }
      if (message.includes("check your details")) {
        throw new Error("Please check your details and try again.");
      }
      throw new Error("We could not send your request right now. Please try again.");
    }
    return { ok: true };
  });