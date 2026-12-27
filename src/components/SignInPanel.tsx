import { ArrowLeft, Loader2, Mail } from "lucide-react";
import { GoogleIcon, WhatsAppIcon } from "@/components/SignInIcons";
import { useSignIn } from "@/hooks/useSignIn";

/** The small sign-in used inside other pages (bag, checkout, Social, admin). The sign-in page itself is SignInTag. */
export function SignInPanel({ onDone }: { onDone?: () => void }) {
  const s = useSignIn(onDone), { ways, way, busy, wait } = s;
  if (!ways) return <div className="grid min-h-40 place-items-center"><Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /></div>;
  const byCode = ways.whatsapp || ways.email;
  const field = "min-h-12 w-full rounded-full border border-border bg-background px-5 text-base outline-none focus:border-foreground sm:text-sm";
  const primary = "zk-label flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-foreground text-xs text-background active:opacity-80 disabled:opacity-60";
  const spin = <Loader2 className="h-4 w-4 animate-spin" />;

  if (s.sentTo) {
    return (
      <form onSubmit={(e) => s.verify(e)} className="space-y-3">
        <p className="text-center text-xs text-muted-foreground">Enter the code we sent {way === "whatsapp" ? "on WhatsApp to" : "to"} <span className="text-foreground">{s.sentTo}</span></p>
        <input inputMode="numeric" autoComplete="one-time-code" required minLength={6} maxLength={10} value={s.code} onChange={(e) => s.setCode(e.target.value)} placeholder="6-digit code" aria-label="Sign-in code" className={`${field} text-center tracking-[0.4em]`} autoFocus />
        <button disabled={!!busy} className={primary}>{busy === "verify" && spin} Sign in</button>
        <p role="alert" className="min-h-5 text-center text-sm font-medium text-destructive">{s.problem}</p>
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <button type="button" onClick={s.back} className="flex min-h-11 items-center gap-1"><ArrowLeft className="h-3.5 w-3.5" /> Change {way === "whatsapp" ? "number" : "email"}</button>
          <button type="button" disabled={!!wait || !!busy} onClick={() => void s.send()} className="min-h-11 underline underline-offset-4 disabled:no-underline">{wait ? `Send again in ${wait}s` : "Send a new code"}</button>
        </div>
      </form>
    );
  }

  return (
    <div className="space-y-3">
      {ways.google && (
        <button type="button" onClick={() => void s.google()} disabled={!!busy} className="zk-label flex min-h-12 w-full items-center justify-center gap-2 rounded-full border border-foreground text-xs active:opacity-80 disabled:opacity-60">
          {busy === "google" ? spin : <GoogleIcon />} Continue with Google
        </button>
      )}
      {ways.google && byCode && <div className="flex items-center gap-3 text-[11px] text-muted-foreground"><span className="h-px flex-1 bg-border" /> or get a code <span className="h-px flex-1 bg-border" /></div>}
      {ways.whatsapp && ways.email && (
        <div role="group" aria-label="Where to send the code" className="grid grid-cols-2 gap-1 rounded-full border border-border p-1">
          {(["whatsapp", "email"] as const).map((w) => <button key={w} type="button" aria-pressed={way === w} onClick={() => s.pick(w)} className={`zk-label min-h-10 rounded-full text-[11px] ${way === w ? "bg-foreground text-background" : "text-muted-foreground"}`}>{w === "whatsapp" ? "WhatsApp" : "Email"}</button>)}
        </div>
      )}
      {byCode && (
        <form onSubmit={(e) => void s.send(e)} className="space-y-3">
          {way === "whatsapp"
            ? <input key="w" type="tel" inputMode="tel" required autoComplete="tel" value={s.typed.whatsapp} onChange={(e) => s.type(e.target.value)} placeholder="WhatsApp number" aria-label="WhatsApp number" className={field} />
            : <input key="e" type="email" required autoComplete="email" value={s.typed.email} onChange={(e) => s.type(e.target.value)} placeholder="you@email.com" aria-label="Email" className={field} />}
          <button disabled={!!busy} className={way === "whatsapp" ? `${primary} !bg-[#1a7f46] !text-white` : primary}>{busy === "send" ? spin : way === "whatsapp" ? <WhatsAppIcon /> : <Mail className="h-4 w-4" />} {way === "whatsapp" ? "Send code on WhatsApp" : "Email me a code"}</button>
        </form>
      )}
      {s.problem && <p role="alert" className="min-h-5 text-center text-sm font-medium text-destructive">{s.problem}</p>}
      {!ways.google && !byCode && <p role="alert" className="text-center text-sm text-muted-foreground">Sign-in is switched off right now.</p>}
    </div>
  );
}
