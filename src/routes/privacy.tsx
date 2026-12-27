import { createFileRoute, Link } from "@tanstack/react-router";
import { PolicyPage } from "@/components/PolicyPage";

export const Route = createFileRoute("/privacy")({
  head: () => ({
    meta: [
      { title: "Privacy Policy — ZANKYO" },
      { name: "description", content: "What ZANKYO knows about you, why, and how you can see, correct or delete it." },
      { property: "og:title", content: "Privacy Policy — ZANKYO" },
      { property: "og:description", content: "What we collect, who receives it and what you can do about it." },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://zankyo.in/privacy" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "https://zankyo.in/privacy" }],
  }),
  component: () => <PolicyPage id="privacy" />,
});
