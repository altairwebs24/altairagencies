import { createServerFn } from "@tanstack/react-start";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Database, Tables } from "@/integrations/supabase/types";
import { isEligiblePortfolioProject } from "@/lib/business-rules";

type Partner = Tables<"partners">;
type Lead = Tables<"leads">;
type Conversion = Tables<"conversions">;
type Project = Tables<"projects">;

export type AdminOverview = {
  partners: Array<Partner & { leads: number; earned: number }>;
  leads: Array<Lead & { partner_name: string | null }>;
  conversions: Array<Conversion & { partner_name: string; lead_name: string }>;
  projects: Project[];
};

async function assertAdmin(supabase: SupabaseClient<Database>, userId: string): Promise<void> {
  const { data, error } = await supabase.rpc("has_role", {
    _user_id: userId,
    _role: "admin",
  });
  if (error || !data) throw new Error("Administrator access required.");
}

export const getAdminOverview = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<AdminOverview> => {
    await assertAdmin(context.supabase, context.userId);

    const [partnersResult, leadsResult, conversionsResult, projectsResult] = await Promise.all([
      context.supabase.from("partners").select("*").order("created_at", { ascending: false }).limit(500),
      context.supabase.from("leads").select("*").order("created_at", { ascending: false }).limit(500),
      context.supabase.from("conversions").select("*").order("created_at", { ascending: false }).limit(500),
      context.supabase.from("projects").select("*").order("sort_order", { ascending: true }).limit(200),
    ]);

    if (partnersResult.error || leadsResult.error || conversionsResult.error || projectsResult.error) {
      throw new Error("We could not load the admin dashboard.");
    }

    const partners = partnersResult.data ?? [];
    const leads = leadsResult.data ?? [];
    const conversions = conversionsResult.data ?? [];
    const projects = projectsResult.data ?? [];
    const partnerById = new Map(partners.map((partner) => [partner.id, partner]));
    const leadById = new Map(leads.map((lead) => [lead.id, lead]));
    const leadCounts = new Map<string, number>();
    const earnings = new Map<string, number>();

    for (const lead of leads) {
      if (lead.partner_id) leadCounts.set(lead.partner_id, (leadCounts.get(lead.partner_id) ?? 0) + 1);
    }
    for (const conversion of conversions) {
      if (conversion.status === "active") {
        earnings.set(
          conversion.partner_id,
          (earnings.get(conversion.partner_id) ?? 0) + conversion.amount_zar,
        );
      }
    }

    return {
      partners: partners.map((partner) => ({
        ...partner,
        leads: leadCounts.get(partner.id) ?? 0,
        earned: earnings.get(partner.id) ?? 0,
      })),
      leads: leads.map((lead) => ({
        ...lead,
        partner_name: lead.partner_id ? (partnerById.get(lead.partner_id)?.name ?? null) : null,
      })),
      conversions: conversions.map((conversion) => ({
        ...conversion,
        partner_name: partnerById.get(conversion.partner_id)?.name ?? "Unknown partner",
        lead_name: leadById.get(conversion.lead_id)?.name ?? "Unknown client",
      })),
      projects,
    };
  });

const partnerStatusSchema = z.object({
  id: z.string().uuid(),
  status: z.enum(["pending", "approved", "rejected", "suspended"]),
});

function newPartnerCode(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  return Array.from(crypto.getRandomValues(new Uint8Array(8)), (value) => alphabet[value % alphabet.length] ?? "A").join("");
}

export const updatePartnerStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => partnerStatusSchema.parse(input))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);

    const { data: partner, error: partnerError } = await context.supabase
      .from("partners")
      .select("id, code")
      .eq("id", data.id)
      .maybeSingle();
    if (partnerError || !partner) throw new Error("Partner application not found.");

    let code = partner.code;
    if (data.status === "approved" && !code) {
      for (let attempt = 0; attempt < 10; attempt += 1) {
        const candidate = newPartnerCode();
        const { data: existing, error } = await context.supabase
          .from("partners")
          .select("id")
          .eq("code", candidate)
          .maybeSingle();
        if (error) throw new Error("We could not approve this partner right now.");
        if (!existing) {
          code = candidate;
          break;
        }
      }
      if (!code) throw new Error("We could not generate a partner code. Please try again.");
    }

    const { error } = await context.supabase
      .from("partners")
      .update({ status: data.status, code })
      .eq("id", data.id);
    if (error) throw new Error("We could not update this partner application.");
    return { ok: true };
  });

const leadStatusSchema = z.object({
  id: z.string().uuid(),
  status: z.enum(["new", "contacted", "lost"]),
});

export const updateLeadStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => leadStatusSchema.parse(input))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const { data: updated, error } = await context.supabase
      .from("leads")
      .update({ status: data.status })
      .eq("id", data.id)
      .neq("status", "converted")
      .select("id")
      .maybeSingle();
    if (error || !updated) throw new Error("We could not update this quote request.");
    return { ok: true };
  });

export const recordLeadDeposit = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.rpc("record_lead_deposit_for_admin", {
      p_lead_id: data.id,
      p_admin_user_id: context.userId,
    });
    if (error) throw new Error(error.message || "We could not record this deposit.");
    return { ok: true };
  });

export const reverseConversion = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.rpc("reverse_conversion_for_admin", {
      p_conversion_id: data.id,
      p_admin_user_id: context.userId,
    });
    if (error) throw new Error(error.message || "We could not reverse this conversion.");
    return { ok: true };
  });

