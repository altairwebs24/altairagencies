import { createFileRoute } from "@tanstack/react-router";

import { ContactPage } from "@/components/agency-pages";

export const Route = createFileRoute("/contact")({
  head: () => ({
    meta: [
      { title: "Get a website quote | ALTAIRAGENCY24" },
      { name: "description", content: "Tell Altairagency24 about your business and the website you need. Request a free quote or contact us directly." },
      { property: "og:title", content: "Get a website quote | ALTAIRAGENCY24" },
      { property: "og:description", content: "Tell Altairagency24 about your business and the website you need." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ContactPage,
});