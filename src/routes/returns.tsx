import { createFileRoute } from "@tanstack/react-router";
import { PolicyPage } from "@/components/PolicyPage";

export const Route = createFileRoute("/returns")({
  head: () => ({
    meta: [
      { title: "Return & Refund Policy — ZANKYO" },
      { name: "description", content: "Read ZANKYO's 7-day return, exchange, and refund policy for orders delivered in India." },
      { property: "og:title", content: "Return & Refund Policy — ZANKYO" },
      { property: "og:description", content: "ZANKYO's return eligibility, request process, exchanges, and refunds for Indian orders." },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://zankyo.in/returns" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "https://zankyo.in/returns" }],
  }),
  component: () => <PolicyPage id="returns" />,
});
