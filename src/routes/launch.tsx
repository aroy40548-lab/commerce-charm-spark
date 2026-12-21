import { createFileRoute } from "@tanstack/react-router";

/** Preview of the launch page (Admin → Edit Store opens it here). The page itself is drawn by the root layout. */
export const Route = createFileRoute("/launch")({
  head: () => ({ meta: [{ title: "ZANKYO — launching soon" }, { name: "robots", content: "noindex, nofollow" }] }),
  component: () => null,
});
