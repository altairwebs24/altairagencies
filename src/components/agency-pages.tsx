import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Check,
  Code2,
  Globe2,
  LayoutTemplate,
  MessageCircle,
  MonitorSmartphone,
  Search,
  ShieldCheck,
  UsersRound,
} from "lucide-react";
import { toast } from "sonner";

import logoAsset from "@/assets/logo.png.asset.json";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/contexts/auth-context";
import { QuoteForm } from "@/components/quote-form";
import { ProjectGrid } from "@/components/project-grid";
import { getPartnerDashboard, registerPartner } from "@/lib/admin.functions";
import { ADMIN_EMAIL, PAYOUT_OPTIONS } from "@/lib/business-rules";
import { publicProjectsQueryOptions } from "@/lib/public.functions";
import { supabase } from "@/integrations/supabase/client";

const reasons = [
  {
    icon: ShieldCheck,
    title: "Be taken seriously",
    copy: "A professional website tells people your business is real and reliable before they speak to you.",
  },
  {
    icon: Search,
    title: "Be found online",
    copy: "When people search for what you do, give them somewhere clear to find you.",
  },
  {
    icon: LayoutTemplate,
    title: "Show your work",
    copy: "Bring your products, projects, and services together in a place you can make your own.",
  },
  {
    icon: UsersRound,
    title: "Attract customers",
    copy: "Make it easy to call, message, or request a quote at any time of day.",
  },
];

const services = [
  { icon: LayoutTemplate, title: "Website design", copy: "Custom layouts that fit your brand and make your offer clear." },
  { icon: Code2, title: "Website development", copy: "Fast, reliable sites built to work properly and stay easy to manage." },
  { icon: MonitorSmartphone, title: "Mobile-friendly builds", copy: "Thoughtful layouts for phones, tablets, and desktop screens." },
  { icon: MessageCircle, title: "Quote and contact forms", copy: "Enquiry forms and WhatsApp links that make it simple to reach you." },
];

const process = [
  { title: "Get in touch", copy: "Tell us what your business needs, by form or WhatsApp." },
  { title: "Plan and design", copy: "We agree what the site needs, then shape the design." },
  { title: "Build and review", copy: "We build the site and work through your feedback." },
  { title: "Launch", copy: "Your website goes live and your customers can find it." },
];

function ContactLinks() {
  return (
    <div className="agency-contact-links">
      <a href="https://wa.me/27736627793" target="_blank" rel="noopener noreferrer">
        <MessageCircle aria-hidden="true" /> WhatsApp
      </a>
      <a href="tel:+27736627793">+27 73 662 7793</a>
      <a href="mailto:Altairwebs24@gmail.com">Altairwebs24@gmail.com</a>
      <a href="https://instagram.com/altairagency_24" target="_blank" rel="noopener noreferrer">
        Instagram <ArrowUpRight aria-hidden="true" />
      </a>
      <a href="https://www.tiktok.com/@altairagency" target="_blank" rel="noopener noreferrer">
        TikTok <ArrowUpRight aria-hidden="true" />
      </a>
    </div>
  );
}

