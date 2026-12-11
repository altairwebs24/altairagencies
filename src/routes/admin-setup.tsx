import { createFileRoute } from "@tanstack/react-router";

import { AdminSetupPage } from "@/components/agency-pages";

export const Route = createFileRoute("/admin-setup")({
  head: () => ({
    meta: [
      { title: "Administrator setup | ALTAIRAGENCY24" },
      { name: "description", content: "Set up the verified Altairagency24 administrator account." },
      { property: "og:title", content: "Administrator setup | ALTAIRAGENCY24" },
      { property: "og:description", content: "Set up the verified Altairagency24 administrator account." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: AdminSetupPage,
});