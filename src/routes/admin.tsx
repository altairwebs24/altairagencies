import { createFileRoute } from "@tanstack/react-router";

import { AdminDashboardPage } from "@/components/dashboard-pages";

export const Route = createFileRoute("/admin")({
  head: () => ({
    meta: [
      { title: "Admin dashboard | ALTAIRAGENCY24" },
      { name: "description", content: "Manage Altairagency24 partner applications, quote requests, projects, and commissions." },
      { property: "og:title", content: "Admin dashboard | ALTAIRAGENCY24" },
      { property: "og:description", content: "Manage partner applications, quote requests, projects, and commissions." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: AdminDashboardPage,
});