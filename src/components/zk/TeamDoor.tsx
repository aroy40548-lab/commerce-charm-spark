import { useEffect, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import { GoogleIcon } from "@/components/SignInIcons";
import { signOut, useAuth } from "@/hooks/useAuth";
import { useSignIn } from "@/hooks/useSignIn";
import { openMainStore } from "@/lib/storeContent.functions";

/** The way into the store while it is closed: only for people added in Admin. `go` runs once the server let them in. */
export function TeamDoor({ go }: { go: () => void }) {
  const { user, loading } = useAuth(), { google, busy, problem } = useSignIn();
  const [no, setNo] = useState(false), asked = useRef("");
  useEffect(() => {
    if (!user || asked.current === user.id) return;
    asked.current = user.id; setNo(false);
    openMainStore().then(go, () => setNo(true));
  }, [user, go]);
  const wait = loading || (!!user && !no);
  return (
    <div className="pb pb-door"><main>
      <h1>Team only</h1>
      {wait ? <p role="status"><Loader2 className="h-5 w-5 animate-spin" aria-hidden /> Checking your account</p> : <>
        <p>{no ? `${user?.email ?? "This account"} isn't on the ZANKYO team.` : "The store isn't open yet. Sign in with your team account to see it."}</p>
        {no ? <button type="button" className="pb-go g" onClick={() => { asked.current = ""; setNo(false); void signOut(); }}>Use another account</button>
          : <button type="button" className="pb-go g" disabled={!!busy} onClick={() => void google()}>{busy ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden /> : <GoogleIcon />}<span>Continue with Google</span></button>}
        {problem && <p className="pb-err" role="alert">{problem}</p>}
      </>}
      <a href="/">Back to the pre-book page</a>
    </main></div>
  );
}
