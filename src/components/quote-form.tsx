import { useEffect, useRef, useState, type FormEvent } from "react";
import { useServerFn } from "@tanstack/react-start";
import { ArrowRight } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { REFERRAL_CODE_PATTERN, REFERRAL_STORAGE_KEY, REFERRAL_TTL_MS } from "@/lib/business-rules";
import { submitQuote } from "@/lib/public.functions";

type StoredReferral = { code: string; capturedAt: number };

function readStoredReferral(): StoredReferral | null {
  try {
    const raw = window.localStorage.getItem(REFERRAL_STORAGE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (
      parsed &&
      typeof parsed === "object" &&
      "code" in parsed &&
      "capturedAt" in parsed &&
      typeof parsed.code === "string" &&
      typeof parsed.capturedAt === "number" &&
      REFERRAL_CODE_PATTERN.test(parsed.code) &&
      Date.now() - parsed.capturedAt < REFERRAL_TTL_MS
    ) {
      return { code: parsed.code, capturedAt: parsed.capturedAt };
    }
    window.localStorage.removeItem(REFERRAL_STORAGE_KEY);
  } catch {
    // Browser storage is optional.
  }
  return null;
}

export function QuoteForm() {
  const formRef = useRef<HTMLFormElement>(null);
  const [referral, setReferral] = useState<StoredReferral | null>(null);
  const [refCode, setRefCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [messageStatus, setMessageStatus] = useState<"success" | "error">("success");
  const sendQuote = useServerFn(submitQuote);

  useEffect(() => {
    const stored = readStoredReferral();
    setReferral(stored);
    if (stored) setRefCode(stored.code);
  }, []);

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setMessage("");
    setMessageStatus("error");
    const form = event.currentTarget;
    const values = new FormData(form);
    const code = String(values.get("ref_code") ?? "").trim();
    if (code && !REFERRAL_CODE_PATTERN.test(code)) {
      setMessage("That referral code does not look right. Check it or leave it blank.");
      return;
    }

    setBusy(true);
    try {
      await sendQuote({
        data: {
          name: String(values.get("name") ?? ""),
          email: String(values.get("email") ?? ""),
          phone: String(values.get("phone") ?? ""),
          business_type: String(values.get("business_type") ?? ""),
          message: String(values.get("message") ?? ""),
          ref_code: code,
          ref_captured_at:
            code && referral?.code === code.toUpperCase() ? referral.capturedAt : code ? Date.now() : null,
          website: String(values.get("website") ?? ""),
        },
      });
      form.reset();
      setRefCode(referral?.code ?? "");
      setMessageStatus("success");
      setMessage("Thank you. We have your request and will reply soon.");
      toast.success("Quote request sent");
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Something went wrong. Please try again.";
      setMessageStatus("error");
      setMessage(errorMessage);
      toast.error(errorMessage);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="agency-form agency-quote-form" onSubmit={onSubmit} ref={formRef}>
      <div className="agency-form-heading">
        <span className="agency-kicker">Start a conversation</span>
        <h2>Get a free quote</h2>
        <p>Tell us what you have in mind. We’ll come back with a clear next step.</p>
      </div>
      <div className="agency-form-grid">
        <label className="agency-field">
          <span>Your name</span>
          <Input name="name" autoComplete="name" required maxLength={80} />
        </label>
        <label className="agency-field">
          <span>Email</span>
          <Input name="email" type="email" autoComplete="email" required />
        </label>
        <label className="agency-field">
          <span>WhatsApp or phone</span>
          <Input name="phone" type="tel" autoComplete="tel" placeholder="+27 …" required />
        </label>
        <label className="agency-field">
          <span>Type of business <small>Optional</small></span>
          <Input name="business_type" maxLength={80} />
        </label>
      </div>
      <label className="agency-field">
        <span>What do you need?</span>
        <Textarea
          name="message"
          required
          maxLength={2000}
          placeholder="Tell us about your business and the website you have in mind."
          rows={5}
        />
      </label>
      <label className="agency-field">
        <span>Partner / referral code <small>Optional</small></span>
        <Input
          name="ref_code"
          maxLength={16}
          autoCapitalize="characters"
          value={refCode}
          onChange={(event) => setRefCode(event.currentTarget.value.toUpperCase())}
        />
        <small>Filled in automatically when someone referred you.</small>
      </label>
      <Input
        className="agency-honeypot"
        name="website"
        tabIndex={-1}
        autoComplete="off"
        aria-hidden="true"
      />
      {message ? <p className={`agency-form-message${messageStatus === "success" ? " is-success" : ""}`} role="status">{message}</p> : null}
      <div className="agency-form-actions">
        <Button type="submit" size="lg" disabled={busy}>
          {busy ? "Sending…" : "Send my request"} <ArrowRight aria-hidden="true" />
        </Button>
        <span className="agency-muted">No obligation. Just a first conversation.</span>
      </div>
    </form>
  );
}