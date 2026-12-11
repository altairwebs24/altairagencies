import { createFileRoute } from "@tanstack/react-router";

import { SignInPage } from "@/components/agency-pages";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Sign in | ALTAIRAGENCY24" },
      { name: "description", content: "Sign in to your Altairagency24 partner or administrator account." },
      { property: "og:title", content: "Sign in | ALTAIRAGENCY24" },
      { property: "og:description", content: "Sign in to your Altairagency24 partner or administrator account." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: SignInPage,
});