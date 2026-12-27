import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Loader2, Mail } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { toE164 } from "@/lib/phone";
import { lovable } from "@/integrations/lovable";
import { getSignInWays } from "@/lib/signIn";

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true">
      <path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.4h6.5c-.3 1.5-1.1 2.7-2.4 3.6v3h3.9c2.2-2.1 3.5-5.1 3.5-8.7z" />
      <path fill="#34A853" d="M12 24c3.2 0 6-1.1 7.9-2.9l-3.9-3c-1.1.7-2.4 1.2-4 1.2-3.1 0-5.7-2.1-6.6-4.9h-4v3.1C3.4 21.4 7.4 24 12 24z" />
      <path fill="#FBBC05" d="M5.4 14.4c-.2-.7-.4-1.5-.4-2.4s.1-1.6.4-2.4V6.5h-4C.5 8.2 0 10 0 12s.5 3.8 1.4 5.5l4-3.1z" />
      <path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4C17.9 1.2 15.2 0 12 0 7.4 0 3.4 2.6 1.4 6.5l4 3.1c.9-2.8 3.5-4.8 6.6-4.8z" />
    </svg>
  );
}

function WhatsAppIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" aria-hidden="true" fill="currentColor">
      <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 1.8a8.2 8.2 0 1 1-4.2 15.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 0 1 12 3.800zM8.600 7.300c-.2 0-.5.1-.7.3-.3.300-.900.900-.900 2.200s.900 2.500 1.100 2.700c.1.2 1.800 2.900 4.500 3.900 2.200.9 2.700.7 3.200.7.5-.1 1.500-.6 1.700-1.200.2-.6.2-1.100.2-1.200-.1-.1-.3-.2-.5-.3l-1.800-.9c-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1-.3-.1-1.100-.4-2.100-1.300-.8-.7-1.300-1.500-1.400-1.800-.2-.200 0-.400.1-.500l.4-.5.3-.4v-.5l-.8-1.900c-.2-.5-.4-.5-.6-.5z" />
    </svg>
  );
}

type Way = "whatsapp" | "email";
const WAIT = 60; // Supabase sends one code per minute

