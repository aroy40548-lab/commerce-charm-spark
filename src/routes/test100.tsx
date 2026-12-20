import { useEffect } from "react";
import { createFileRoute } from "@tanstack/react-router";

/** zankyo.in/test100 opens the store with the edits and products published to Test. */
export const Route = createFileRoute("/test100")({
  head: () => ({ meta: [{ title: "Test store — ZANKYO" }, { name: "robots", content: "noindex, nofollow" }] }),
  component: TestStore,
});

function TestStore() {
  useEffect(() => {
    document.cookie = `zk_preview=test; path=/; max-age=86400; samesite=lax${window.location.protocol === "https:" ? "; secure" : ""}`;
    window.location.replace("/");
  }, []);
  return <div className="page on wrap"><div className="pt"><p>Opening the test store…</p></div></div>;
}
