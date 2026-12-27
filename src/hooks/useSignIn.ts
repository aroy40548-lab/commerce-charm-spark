import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable";
import { checkLoginCode, sendLoginCode } from "@/lib/ownLogin.functions";
import { toE164 } from "@/lib/phone";
import { getSignInWays } from "@/lib/signIn";

const WAIT = 60; // Supabase sends one code per minute

/** Everything signing in does: Google, or a 6-digit code on WhatsApp. New people get an account automatically. */
export function useSignIn(onDone?: () => void) {
  const { data: ways } = useQuery({ queryKey: ["sign-in-ways"], queryFn: () => getSignInWays(), staleTime: 5 * 60_000 });
  const [typed, setTyped] = useState("");
  const [sentTo, setSentTo] = useState("");
  const [code, setCodeOnly] = useState("");
  const [busy, setBusy] = useState<"google" | "send" | "verify" | null>(null);
  const [wait, setWait] = useState(0);
  const [problem, setProblem] = useState(() => (typeof window !== "undefined" && new URLSearchParams(window.location.search).get("problem") === "google" ? "Google sign-in didn't work. Please try again." : ""));
  const [done, setDone] = useState(false);
  useEffect(() => { if (!wait) return; const t = window.setTimeout(() => setWait((n) => n - 1), 1000); return () => window.clearTimeout(t); }, [wait]);

  const google = async () => {
    setBusy("google"); setProblem("");
    if (ways?.ownGoogle) {
      // Straight to Google and back to this store, without anybody in between.
      const { pathname, search, hash } = window.location, here = pathname === "/auth" ? new URLSearchParams(search).get("next") ?? "" : pathname + search + hash;
      window.location.assign(`/api/public/google-login?next=${encodeURIComponent(here)}`);
      return;
    }
    // Google's page shows ZANKYO once our own Google credentials are saved in the project's Users settings.
    const res = await lovable.auth.signInWithOAuth("google", { redirect_uri: window.location.href });
    if (res && "error" in res && res.error) setProblem("Google sign-in didn't work. Please try again.");
    else if (!(res && "redirected" in res && res.redirected)) onDone?.();
    setBusy(null);
  };

  const send = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const to = toE164(typed);
    if (!to) { setProblem("Enter a 10-digit mobile number."); return; }
    setBusy("send"); setProblem("");
    if (ways?.ownWhatsapp) {
      const r = await sendLoginCode({ data: { phone: to } }).catch(() => ({ ok: false as const, message: "We couldn't reach the store. Check your internet and try again." }));
      setBusy(null);
      if (!r.ok) { setProblem(r.message); return; }
      setSentTo(r.to); setCodeOnly(""); setWait(WAIT);
      return;
    }
    const { error } = await supabase.auth.signInWithOtp({ phone: to, options: { shouldCreateUser: true, channel: "whatsapp" } });
    setBusy(null);
    if (error) {
      setProblem(error.status === 429 ? "Please wait a minute before asking for another code." : "We couldn't send a WhatsApp code. Check the number or use Google.");
      return;
    }
    setSentTo(to); setCodeOnly(""); setWait(WAIT);
  };

  const check = async (token: string) => {
    if (busy) return;
    setBusy("verify"); setProblem("");
    if (ways?.ownWhatsapp) {
      const r = await checkLoginCode({ data: { phone: sentTo, code: token } }).catch(() => ({ ok: false as const, message: "That code didn't work. Check it or send a new one." }));
      const bad = !r.ok ? r.message : (await supabase.auth.setSession({ access_token: r.access_token, refresh_token: r.refresh_token })).error ? "Signing in failed. Please try again." : "";
      setBusy(null);
      if (bad) { setProblem(bad); return; }
      setDone(true); onDone?.();
      return;
    }
    const { error } = await supabase.auth.verifyOtp({ phone: sentTo, token, type: "sms" });
    setBusy(null);
    if (error) { setProblem("That code didn't work. Check it or send a new one."); return; }
    setDone(true);
    onDone?.();
  };

  return {
    ways, typed, sentTo, code, busy, wait, problem, done, google, send,
    type: (v: string) => { setTyped(v); setProblem(""); },
    setCode: (v: string) => { setCodeOnly(v.replace(/\D/g, "").slice(0, 10)); setProblem(""); },
    verify: (e?: React.FormEvent) => { e?.preventDefault(); void check(code.trim()); },
    check,
    back: () => { setSentTo(""); setCodeOnly(""); setProblem(""); },
  };
}
