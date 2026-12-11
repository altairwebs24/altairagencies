import { useCallback, useEffect, useState, type ChangeEvent, type FormEvent, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { z } from "zod";
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  Copy,
  Eye,
  EyeOff,
  ImagePlus,
  MoveDown,
  MoveUp,
  RotateCcw,
  Trash2,
  Upload,
} from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth } from "@/contexts/auth-context";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import {
  addProject,
  clearProjectThumbnail,
  deleteProject,
  getAdminOverview,
  getPartnerDashboard,
  recordLeadDeposit,
  reorderProjects,
  reverseConversion,
  setProjectThumbnail,
  updateLeadStatus,
  updatePartnerStatus,
  updateProject,
  type AdminOverview,
} from "@/lib/admin.functions";
import { commissionForConversionNumber, formatZar, projectInitials } from "@/lib/business-rules";
import { getProjectThumbnailUrl } from "@/lib/project-images";

const partnerDashboardSchema = z.object({
  partner: z.object({
    name: z.string(),
    status: z.string(),
    code: z.string().optional(),
  }),
  price_zar: z.number().nullable().optional(),
  stats: z.object({
    leads: z.number(),
    converted: z.number(),
    pending: z.number(),
    earned: z.number(),
  }).optional(),
  leads: z.array(z.object({
    client: z.string(),
    date: z.string(),
    status: z.string(),
    commission: z.number().nullable(),
  })).optional(),
});

type PartnerDashboard = z.infer<typeof partnerDashboardSchema>;

function displayDate(value: string): string {
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime())
    ? ""
    : parsed.toLocaleDateString("en-ZA", { day: "numeric", month: "short", year: "numeric" });
}

function statusBadge(status: string) {
  return <Badge variant={status === "approved" || status === "converted" || status === "active" ? "default" : "outline"}>{status}</Badge>;
}

function AccessMessage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="agency-section agency-dashboard-section">
      <div className="agency-container agency-narrow agency-panel agency-application-panel">
        <span className="agency-kicker">Account access</span>
        <h1>{title}</h1>
        {children}
      </div>
    </section>
  );
}