export function AgencyHomePage() {
  const { data } = useSuspenseQuery(publicProjectsQueryOptions);
  const latestProjects = data.newest
    .map((id) => data.projects.find((project) => project.id === id))
    .filter((project) => project !== undefined);

  return (
    <>
      <section className="agency-hero">
        <div className="agency-container agency-hero-grid">
          <div className="agency-hero-copy">
            <span className="agency-kicker">South African website design + development</span>
            <h1>Websites that make your business <em>easy to trust</em> and easy to find.</h1>
            <p className="agency-lead">
              Altairagency24 builds fast, mobile-friendly websites that show off your work and bring in customers.
            </p>
            <div className="agency-actions">
              <Button asChild size="lg">
                <Link to="/contact">Get a free quote <ArrowRight aria-hidden="true" /></Link>
              </Button>
              <Button asChild variant="outline" size="lg">
                <Link to="/portfolio">View our work <ArrowDownRight aria-hidden="true" /></Link>
              </Button>
            </div>
            <p className="agency-hero-note"><span /> Designed for real businesses. Built for real customers.</p>
          </div>
          <div className="agency-hero-art">
            <img src={logoAsset.url} alt="ALTAIRAGENCY24 globe logo" />
            <div className="agency-hero-caption">
              <span>Independent web studio</span>
              <span>Johannesburg · South Africa</span>
            </div>
          </div>
        </div>
        <div className="agency-container agency-hero-bottom">
          <span>Websites with a purpose.</span>
          <span>01 / 04</span>
        </div>
      </section>

      <section className="agency-section agency-section-tight">
        <div className="agency-container">
          <div className="agency-section-heading">
            <div>
              <span className="agency-kicker">Make your first impression count</span>
              <h2>Why your business needs <em>a website</em></h2>
            </div>
            <p className="agency-lead">Customers look online first. A good website works for you around the clock.</p>
          </div>
          <div className="agency-service-grid">
            {reasons.map(({ icon: Icon, title, copy }, index) => (
              <article className="agency-card agency-reason-card" key={title}>
                <span className="agency-card-index">0{index + 1}</span>
                <Icon aria-hidden="true" />
                <h3>{title}</h3>
                <p>{copy}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="agency-section agency-dark-band">
        <div className="agency-container">
          <div className="agency-section-heading">
            <div>
              <span className="agency-kicker">Built around your business</span>
              <h2>What we <em>do</em></h2>
            </div>
            <p className="agency-lead">A clear, capable website from the first sketch to the live link.</p>
          </div>
          <div className="agency-service-grid">
            {services.map(({ icon: Icon, title, copy }, index) => (
              <article className="agency-card agency-dark-card" key={title}>
                <span className="agency-card-index">0{index + 1}</span>
                <Icon aria-hidden="true" />
                <h3>{title}</h3>
                <p>{copy}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="agency-section">
        <div className="agency-container">
          <div className="agency-section-heading">
            <div>
              <span className="agency-kicker">A straightforward process</span>
              <h2>How it <em>works</em></h2>
            </div>
          </div>
          <ol className="agency-process-grid">
            {process.map((step, index) => (
              <li key={step.title}>
                <span className="agency-process-number">0{index + 1}</span>
                <h3>{step.title}</h3>
                <p>{step.copy}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="agency-section agency-dark-band agency-work-band">
        <div className="agency-container">
          <div className="agency-section-heading">
            <div>
              <span className="agency-kicker">Selected projects</span>
              <h2>Work that <em>speaks</em></h2>
            </div>
            <Button asChild variant="outline" size="lg" className="agency-light-button">
              <Link to="/portfolio">Explore all work <ArrowUpRight aria-hidden="true" /></Link>
            </Button>
          </div>
          <ProjectGrid projects={latestProjects} />
        </div>
      </section>

      <section className="agency-section">
        <div className="agency-container agency-contact-layout">
          <div className="agency-contact-copy">
            <span className="agency-kicker">The next step</span>
            <h2>Let’s build <em>your website</em></h2>
            <p className="agency-lead">Tell us what you need and we’ll come back with a quote. Or reach us directly:</p>
            <ContactLinks />
          </div>
          <QuoteForm />
        </div>
      </section>
    </>
  );
}

export function PortfolioPage() {
  const { data } = useSuspenseQuery(publicProjectsQueryOptions);

  return (
    <>
      <section className="agency-page-intro">
        <div className="agency-container agency-page-intro-inner">
          <div>
            <span className="agency-kicker">A selection of live websites</span>
            <h1>Our <em>work</em></h1>
          </div>
          <p className="agency-lead">Websites we have designed and built. Each project opens its live site.</p>
        </div>
      </section>
      <section className="agency-section">
        <div className="agency-container">
          <ProjectGrid projects={data.projects} />
        </div>
      </section>
      <section className="agency-section agency-dark-band agency-inline-cta">
        <div className="agency-container agency-inline-cta-inner">
          <h2>Have a project in mind?</h2>
          <Button asChild variant="outline" size="lg" className="agency-light-button">
            <Link to="/contact">Start a conversation <ArrowRight aria-hidden="true" /></Link>
          </Button>
        </div>
      </section>
    </>
  );
}

export function ContactPage() {
  return (
    <>
      <section className="agency-page-intro">
        <div className="agency-container agency-page-intro-inner">
          <div>
            <span className="agency-kicker">Tell us what you need</span>
            <h1>Get a <em>quote</em></h1>
          </div>
          <p className="agency-lead">We’ll come back with a clear next step for your website.</p>
        </div>
      </section>
      <section className="agency-section">
        <div className="agency-container agency-contact-layout">
          <div className="agency-contact-copy">
            <span className="agency-kicker">Or reach us directly</span>
            <h2>Let’s talk about <em>your business</em></h2>
            <p className="agency-lead">Choose the way that works best for you. We’ll be glad to hear what you’re building.</p>
            <ContactLinks />
          </div>
          <QuoteForm />
        </div>
      </section>
    </>
  );
}

const partnerSteps = [
  { title: "Apply", copy: "Fill in the short form. We review every application ourselves." },
  { title: "Share your link or code", copy: "Send your personal referral details to businesses that need a website." },
  { title: "Earn after the deposit", copy: "When your referred client pays a deposit, your commission is confirmed." },
];

const partnerFaqs = [
  ["Who can apply?", "Anyone can apply. We review every application and approve partners ourselves."],
  ["How do I get paid?", "You earn commission when a client you referred pays a deposit. We pay out using the method you choose when you apply."],
  ["When does a referral count?", "A referral counts as converted once the client has paid a deposit and we have recorded it."],
  ["How much do I earn?", "You earn R50 for each of your first five converted referrals, then R100 for every additional converted referral."],
  ["How are my referrals tracked?", "Share your link or code. A link referral is saved in the visitor’s browser for 60 days and added to their quote request."],
  ["Where can I see my results?", "Once approved, your dashboard shows your link, code, referred leads, conversions, and earned commission."],
  ["What does a website cost?", "Pricing details are shared with approved partners inside the partner dashboard."],
];

function PartnerApplicationForm() {
  const { user, role, loading, refreshRole } = useAuth();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [partnerProfile, setPartnerProfile] = useState<"checking" | "exists" | "missing">("checking");
  const getPartner = useServerFn(getPartnerDashboard);
  const createPartnerProfile = useServerFn(registerPartner);

  useEffect(() => {
    let active = true;
    if (!user || role !== "partner") {
      setPartnerProfile("missing");
      return () => {
        active = false;
      };
    }
    setPartnerProfile("checking");
    void getPartner().then(() => {
      if (active) setPartnerProfile("exists");
    }).catch((error: unknown) => {
      if (!active) return;
      const missing = error instanceof Error && error.message.toLowerCase().includes("not found");
      setPartnerProfile(missing ? "missing" : "missing");
    });
    return () => {
      active = false;
    };
  }, [getPartner, role, user]);

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setMessage("");
    const values = new FormData(event.currentTarget);
    const password = String(values.get("password") ?? "");
    const confirm = String(values.get("confirm") ?? "");
    if (password !== confirm) {
      setMessage("The passwords do not match.");
      return;
    }

    setBusy(true);
    const { data, error } = await supabase.auth.signUp({
      email: String(values.get("email") ?? "").trim(),
      password,
      options: {
        emailRedirectTo: window.location.origin,
        data: {
          name: String(values.get("name") ?? "").trim(),
          phone: String(values.get("phone") ?? "").trim(),
          payout_method: String(values.get("payout_method") ?? ""),
          channel: String(values.get("channel") ?? "").trim(),
        },
      },
    });
    setBusy(false);

    if (error) {
      setMessage(error.message.toLowerCase().includes("already")
        ? "An account with this email already exists. Try signing in."
        : "We could not submit your application. Please check your details and try again.");
      return;
    }

    if (data.session) {
      const newRole = await refreshRole();
      if (newRole === "partner") {
        await navigate({ to: "/partner" });
        return;
      }
    }
    setMessage("Application started. Check your email to confirm your account, then sign in to see your status.");
    toast.success("Check your email to confirm your account");
  };

  if (loading) return <div className="agency-panel"><p className="agency-muted">Checking your account…</p></div>;
  if (user && role === "partner") {
    if (partnerProfile === "checking") {
      return <div className="agency-panel"><p className="agency-muted">Checking your application…</p></div>;
    }
    if (partnerProfile === "missing") {
      return (
        <form className="agency-form agency-panel" onSubmit={async (event) => {
          event.preventDefault();
          setMessage("");
          const values = new FormData(event.currentTarget);
          const payoutMethod = PAYOUT_OPTIONS.find((option) => option === String(values.get("payout_method") ?? ""));
          if (!payoutMethod) {
            setMessage("Choose a payout method.");
            return;
          }
          setBusy(true);
          try {
            await createPartnerProfile({
              data: {
                name: String(values.get("name") ?? ""),
                phone: String(values.get("phone") ?? ""),
                payout_method: payoutMethod,
                channel: String(values.get("channel") ?? ""),
              },
            });
            setPartnerProfile("exists");
            toast.success("Partner application submitted");
          } catch (error) {
            const text = error instanceof Error ? error.message : "We could not submit your application.";
            setMessage(text);
            toast.error(text);
          } finally {
            setBusy(false);
          }
        }}>
          <div className="agency-form-heading">
            <span className="agency-kicker">Complete your application</span>
            <h2>Partner details</h2>
          </div>
          <label className="agency-field"><span>Full name</span><Input name="name" required minLength={2} maxLength={80} /></label>
          <label className="agency-field"><span>WhatsApp or phone</span><Input name="phone" type="tel" required /></label>
          <label className="agency-field">
            <span>Preferred payout method</span>
            <select className="agency-select" name="payout_method" required defaultValue="">
              <option value="" disabled>Choose one</option>
              {PAYOUT_OPTIONS.map((option) => <option key={option}>{option}</option>)}
            </select>
          </label>
          <label className="agency-field"><span>How will you promote us?</span><Input name="channel" required minLength={2} maxLength={80} /></label>
          {message ? <p className="agency-form-message" role="status">{message}</p> : null}
          <Button type="submit" size="lg" disabled={busy}>{busy ? "Submitting…" : "Submit application"} <ArrowRight aria-hidden="true" /></Button>
        </form>
      );
    }
    return (
      <div className="agency-panel agency-application-panel">
        <span className="agency-kicker">You already have an account</span>
        <h2>Your partner application</h2>
        <p>Open your dashboard to see your status and referral details.</p>
        <Button asChild><Link to="/partner">Go to my dashboard <ArrowRight aria-hidden="true" /></Link></Button>
      </div>
    );
  }
  if (user && role === "admin") {
    return (
      <div className="agency-panel agency-application-panel">
        <span className="agency-kicker">Administrator account</span>
        <h2>Partner applications are separate</h2>
        <p>Sign out of the administrator account before applying to the partner program.</p>
      </div>
    );
  }
  if (user && !role) {
    return (
      <div className="agency-panel agency-application-panel">
        <span className="agency-kicker">Account access</span>
        <h2>This account cannot apply</h2>
        <p>Sign out and apply with a partner account, or contact Altairagency24 for help.</p>
      </div>
    );
  }

  return (
    <form className="agency-form agency-panel" onSubmit={onSubmit}>
      <div className="agency-form-heading">
        <span className="agency-kicker">Join the program</span>
        <h2>Apply to become a partner</h2>
        <p>Applications are reviewed by Altairagency24.</p>
      </div>
      <label className="agency-field">
        <span>Full name</span>
        <Input name="name" autoComplete="name" required minLength={2} maxLength={80} />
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
        <span>Preferred payout method</span>
        <select className="agency-select" name="payout_method" required defaultValue="">
          <option value="" disabled>Choose one</option>
          {PAYOUT_OPTIONS.map((option) => <option key={option}>{option}</option>)}
        </select>
      </label>
      <label className="agency-field">
        <span>How will you promote us?</span>
        <small>For example WhatsApp, Instagram, TikTok, or word of mouth.</small>
        <Input name="channel" required minLength={2} maxLength={80} />
      </label>
      <div className="agency-form-grid">
        <label className="agency-field">
          <span>Password</span>
          <Input name="password" type="password" autoComplete="new-password" minLength={8} maxLength={72} required />
        </label>
        <label className="agency-field">
          <span>Confirm password</span>
          <Input name="confirm" type="password" autoComplete="new-password" required />
        </label>
      </div>
      {message ? <p className="agency-form-message" role="status">{message}</p> : null}
      <Button type="submit" size="lg" disabled={busy}>
        {busy ? "Submitting…" : "Submit application"} <ArrowRight aria-hidden="true" />
      </Button>
      <p className="agency-form-footnote">Already applied? <Link to="/auth">Sign in</Link></p>
    </form>
  );
}

export function AffiliatesPage() {
  return (
    <>
      <section className="agency-page-intro">
        <div className="agency-container agency-page-intro-inner">
          <div>
            <span className="agency-kicker">Introduce good businesses to good websites</span>
            <h1>Partner <em>program</em></h1>
          </div>
          <p className="agency-lead">Know a business that needs a website? Introduce them to Altairagency24 and get paid when they pay a deposit.</p>
        </div>
      </section>

      <section className="agency-section agency-section-tight">
        <div className="agency-container agency-partner-steps">
          {partnerSteps.map((step, index) => (
            <article className="agency-partner-step" key={step.title}>
              <span className="agency-process-number">0{index + 1}</span>
              <h2>{step.title}</h2>
              <p>{step.copy}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="agency-section agency-dark-band">
        <div className="agency-container agency-rules-layout">
          <div>
            <span className="agency-kicker">The details</span>
            <h2>Program <em>rules</em></h2>
          </div>
          <ul className="agency-rules-list">
            <li><Check aria-hidden="true" /> R50 for each of your first five converted referrals.</li>
            <li><Check aria-hidden="true" /> R100 for every additional converted referral after that.</li>
            <li><Check aria-hidden="true" /> A referral converts only after the client pays a deposit.</li>
            <li><Check aria-hidden="true" /> Applications are reviewed and approved by Altairagency24.</li>
            <li><Check aria-hidden="true" /> Your dashboard shows leads, conversions, and earned commission.</li>
          </ul>
        </div>
      </section>

      <section className="agency-section">
        <div className="agency-container agency-faq-layout">
          <div>
            <span className="agency-kicker">Good questions</span>
            <h2>Questions, <em>answered</em></h2>
            <div className="agency-faq-list">
              {partnerFaqs.map(([question, answer]) => (
                <details key={question}>
                  <summary>{question}</summary>
                  <p>{answer}</p>
                </details>
              ))}
            </div>
          </div>
          <PartnerApplicationForm />
        </div>
      </section>
    </>
  );
}

export function SignInPage() {
  const navigate = useNavigate();
  const { user, role, loading, refreshRole } = useAuth();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    const values = new FormData(event.currentTarget);
    const { error } = await supabase.auth.signInWithPassword({
      email: String(values.get("email") ?? "").trim(),
      password: String(values.get("password") ?? ""),
    });
    setBusy(false);

    if (error) {
      setMessage(error.message.toLowerCase().includes("confirmed")
        ? "Please confirm your email address before signing in."
        : "Incorrect email or password.");
      return;
    }

    const nextRole = await refreshRole();
    if (nextRole === "admin") await navigate({ to: "/admin" });
    else if (nextRole === "partner") await navigate({ to: "/partner" });
    else setMessage("This account does not have partner or administrator access.");
  };

  if (loading) {
    return <section className="agency-section"><div className="agency-container agency-narrow"><p className="agency-muted">Checking your account…</p></div></section>;
  }
  if (user && role) {
    return (
      <section className="agency-section">
        <div className="agency-container agency-narrow agency-panel agency-application-panel">
          <span className="agency-kicker">You’re signed in</span>
          <h1>Welcome back</h1>
          <p>Open your {role === "admin" ? "admin" : "partner"} dashboard.</p>
          <Button asChild><Link to={role === "admin" ? "/admin" : "/partner"}>Open dashboard <ArrowRight aria-hidden="true" /></Link></Button>
        </div>
      </section>
    );
  }

  return (
    <section className="agency-section agency-auth-section">
      <div className="agency-container agency-auth-layout">
        <div className="agency-auth-aside">
          <img src={logoAsset.url} alt="ALTAIRAGENCY24 globe mark" />
          <span className="agency-kicker">Partner and administrator access</span>
          <h1>Sign <em>in</em></h1>
          <p className="agency-lead">Continue to your Altairagency24 account.</p>
        </div>
        <form className="agency-form agency-panel" onSubmit={onSubmit}>
          <label className="agency-field">
            <span>Email</span>
            <Input name="email" type="email" autoComplete="email" required />
          </label>
          <label className="agency-field">
            <span>Password</span>
            <Input name="password" type="password" autoComplete="current-password" required />
          </label>
          {message ? <p className="agency-form-message" role="status">{message}</p> : null}
          <Button type="submit" size="lg" disabled={busy}>
            {busy ? "Signing in…" : "Sign in"} <ArrowRight aria-hidden="true" />
          </Button>
          <p className="agency-form-footnote">New to the program? <Link to="/affiliates">Apply to become a partner</Link></p>
          <p className="agency-form-footnote">Administrator account? <Link to="/admin-setup">Set it up here</Link></p>
        </form>
      </div>
    </section>
  );
}

export function AdminSetupPage() {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const email = String(values.get("email") ?? "").trim();
    const password = String(values.get("password") ?? "");
    if (email.toLowerCase() !== ADMIN_EMAIL.toLowerCase()) {
      setMessage(`Use the administrator email address: ${ADMIN_EMAIL}.`);
      return;
    }

    setBusy(true);
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: { emailRedirectTo: window.location.origin },
    });
    setBusy(false);

    if (error) {
      setMessage(error.message.toLowerCase().includes("already")
        ? "An account already exists for this address. Sign in after confirming the email."
        : "We could not start administrator setup. Check the email and password and try again.");
      return;
    }
    setMessage("Check your email to confirm the administrator account, then sign in to open the admin dashboard.");
    toast.success("Administrator setup email sent");
  };

  return (
    <section className="agency-section agency-auth-section">
      <div className="agency-container agency-narrow">
        <form className="agency-form agency-panel" onSubmit={onSubmit}>
          <span className="agency-kicker">One-time account setup</span>
          <h1>Admin <em>setup</em></h1>
          <p className="agency-muted">Only the verified administrator email from the original site can access this dashboard.</p>
          <label className="agency-field">
            <span>Administrator email</span>
            <Input name="email" type="email" autoComplete="email" required />
          </label>
          <label className="agency-field">
            <span>Choose a password</span>
            <small>At least 12 characters</small>
            <Input name="password" type="password" autoComplete="new-password" minLength={12} maxLength={72} required />
          </label>
          {message ? <p className="agency-form-message" role="status">{message}</p> : null}
          <Button type="submit" size="lg" disabled={busy}>
            {busy ? "Sending…" : "Create administrator account"} <ArrowRight aria-hidden="true" />
          </Button>
          <p className="agency-form-footnote"><Link to="/auth">Already set up? Sign in</Link></p>
        </form>
      </div>
    </section>
  );
}