const projectInputSchema = z.object({
  name: z.string().trim().min(2).max(80),
  url: z.string().trim().url(),
});

export const addProject = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => projectInputSchema.parse(input))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    if (!isEligiblePortfolioProject(data.name, data.url)) {
      throw new Error("Enter a secure HTTPS link and an eligible project name.");
    }

    const { data: lastProject, error: readError } = await context.supabase
      .from("projects")
      .select("sort_order")
      .order("sort_order", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (readError) throw new Error("We could not add this project right now.");

    const { error } = await context.supabase.from("projects").insert({
      id: crypto.randomUUID(),
      name: data.name,
      url: data.url,
      sort_order: (lastProject?.sort_order ?? 0) + 1,
      visible: true,
    });
    if (error) throw new Error("We could not add this project right now.");
    return { ok: true };
  });

const updateProjectSchema = projectInputSchema.extend({
  id: z.string().min(1).max(40),
  visible: z.boolean(),
});

export const updateProject = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => updateProjectSchema.parse(input))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    if (!isEligiblePortfolioProject(data.name, data.url)) {
      throw new Error("Enter a secure HTTPS link and an eligible project name.");
    }
    const { error } = await context.supabase
      .from("projects")
      .update({ name: data.name, url: data.url, visible: data.visible })
      .eq("id", data.id);
    if (error) throw new Error("We could not save this project.");
    return { ok: true };
  });

export const deleteProject = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ id: z.string().min(1).max(40) }).parse(input))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const { data: project, error: readError } = await context.supabase
      .from("projects")
      .select("thumb_key")
      .eq("id", data.id)
      .maybeSingle();
    if (readError || !project) throw new Error("Project not found.");
    if (project.thumb_key?.startsWith("thumbs/")) {
      const { error } = await context.supabase.storage
        .from("altairagency24-media")
        .remove([project.thumb_key]);
      if (error) throw new Error("We could not remove this project image.");
    }
    const { error } = await context.supabase.from("projects").delete().eq("id", data.id);
    if (error) throw new Error("We could not delete this project.");
    return { ok: true };
  });

const thumbnailSchema = z.object({
  id: z.string().min(1).max(40),
  thumb_key: z.string().min(1).max(300),
});

export const setProjectThumbnail = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => thumbnailSchema.parse(input))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    if (!data.thumb_key.startsWith(`thumbs/${data.id}/`)) {
      throw new Error("Invalid project image path.");
    }
    const { data: project, error: readError } = await context.supabase
      .from("projects")
      .select("thumb_key")
      .eq("id", data.id)
      .maybeSingle();
    if (readError || !project) throw new Error("Project not found.");
    const { error } = await context.supabase
      .from("projects")
      .update({ thumb_key: data.thumb_key })
      .eq("id", data.id);
    if (error) throw new Error("We could not save this project image.");
    if (project.thumb_key?.startsWith("thumbs/") && project.thumb_key !== data.thumb_key) {
      await context.supabase.storage.from("altairagency24-media").remove([project.thumb_key]);
    }
    return { ok: true };
  });

export const clearProjectThumbnail = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ id: z.string().min(1).max(40) }).parse(input))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const { data: project, error: readError } = await context.supabase
      .from("projects")
      .select("thumb_key")
      .eq("id", data.id)
      .maybeSingle();
    if (readError || !project) throw new Error("Project not found.");
    if (project.thumb_key?.startsWith("thumbs/")) {
      const { error } = await context.supabase.storage
        .from("altairagency24-media")
        .remove([project.thumb_key]);
      if (error) throw new Error("We could not remove this project image.");
    }
    const { error } = await context.supabase
      .from("projects")
      .update({ thumb_key: null })
      .eq("id", data.id);
    if (error) throw new Error("We could not update this project.");
    return { ok: true };
  });

export const reorderProjects = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ ids: z.array(z.string().min(1).max(40)).max(200) }).parse(input))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.rpc("reorder_projects_for_admin", {
      p_ids: data.ids,
      p_admin_user_id: context.userId,
    });
    if (error) throw new Error("We could not save the project order.");
    return { ok: true };
  });

export const registerPartner = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({
    name: z.string().trim().min(2).max(80),
    phone: z.string().regex(/^\+?[\d\s()-]{7,20}$/),
    payout_method: z.enum(["Bank transfer", "Cash send", "E-wallet"]),
    channel: z.string().trim().min(2).max(80),
  }).parse(input))
  .handler(async ({ data, context }) => {
    const { data: isPartner, error: roleError } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "partner",
    });
    if (roleError || !isPartner) throw new Error("Partner sign-in required.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.rpc("register_partner_for_user", {
      p_user_id: context.userId,
      p_name: data.name,
      p_phone: data.phone,
      p_payout_method: data.payout_method,
      p_channel: data.channel,
    });
    if (error) throw new Error(error.message || "We could not submit your application.");
    return { ok: true };
  });

export const getPartnerDashboard = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: isPartner, error: roleError } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "partner",
    });
    if (roleError || !isPartner) throw new Error("Partner access required.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin.rpc("partner_dashboard_for_user", {
      p_user_id: context.userId,
    });
    if (error) throw new Error(error.message || "We could not load your partner dashboard.");
    return data;
  });