export function PartnerDashboardPage() {
  const { user, role, loading } = useAuth();
  const [dashboard, setDashboard] = useState<PartnerDashboard | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(true);
  const [origin, setOrigin] = useState("");
  const loadDashboard = useServerFn(getPartnerDashboard);

  useEffect(() => {
    setOrigin(window.location.origin);
  }, []);

  useEffect(() => {
    let active = true;
    if (!user || role !== "partner") {
      setBusy(false);
      return () => {
        active = false;
      };
    }

    setBusy(true);
    void loadDashboard().then((data) => {
      if (!active) return;
      setDashboard(partnerDashboardSchema.parse(data));
      setError("");
    }).catch((loadError: unknown) => {
      if (!active) return;
      setError(loadError instanceof Error ? loadError.message : "We could not load your dashboard.");
    }).finally(() => {
      if (active) setBusy(false);
    });

    return () => {
      active = false;
    };
  }, [loadDashboard, role, user]);

  const copyValue = async (value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      toast.success(`${label} copied`);
    } catch {
      toast.error("Copying is not available in this browser.");
    }
  };

  if (loading) {
    return <AccessMessage title="Partner dashboard"><p className="agency-muted">Checking your account…</p></AccessMessage>;
  }
  if (!user) {
    return (
      <AccessMessage title="Partner dashboard">
        <p>Sign in to see your referral activity and commission.</p>
        <Button asChild><Link to="/auth">Sign in <ArrowRight aria-hidden="true" /></Link></Button>
      </AccessMessage>
    );
  }
  if (role !== "partner") {
    return <AccessMessage title="Partner access required"><p>This account does not have partner access.</p></AccessMessage>;
  }
  if (busy) {
    return <section className="agency-section agency-dashboard-section"><div className="agency-container"><p className="agency-muted">Loading your dashboard…</p></div></section>;
  }
  if (error?.toLowerCase().includes("partner account not found")) {
    return (
      <AccessMessage title="Complete your application">
        <p>Add your partner details to finish applying to the program.</p>
        <Button asChild><Link to="/affiliates">Complete application <ArrowRight aria-hidden="true" /></Link></Button>
      </AccessMessage>
    );
  }
  if (error || !dashboard) {
    return <AccessMessage title="We couldn’t load your dashboard"><p>{error || "Please try again."}</p></AccessMessage>;
  }

  if (dashboard.partner.status !== "approved") {
    const statusText: Record<string, string> = {
      pending: "Your application is being reviewed. Your referral link and code will appear here once you are approved.",
      rejected: "Your application was not approved. Contact us if you have questions.",
      suspended: "Your partner account is paused. Contact us for details.",
    };
    return (
      <AccessMessage title={`Hi ${dashboard.partner.name}`}>
        {statusBadge(dashboard.partner.status)}
        <p>{statusText[dashboard.partner.status] ?? "Your application is being reviewed."}</p>
        <a className="agency-text-link" href="mailto:Altairwebs24@gmail.com">Contact Altairagency24 <ArrowUpRight aria-hidden="true" /></a>
      </AccessMessage>
    );
  }

  const stats = dashboard.stats;
  const rows = dashboard.leads ?? [];
  const referralLink = origin && dashboard.partner.code
    ? `${origin}/?ref=${dashboard.partner.code}`
    : "";
  const nextRate = commissionForConversionNumber((stats?.converted ?? 0) + 1);

  return (
    <>
      <section className="agency-page-intro agency-dashboard-intro">
        <div className="agency-container agency-page-intro-inner">
          <div>
            <span className="agency-kicker">Partner account</span>
            <h1>Your <em>dashboard</em></h1>
          </div>
          <p className="agency-lead">Welcome back, {dashboard.partner.name}.</p>
        </div>
      </section>
      <section className="agency-section agency-dashboard-section">
        <div className="agency-container">
          <div className="agency-partner-tools">
            <div className="agency-panel">
              <span className="agency-kicker">Your referral link</span>
              <div className="agency-copy-row">
                <Input aria-label="Referral link" readOnly value={referralLink} />
                <Button variant="outline" size="icon" title="Copy link" aria-label="Copy referral link" onClick={() => void copyValue(referralLink, "Referral link")}>
                  <Copy aria-hidden="true" />
                </Button>
              </div>
              <span className="agency-kicker">Your code</span>
              <div className="agency-copy-row">
                <Input aria-label="Referral code" readOnly value={dashboard.partner.code ?? ""} />
                <Button variant="outline" size="icon" title="Copy code" aria-label="Copy referral code" onClick={() => void copyValue(dashboard.partner.code ?? "", "Referral code")}>
                  <Copy aria-hidden="true" />
                </Button>
              </div>
              <Button asChild variant="outline" className="agency-whatsapp-button">
                <a href={`https://wa.me/?text=${encodeURIComponent(`Need a website? Contact Altairagency24: ${referralLink}`)}`} target="_blank" rel="noopener noreferrer">
                  Share on WhatsApp <ArrowUpRight aria-hidden="true" />
                </a>
              </Button>
            </div>

            <div className="agency-panel agency-price-panel">
              <span className="agency-kicker">Partner-only package price</span>
              <p className="agency-price-value">{dashboard.price_zar != null ? formatZar(dashboard.price_zar) : "—"}</p>
              <p className="agency-muted">Website design price. Commission: {formatZar(nextRate)} for your next converted referral, payable after the client pays a deposit.</p>
            </div>
          </div>

          <div className="agency-stat-grid">
            <div className="agency-stat"><span>Leads</span><strong>{stats?.leads ?? 0}</strong></div>
            <div className="agency-stat"><span>Conversions</span><strong>{stats?.converted ?? 0}</strong></div>
            <div className="agency-stat"><span>Awaiting deposit</span><strong>{stats?.pending ?? 0}</strong></div>
            <div className="agency-stat"><span>Earned commission</span><strong>{formatZar(stats?.earned ?? 0)}</strong></div>
          </div>

          <div className="agency-list-heading">
            <div>
              <span className="agency-kicker">Your referral activity</span>
              <h2>Referred leads</h2>
            </div>
            <span className="agency-muted">Client details are kept private.</span>
          </div>
          <div className="agency-admin-list">
            {rows.length ? rows.map((lead, index) => (
              <article className="agency-list-item agency-lead-row" key={`${lead.date}-${index}`}>
                <div>
                  <strong>{lead.client}</strong>
                  <span className="agency-muted">{displayDate(lead.date)}{lead.commission != null ? ` · Commission ${formatZar(lead.commission)}` : ""}</span>
                </div>
                {statusBadge(lead.status === "converted" ? "converted" : lead.status)}
              </article>
            )) : <p className="agency-muted">No leads yet. Share your link or code to get started.</p>}
          </div>
        </div>
      </section>
    </>
  );
}

