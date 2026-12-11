import { createFileRoute } from "@tanstack/react-router";

import { PartnerDashboardPage } from "@/components/dashboard-pages";

export const Route = createFileRoute("/partner")({
  head: () => ({
    meta: [
      { title: "Partner dashboard | ALTAIRAGENCY24" },
      { name: "description", content: "Review your Altairagency24 referrals, leads, and earned partner commission." },
      { property: "og:title", content: "Partner dashboard | ALTAIRAGENCY24" },
      { property: "og:description", content: "Review your Altairagency24 referrals, leads, and earned partner commission." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: PartnerDashboardPage,
});