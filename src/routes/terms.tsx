import { createFileRoute, Link } from "@tanstack/react-router";
import { PolicyPage } from "@/components/PolicyPage";

export const Route = createFileRoute("/terms")({
  head: () => ({
    meta: [
      { title: "Terms & Conditions — ZANKYO" },
      { name: "description", content: "Terms governing use of the ZANKYO website and purchases from ZANKYO ONLINE SHOPPING in India." },
      { property: "og:title", content: "Terms & Conditions — ZANKYO" },
      { property: "og:description", content: "Read the terms governing ZANKYO website use, orders, payments, shipping, and customer accounts." },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://zankyo.in/terms" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "https://zankyo.in/terms" }],
  }),
  component: () => <PolicyPage id="terms" />,
});
