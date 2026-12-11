import { createFileRoute } from "@tanstack/react-router";

import { AffiliatesPage } from "@/components/agency-pages";

export const Route = createFileRoute("/affiliates")({
  head: () => ({
    meta: [
      { title: "Partner program | ALTAIRAGENCY24" },
      { name: "description", content: "Apply to refer businesses to Altairagency24 and earn commission when a referred client pays a deposit." },
      { property: "og:title", content: "Partner program | ALTAIRAGENCY24" },
      { property: "og:description", content: "Apply to refer businesses to Altairagency24 and earn commission when a referred client pays a deposit." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AffiliatesPage,
});