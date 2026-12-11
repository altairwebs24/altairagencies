import { createFileRoute } from "@tanstack/react-router";
import { AgencyHomePage } from "@/components/agency-pages";
import { publicProjectsQueryOptions } from "@/lib/public.functions";

export const Route = createFileRoute("/")({
  loader: ({ context }) => context.queryClient.ensureQueryData(publicProjectsQueryOptions),
  head: () => ({
    meta: [
      { title: "ALTAIRAGENCY24 | Website design and development" },
      { name: "description", content: "Altairagency24 designs and builds websites for businesses that want to look credible, be found online, and win customers." },
      { property: "og:title", content: "ALTAIRAGENCY24 | Website design and development" },
      { property: "og:description", content: "Websites that make your business look credible, easy to find, and ready for customers." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AgencyHomePage,
});