/** Google, or a 6-digit code on WhatsApp or by email. New people get an account automatically. */
export function SignInPanel({ onDone }: { onDone?: () => void }) {
  const { data: ways } = useQuery({ queryKey: ["sign-in-ways"], queryFn: () => getSignInWays(), staleTime: 5 * 60_000 });
  const [picked, setPicked] = useState<Way | null>(null);
  const [typed, setTyped] = useState({ whatsapp: "", email: "" });
  const [sentTo, setSentTo] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState<"google" | "send" | "verify" | null>(null);
  const [wait, setWait] = useState(0);
  useEffect(() => { if (!wait) return; const t = window.setTimeout(() => setWait((n) => n - 1), 1000); return () => window.clearTimeout(t); }, [wait]);

  if (!ways) return <div className="grid min-h-40 place-items-center"><Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /></div>;
  const way: Way = picked ?? (ways.whatsapp ? "whatsapp" : "email");
  const byCode = ways.whatsapp || ways.email;

  const google = async () => {
    setBusy("google");
    // Google's page shows ZANKYO once our own Google credentials are saved in the project's Users settings.
    const res = await lovable.auth.signInWithOAuth("google", { redirect_uri: window.location.href });
    if (res && "error" in res && res.error) toast.error(res.error.message || "Google sign-in failed. Please try again.");
    else if (!(res && "redirected" in res && res.redirected)) onDone?.();
    setBusy(null);
  };

  const send = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const to = way === "whatsapp" ? toE164(typed.whatsapp) : typed.email.trim().toLowerCase();
    if (!to) { toast.error("Enter a valid WhatsApp number. Outside India, start with + and the country code."); return; }
    setBusy("send");
    const { error } = await supabase.auth.signInWithOtp(way === "whatsapp" ? { phone: to, options: { shouldCreateUser: true, channel: "whatsapp" } } : { email: to, options: { shouldCreateUser: true } });
    setBusy(null);
    if (error) {
      toast.error(error.status === 429 ? "Please wait a minute before asking for another code." : way === "whatsapp" ? "We couldn't send a WhatsApp code. Check the number or use another way to sign in." : "We couldn't send the email. Check the address and try again.");
      return;
    }
    setSentTo(to); setCode(""); setWait(WAIT);
    toast.success(way === "whatsapp" ? "Code sent on WhatsApp" : `We sent a 6-digit code to ${to}`);
  };

  const verify = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy("verify");
    const { error } = await supabase.auth.verifyOtp(way === "whatsapp" ? { phone: sentTo, token: code.trim(), type: "sms" } : { email: sentTo, token: code.trim(), type: "email" });
    setBusy(null);
    if (error) { toast.error("That code didn't work. Check it or send a new one."); return; }
    onDone?.();
  };

  const field = "min-h-12 w-full rounded-full border border-border bg-background px-5 text-base outline-none focus:border-foreground sm:text-sm";
  const primary = "zk-label flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-foreground text-xs text-background active:opacity-80 disabled:opacity-60";
  const spin = <Loader2 className="h-4 w-4 animate-spin" />;

  if (sentTo) {
    return (
      <form onSubmit={(e) => void verify(e)} className="space-y-3">
        <p className="text-center text-xs text-muted-foreground">Enter the code we sent {way === "whatsapp" ? "on WhatsApp to" : "to"} <span className="text-foreground">{sentTo}</span></p>
        <input inputMode="numeric" autoComplete="one-time-code" required minLength={6} maxLength={10} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} placeholder="6-digit code" aria-label="Sign-in code" className={`${field} text-center tracking-[0.4em]`} autoFocus />
        <button disabled={!!busy} className={primary}>{busy === "verify" && spin} Sign in</button>
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <button type="button" onClick={() => { setSentTo(""); setCode(""); }} className="flex min-h-11 items-center gap-1"><ArrowLeft className="h-3.5 w-3.5" /> Change {way === "whatsapp" ? "number" : "email"}</button>
          <button type="button" disabled={!!wait || !!busy} onClick={() => void send()} className="min-h-11 underline underline-offset-4 disabled:no-underline">{wait ? `Send again in ${wait}s` : "Send a new code"}</button>
        </div>
      </form>
    );
  }

  return (
    <div className="space-y-3">
      {ways.google && (
        <button type="button" onClick={() => void google()} disabled={!!busy} className="zk-label flex min-h-12 w-full items-center justify-center gap-2 rounded-full border border-foreground text-xs active:opacity-80 disabled:opacity-60">
          {busy === "google" ? spin : <GoogleIcon />} Continue with Google
        </button>
      )}
      {ways.google && byCode && <div className="flex items-center gap-3 text-[11px] text-muted-foreground"><span className="h-px flex-1 bg-border" /> or get a code <span className="h-px flex-1 bg-border" /></div>}
      {ways.whatsapp && ways.email && (
        <div role="group" aria-label="Where to send the code" className="grid grid-cols-2 gap-1 rounded-full border border-border p-1">
          {(["whatsapp", "email"] as const).map((w) => <button key={w} type="button" aria-pressed={way === w} onClick={() => setPicked(w)} className={`zk-label min-h-10 rounded-full text-[11px] ${way === w ? "bg-foreground text-background" : "text-muted-foreground"}`}>{w === "whatsapp" ? "WhatsApp" : "Email"}</button>)}
        </div>
      )}
      {byCode && (
        <form onSubmit={(e) => void send(e)} className="space-y-3">
          {way === "whatsapp"
            ? <input key="w" type="tel" inputMode="tel" required autoComplete="tel" value={typed.whatsapp} onChange={(e) => setTyped({ ...typed, whatsapp: e.target.value })} placeholder="WhatsApp number" aria-label="WhatsApp number" className={field} />
            : <input key="e" type="email" required autoComplete="email" value={typed.email} onChange={(e) => setTyped({ ...typed, email: e.target.value })} placeholder="you@email.com" aria-label="Email" className={field} />}
          <button disabled={!!busy} className={way === "whatsapp" ? `${primary} !bg-[#1a7f46] !text-white` : primary}>{busy === "send" ? spin : way === "whatsapp" ? <WhatsAppIcon /> : <Mail className="h-4 w-4" />} {way === "whatsapp" ? "Send code on WhatsApp" : "Email me a code"}</button>
        </form>
      )}
      {!ways.google && !byCode && <p role="alert" className="text-center text-sm text-muted-foreground">Sign-in is switched off right now.</p>}
    </div>
  );
}
