import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable";
import { toE164 } from "@/lib/phone";
import { getSignInWays } from "@/lib/signIn";

export type Way = "whatsapp" | "email";
const WAIT = 60; // Supabase sends one code per minute

/** Everything signing in does: Google, or a 6-digit code on WhatsApp or by email. New people get an account automatically. */
export function useSignIn(onDone?: () => void) {
  const { data: ways } = useQuery({ queryKey: ["sign-in-ways"], queryFn: () => getSignInWays(), staleTime: 5 * 60_000 });
  const [picked, setPicked] = useState<Way | null>(null);
  const [typed, setTyped] = useState({ whatsapp: "", email: "" });
  const [sentTo, setSentTo] = useState("");
  const [code, setCodeOnly] = useState("");
  const [busy, setBusy] = useState<"google" | "send" | "verify" | null>(null);
  const [wait, setWait] = useState(0);
  const [problem, setProblem] = useState("");
  const [done, setDone] = useState(false);
  useEffect(() => { if (!wait) return; const t = window.setTimeout(() => setWait((n) => n - 1), 1000); return () => window.clearTimeout(t); }, [wait]);
  const way: Way = picked ?? (ways?.whatsapp ? "whatsapp" : "email");

  const google = async () => {
    setBusy("google"); setProblem("");
    // Google's page shows ZANKYO once our own Google credentials are saved in the project's Users settings.
    const res = await lovable.auth.signInWithOAuth("google", { redirect_uri: window.location.href });
    if (res && "error" in res && res.error) setProblem("Google sign-in didn't work. Please try again.");
    else if (!(res && "redirected" in res && res.redirected)) onDone?.();
    setBusy(null);
  };

  const send = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const to = way === "whatsapp" ? toE164(typed.whatsapp) : typed.email.trim().toLowerCase();
    if (!to || (way === "email" && !/^\S+@\S+\.\S+$/.test(to))) { setProblem(way === "whatsapp" ? "Enter a 10-digit mobile number. Outside India, start with + and the country code." : "Enter a full email address."); return; }
    setBusy("send"); setProblem("");
    const { error } = await supabase.auth.signInWithOtp(way === "whatsapp" ? { phone: to, options: { shouldCreateUser: true, channel: "whatsapp" } } : { email: to, options: { shouldCreateUser: true } });
    setBusy(null);
    if (error) {
      setProblem(error.status === 429 ? "Please wait a minute before asking for another code." : way === "whatsapp" ? "We couldn't send a WhatsApp code. Check the number or use another way to sign in." : "We couldn't send the email. Check the address and try again.");
      return;
    }
    setSentTo(to); setCodeOnly(""); setWait(WAIT);
  };

  const check = async (token: string) => {
    if (busy) return;
    setBusy("verify"); setProblem("");
    const { error } = await supabase.auth.verifyOtp(way === "whatsapp" ? { phone: sentTo, token, type: "sms" } : { email: sentTo, token, type: "email" });
    setBusy(null);
    if (error) { setProblem("That code didn't work. Check it or send a new one."); return; }
    setDone(true);
    onDone?.();
  };

  return {
    ways, way, typed, sentTo, code, busy, wait, problem, done, google, send,
    pick: (w: Way) => { setPicked(w); setProblem(""); },
    type: (v: string) => { setTyped((t) => ({ ...t, [way]: v })); setProblem(""); },
    setCode: (v: string) => { setCodeOnly(v.replace(/\D/g, "").slice(0, 10)); setProblem(""); },
    verify: (e?: React.FormEvent) => { e?.preventDefault(); void check(code.trim()); },
    check,
    back: () => { setSentTo(""); setCodeOnly(""); setProblem(""); },
  };
}