type AdminTab = "partners" | "portfolio" | "leads" | "conversions";

function PortfolioEditor({
  project,
  index,
  total,
  runAction,
  reload,
}: {
  project: Tables<"projects">;
  index: number;
  total: number;
  runAction: (action: () => Promise<unknown>, success: string) => Promise<void>;
  reload: () => Promise<void>;
}) {
  const [name, setName] = useState(project.name);
  const [url, setUrl] = useState(project.url);
  const [visible, setVisible] = useState(project.visible);
  const [uploading, setUploading] = useState(false);
  const save = useServerFn(updateProject);
  const remove = useServerFn(deleteProject);
  const clearThumbnail = useServerFn(clearProjectThumbnail);
  const saveThumbnail = useServerFn(setProjectThumbnail);

  const onUpload = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!file) return;
    const allowed = ["image/png", "image/jpeg", "image/webp"];
    if (!allowed.includes(file.type)) {
      toast.error("Upload a PNG, JPG, or WebP image.");
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      toast.error("Image must be under 2 MB.");
      return;
    }

    setUploading(true);
    try {
      const path = `thumbs/${project.id}/${Date.now()}-${file.name.replace(/[^A-Za-z0-9._-]/g, "-")}`;
      const { error } = await supabase.storage
        .from("altairagency24-media")
        .upload(path, file, { contentType: file.type, upsert: false });
      if (error) throw new Error("We could not upload this image. Please try again.");
      await saveThumbnail({ data: { id: project.id, thumb_key: path } });
      await reload();
      toast.success("Thumbnail uploaded");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "We could not upload this image.");
    } finally {
      setUploading(false);
    }
  };

  const imageUrl = getProjectThumbnailUrl(project.thumb_key);

  return (
    <article className="agency-project-editor">
      <div className="agency-editor-preview">
        {imageUrl ? <img src={imageUrl} alt={`Current thumbnail for ${project.name}`} /> : <div className="agency-project-fallback"><span>{projectInitials(project.name)}</span><ImagePlus aria-hidden="true" /></div>}
      </div>
      <form className="agency-editor-fields" onSubmit={(event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        void runAction(() => save({ data: { id: project.id, name, url, visible } }), "Project saved.");
      }}>
        <label className="agency-field">
          <span>Name</span>
          <Input value={name} onChange={(event) => setName(event.currentTarget.value)} maxLength={80} required />
        </label>
        <label className="agency-field">
          <span>Live website link (HTTPS)</span>
          <Input value={url} onChange={(event) => setUrl(event.currentTarget.value)} type="url" required />
        </label>
        <label className="agency-check-field">
          <Input type="checkbox" checked={visible} onChange={(event) => setVisible(event.currentTarget.checked)} />
          <span>{visible ? <Eye aria-hidden="true" /> : <EyeOff aria-hidden="true" />} Show on website</span>
        </label>
        <div className="agency-actions agency-editor-actions">
          <Button type="submit" size="sm">Save</Button>
          <Button type="button" variant="outline" size="sm" disabled={index === 0} title="Move up" aria-label={`Move ${project.name} up`} onClick={() => void runAction(async () => {
            const ids = await loadProjectIds();
            const target = index - 1;
            if (target < 0 || target >= ids.length) return;
            const currentId = ids[index];
            const swapId = ids[target];
            if (currentId === undefined || swapId === undefined) return;
            [ids[index], ids[target]] = [swapId, currentId];
            return reorderProjects({ data: { ids } });
          }, "Order saved.")}><MoveUp aria-hidden="true" /> Up</Button>
          <Button type="button" variant="outline" size="sm" disabled={index >= total - 1} title="Move down" aria-label={`Move ${project.name} down`} onClick={() => void runAction(async () => {
            const ids = await loadProjectIds();
            const target = index + 1;
            if (target < 0 || target >= ids.length) return;
            const currentId = ids[index];
            const swapId = ids[target];
            if (currentId === undefined || swapId === undefined) return;
            [ids[index], ids[target]] = [swapId, currentId];
            return reorderProjects({ data: { ids } });
          }, "Order saved.")}><MoveDown aria-hidden="true" /> Down</Button>
          <Button asChild variant="outline" size="sm" disabled={uploading}>
            <label className="agency-upload-control">
              <Upload aria-hidden="true" /> {uploading ? "Uploading…" : "Upload thumbnail"}
              <input type="file" accept="image/png,image/jpeg,image/webp" onChange={onUpload} hidden />
            </label>
          </Button>
          {project.thumb_key ? (
            <Button type="button" variant="outline" size="sm" onClick={() => void runAction(() => clearThumbnail({ data: { id: project.id } }), "Thumbnail removed.")}>
              Use initials
            </Button>
          ) : null}
          <Button type="button" variant="destructive" size="sm" onClick={() => {
            if (window.confirm("Delete this project?")) {
              void runAction(() => remove({ data: { id: project.id } }), "Project deleted.");
            }
          }}><Trash2 aria-hidden="true" /> Delete</Button>
        </div>
      </form>
    </article>
  );

  async function loadProjectIds(): Promise<string[]> {
    const { data, error } = await supabase
      .from("projects")
      .select("id")
      .order("sort_order", { ascending: true })
      .limit(200);
    if (error) throw new Error("We could not read the project order.");
    return data?.map((row) => row.id) ?? [];
  }
}

