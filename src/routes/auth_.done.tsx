import { useEffect, useRef, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { takeTicket } from "@/lib/ownLogin.functions";

/** The last step after Google: the one-time ticket becomes a session, then people continue where they were. */
export const Route = createFileRoute("/auth_/done")({ ssr: false, head: () => ({ meta: [{ title: "Signing in | ZANKYO" }, { name: "robots", content: "noindex" }] }), component: Done });

function Done() {
  const [failed, setFailed] = useState(false), started = useRef(false);
  useEffect(() => {
    if (started.current) return; // the ticket works only once
    started.current = true;
    void (async () => {
      const t = await takeTicket().catch(() => null);
      if (!t) { setFailed(true); return; }
      const { error } = await supabase.auth.verifyOtp({ token_hash: t.ticket, type: "email" });
      if (error) setFailed(true); else window.location.replace(t.next);
    })();
  }, []);
  return (
    <div className="mx-auto grid min-h-[60vh] max-w-md place-items-center px-4 text-center">
      {failed ? <div role="alert"><h1 className="zk-display text-3xl">That didn't work</h1><p className="mt-3 text-muted-foreground">This sign-in ran out of time. Please try once more.</p><Link to="/auth" className="btn mt-6">Sign in again</Link></div>
        : <p role="status" className="flex items-center gap-3"><Loader2 className="h-5 w-5 animate-spin" /> Signing you in</p>}
    </div>
  );
}
