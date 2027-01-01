import { useCallback } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { TeamDoor } from "@/components/zk/TeamDoor";

/** zankyo.in/test100 opens the store with the edits and products published to Test. Team only. */
export const Route = createFileRoute("/test100")({
  head: () => ({ meta: [{ title: "Test store — ZANKYO" }, { name: "robots", content: "noindex, nofollow" }] }),
  // Only a product page of this store may be opened straight away.
  validateSearch: (s: Record<string, unknown>): { to?: string | undefined } => ({ to: typeof s["to"] === "string" && /^\/product\/[a-z0-9-]{1,120}$/.test(s["to"]) ? s["to"] : undefined }),
  component: TestStore,
});

function TestStore() {
  const { to } = Route.useSearch();
  const open = useCallback(() => {
    document.cookie = `zk_preview=test; path=/; max-age=86400; samesite=lax${window.location.protocol === "https:" ? "; secure" : ""}`;
    window.location.replace(to ?? "/");
  }, [to]);
  return <TeamDoor go={open} />;
}