export function AdminDashboardPage() {
  const { user, role, loading } = useAuth();
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [tab, setTab] = useState<AdminTab>("partners");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(true);
  const loadOverview = useServerFn(getAdminOverview);
  const createProject = useServerFn(addProject);
  const changePartner = useServerFn(updatePartnerStatus);
  const changeLead = useServerFn(updateLeadStatus);
  const recordDeposit = useServerFn(recordLeadDeposit);
  const reverse = useServerFn(reverseConversion);

  const reload = useCallback(async () => {
    const next = await loadOverview();
    setOverview(next);
  }, [loadOverview]);

  useEffect(() => {
    let active = true;
    if (!user || role !== "admin") {
      setBusy(false);
      return () => {
        active = false;
      };
    }
    setBusy(true);
    void loadOverview().then((data) => {
      if (active) {
        setOverview(data);
        setMessage("");
      }
    }).catch((error: unknown) => {
      if (active) setMessage(error instanceof Error ? error.message : "We could not load the admin dashboard.");
    }).finally(() => {
      if (active) setBusy(false);
    });
    return () => {
      active = false;
    };
  }, [loadOverview, role, user]);

  const runAction = useCallback(async (action: () => Promise<unknown>, success: string) => {
    setMessage("");
    try {
      await action();
      await reload();
      if (success) toast.success(success);
    } catch (error) {
      const text = error instanceof Error ? error.message : "Something went wrong. Please try again.";
      setMessage(text);
      toast.error(text);
    }
  }, [reload]);

  const onAddProject = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    const name = String(values.get("name") ?? "");
    const url = String(values.get("url") ?? "");
    await runAction(() => createProject({ data: { name, url } }), "Project added.");
    form.reset();
  };

  if (loading) {
    return <AccessMessage title="Admin"><p className="agency-muted">Checking your account…</p></AccessMessage>;
  }
  if (!user) {
    return <AccessMessage title="Administrator access"><p>Sign in with the administrator account to continue.</p><Button asChild><Link to="/auth">Sign in <ArrowRight aria-hidden="true" /></Link></Button></AccessMessage>;
  }
  if (role !== "admin") {
    return <AccessMessage title="Administrator access required"><p>This account does not have administrator access.</p></AccessMessage>;
  }
  if (busy) {
    return <section className="agency-section agency-dashboard-section"><div className="agency-container"><p className="agency-muted">Loading admin dashboard…</p></div></section>;
  }
  if (!overview) {
    return <AccessMessage title="We couldn’t load the admin dashboard"><p>{message || "Please try again."}</p></AccessMessage>;
  }

  const pendingPartners = overview.partners.filter((partner) => partner.status === "pending").length;
  const openLeads = overview.leads.filter((lead) => lead.status !== "converted" && lead.status !== "lost").length;
  const activeCommission = overview.conversions
    .filter((conversion) => conversion.status === "active")
    .reduce((sum, conversion) => sum + conversion.amount_zar, 0);

  return (
    <>
      <section className="agency-page-intro agency-dashboard-intro">
        <div className="agency-container agency-page-intro-inner">
          <div><span className="agency-kicker">Agency management</span><h1>Admin <em>overview</em></h1></div>
          <span className="agency-admin-email">Signed in as {user.email}</span>
        </div>
      </section>
      <section className="agency-section agency-dashboard-section">
        <div className="agency-container">
          <div className="agency-admin-summary">
            <div className="agency-stat"><span>Pending partners</span><strong>{pendingPartners}</strong></div>
            <div className="agency-stat"><span>Open quote requests</span><strong>{openLeads}</strong></div>
            <div className="agency-stat"><span>Portfolio projects</span><strong>{overview.projects.length}</strong></div>
            <div className="agency-stat"><span>Active commission</span><strong>{formatZar(activeCommission)}</strong></div>
          </div>

          {message ? <p className="agency-form-message" role="status">{message}</p> : null}

          <Tabs value={tab} onValueChange={(value) => setTab(value as AdminTab)}>
            <TabsList className="agency-admin-tabs" aria-label="Admin sections">
              <TabsTrigger value="partners">Partners</TabsTrigger>
              <TabsTrigger value="portfolio">Portfolio</TabsTrigger>
              <TabsTrigger value="leads">Quote requests</TabsTrigger>
              <TabsTrigger value="conversions">Conversions</TabsTrigger>
            </TabsList>

            <TabsContent value="partners" className="agency-admin-content">
              <div className="agency-list-heading"><div><span className="agency-kicker">Manual review</span><h2>Partner applications</h2></div></div>
              <div className="agency-admin-list">
                {overview.partners.length ? overview.partners.map((partner) => (
                  <article className="agency-list-item" key={partner.id}>
                    <div className="agency-list-item-heading"><div><h3>{partner.name}</h3><span>{statusBadge(partner.status)}</span></div><strong>{formatZar(partner.earned)} earned</strong></div>
                    <p className="agency-muted">{partner.email} · {partner.phone}<br />{partner.payout_method} · {partner.channel}<br />Applied {displayDate(partner.created_at)}{partner.code ? ` · Code ${partner.code}` : ""} · {partner.leads} leads</p>
                    <div className="agency-actions">
                      {partner.status !== "approved" ? <Button size="sm" onClick={() => void runAction(() => changePartner({ data: { id: partner.id, status: "approved" } }), "Partner approved.")}>Approve <Check aria-hidden="true" /></Button> : null}
                      {partner.status === "pending" ? <Button variant="outline" size="sm" onClick={() => void runAction(() => changePartner({ data: { id: partner.id, status: "rejected" } }), "Partner application rejected.")}>Reject</Button> : null}
                      {partner.status === "approved" ? <Button variant="outline" size="sm" onClick={() => void runAction(() => changePartner({ data: { id: partner.id, status: "suspended" } }), "Partner suspended.")}>Suspend</Button> : null}
                      {partner.status === "suspended" || partner.status === "rejected" ? <Button variant="outline" size="sm" onClick={() => void runAction(() => changePartner({ data: { id: partner.id, status: "approved" } }), "Partner reactivated.")}>Reactivate</Button> : null}
                    </div>
                  </article>
                )) : <p className="agency-muted">No partner applications yet.</p>}
              </div>
            </TabsContent>

            <TabsContent value="portfolio" className="agency-admin-content">
              <div className="agency-list-heading"><div><span className="agency-kicker">Selected work</span><h2>Portfolio projects</h2></div></div>
              <form className="agency-add-project" onSubmit={(event) => void onAddProject(event)}>
                <strong>Add a project</strong>
                <label className="agency-field"><span>Name</span><Input name="name" required minLength={2} maxLength={80} /></label>
                <label className="agency-field"><span>Live website link (HTTPS)</span><Input name="url" type="url" required /></label>
                <Button type="submit">Add project <ArrowRight aria-hidden="true" /></Button>
              </form>
              <div className="agency-admin-list">
                {overview.projects.map((project, index) => (
                  <PortfolioEditor
                    key={project.id}
                    project={project}
                    index={index}
                    total={overview.projects.length}
                    runAction={runAction}
                    reload={reload}
                  />
                ))}
              </div>
            </TabsContent>

            <TabsContent value="leads" className="agency-admin-content">
              <div className="agency-list-heading"><div><span className="agency-kicker">New business</span><h2>Quote requests</h2></div></div>
              <div className="agency-admin-list">
                {overview.leads.length ? overview.leads.map((lead) => (
                  <article className="agency-list-item" key={lead.id}>
                    <div className="agency-list-item-heading"><div><h3>{lead.name}</h3>{statusBadge(lead.status)}</div><span className="agency-muted">{displayDate(lead.created_at)}</span></div>
                    <p className="agency-muted">{lead.email} · {lead.phone}{lead.business_type ? ` · ${lead.business_type}` : ""}<br />{lead.ref_code ? `Referral code ${lead.ref_code}${lead.partner_name ? ` (${lead.partner_name})` : " (no matching partner)"}` : "No referral code"}</p>
                    <p className="agency-lead-message">{lead.message}</p>
                    <div className="agency-actions">
                      {lead.status !== "converted" && lead.status !== "contacted" ? <Button variant="outline" size="sm" onClick={() => void runAction(() => changeLead({ data: { id: lead.id, status: "contacted" } }), "Request marked as contacted.")}>Contacted</Button> : null}
                      {lead.status !== "converted" && lead.status !== "lost" ? <Button variant="outline" size="sm" onClick={() => void runAction(() => changeLead({ data: { id: lead.id, status: "lost" } }), "Request marked as lost.")}>Lost</Button> : null}
                      {lead.partner_id && lead.status !== "converted" ? <Button size="sm" onClick={() => {
                        if (window.confirm("Record the deposit as paid? This calculates the partner commission.")) {
                          void runAction(() => recordDeposit({ data: { id: lead.id } }), "Deposit recorded and commission added.");
                        }
                      }}>Mark deposit paid <Check aria-hidden="true" /></Button> : null}
                    </div>
                  </article>
                )) : <p className="agency-muted">No quote requests yet.</p>}
              </div>
            </TabsContent>

            <TabsContent value="conversions" className="agency-admin-content">
              <div className="agency-list-heading"><div><span className="agency-kicker">Commission records</span><h2>Conversions</h2></div></div>
              <div className="agency-admin-list">
                {overview.conversions.length ? overview.conversions.map((conversion) => (
                  <article className="agency-list-item" key={conversion.id}>
                    <div className="agency-list-item-heading"><div><h3>{conversion.partner_name}</h3>{statusBadge(conversion.status)}</div><strong>{formatZar(conversion.amount_zar)}</strong></div>
                    <p className="agency-muted">Client {conversion.lead_name} · Referral #{conversion.seq} · {displayDate(conversion.created_at)}</p>
                    {conversion.status === "active" ? <Button variant="outline" size="sm" onClick={() => {
                      if (window.confirm("Reverse this conversion?")) {
                        void runAction(() => reverse({ data: { id: conversion.id } }), "Conversion reversed.");
                      }
                    }}><RotateCcw aria-hidden="true" /> Reverse</Button> : null}
                  </article>
                )) : <p className="agency-muted">No conversions yet.</p>}
              </div>
            </TabsContent>
          </Tabs>
        </div>
      </section>
    </>
  );
}