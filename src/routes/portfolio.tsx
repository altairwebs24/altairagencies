import { createFileRoute } from "@tanstack/react-router";

import { PortfolioPage } from "@/components/agency-pages";
import { publicProjectsQueryOptions } from "@/lib/public.functions";

export const Route = createFileRoute("/portfolio")({
  loader: ({ context }) => context.queryClient.ensureQueryData(publicProjectsQueryOptions),
  head: () => ({
    meta: [
      { title: "Selected work | ALTAIRAGENCY24" },
      { name: "description", content: "Explore websites designed and built by Altairagency24 for businesses across South Africa." },
      { property: "og:title", content: "Selected work | ALTAIRAGENCY24" },
      { property: "og:description", content: "Explore websites designed and built by Altairagency24 for businesses across South Africa." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: PortfolioPage,
});