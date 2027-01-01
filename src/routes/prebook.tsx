import { createFileRoute } from "@tanstack/react-router";
import { PREBOOK_HEAD } from "@/lib/prebookHead";

/** Its own address for the pre-book page, which also opens while the store is closed. The page itself is drawn by the root layout. */
export const Route = createFileRoute("/prebook")({
  head: () => PREBOOK_HEAD("https://zankyo.in/prebook"),
  component: () => null,
});
