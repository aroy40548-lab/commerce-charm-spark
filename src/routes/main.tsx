import { useEffect } from "react";
import { createFileRoute } from "@tanstack/react-router";

/** zankyo.in/main lets this browser into the full store while the launch page is on (for testing). */
export const Route = createFileRoute("/main")({
  head: () => ({ meta: [{ title: "ZANKYO" }, { name: "robots", content: "noindex, nofollow" }] }),
  component: MainPass,
});

function MainPass() {
  useEffect(() => {
    document.cookie = `zk_main=1; path=/; max-age=31536000; samesite=lax${window.location.protocol === "https:" ? "; secure" : ""}`;
    window.location.replace("/");
  }, []);
  return <div className="page on wrap"><div className="pt"><p>Opening the store…</p></div></div>;
}
