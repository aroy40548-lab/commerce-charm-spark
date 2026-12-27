import { useEffect, useMemo, useRef, type ReactNode } from "react";
import { Loader2 } from "lucide-react";
import word from "@/assets/zk/launch-word.png";
import { GoogleIcon } from "@/components/SignInIcons";
import { T } from "@/components/zk/content";
import { useSignIn } from "@/hooks/useSignIn";

/** A barcode of whatever is written on the tag. Empty tags have even bars. */
function Bars({ of }: { of: string }) {
  const s = of.replace(/\s/g, "");
  const [bars, w] = useMemo(() => {
    let x = 0, h = 7; const out: Array<[number, number]> = [];
    for (let i = 0; i < 46; i++) { h = (h * 31 + (s ? s.charCodeAt(i % s.length) + i * (s.length + 3) : 0)) % 9973; const b = s ? 1 + (h % 5) : 2; out.push([x, b]); x += b + (s ? 1 + ((h >> 3) % 4) : 4.52); }
    return [out, x] as const;
  }, [s]);
  return <svg viewBox={`0 0 ${w} 46`} preserveAspectRatio="none" aria-hidden="true">{bars.map(([x, b], i) => <rect key={i} x={x} width={b} height="46" />)}</svg>;
}

/** The sign-in page: a garment tag on a cord. What you type becomes its barcode, and it turns over for the code. */
export function SignInTag({ note }: { note?: ReactNode }) {
  const s = useSignIn(), { ways, way, busy } = s, back = !!s.sentTo;
  const first = useRef<HTMLInputElement>(null), box = useRef<HTMLInputElement>(null), was = useRef(false);
  useEffect(() => {
    if (back === was.current) return;
    was.current = back;
    const t = window.setTimeout(() => (back ? box : first).current?.focus({ preventScroll: true }), back ? 500 : 50);
    return () => window.clearTimeout(t);
  }, [back]);
  const label = way === "whatsapp" ? (s.typed.whatsapp.trim() ? (/^[+0]/.test(s.typed.whatsapp.trim()) ? s.typed.whatsapp.trim() : `+91 ${s.typed.whatsapp.trim()}`) : "") : s.typed.email.trim();
  const byCode = !!ways && (ways.whatsapp || ways.email), n = Math.max(6, s.code.length);
  const foot = <div className="bc"><Bars of={label} /><p><span>{(label || "YOUR TAG").slice(0, 26)}</span><span>ZANKYO</span></p></div>;
  const spin = <Loader2 className="h-5 w-5 animate-spin" />;
  return (
    <div className="page on sit">
      <section className="say">
        <img src={word} alt="ZANKYO" width={2400} height={292} />
        <h1><T k="acc.title" /></h1>
        <p><T k="acc.text" /></p>
        <ul><li>Track every order to your door</li><li>Saved pieces on every phone and laptop</li><li>Earn when friends buy with your link</li></ul>
        {note}
      </section>
      <section className="hang" data-side={back ? "code" : "front"}>
        <svg className="cord" viewBox="0 0 60 176" aria-hidden="true"><path d="M30 0V96C30 118 18 128 18 146s6 24 12 24 12-6 12-24-12-28-12-50" /></svg>
        <div className="flip"><div className={`in${back ? " back" : ""}`}>
          <div className="f" inert={back}><i className="eye" /><div className="t">
            <h2>Sign in</h2><p className="sub">New here? This makes your account too.</p>
            {!ways ? <div className="grid min-h-60 place-items-center">{spin}</div> : <>
              {ways.google && <button type="button" className="go g" disabled={!!busy} onClick={() => void s.google()}>{busy === "google" ? spin : <GoogleIcon />} Continue with Google</button>}
              {ways.google && byCode && <div className="or">or get a code</div>}
              {byCode && <form onSubmit={(e) => void s.send(e)} noValidate>
                <label htmlFor="sit-to">{way === "whatsapp" ? "WhatsApp number" : "Email"}</label>
                <div className="fi">{way === "whatsapp" && !/^[+0]/.test(s.typed.whatsapp.trim()) && <span>+91</span>}
                  <input key={way} ref={first} id="sit-to" value={s.typed[way]} onChange={(e) => s.type(e.target.value)} {...(way === "whatsapp" ? { type: "tel", inputMode: "tel" as const, autoComplete: "tel", placeholder: "98765 43210" } : { type: "email", autoComplete: "email", placeholder: "you@email.com" })} />
                </div>
                <button className={`go ${way === "whatsapp" ? "wa" : "em"}`} disabled={!!busy}>{busy === "send" && spin}{way === "whatsapp" ? "Send code on WhatsApp" : "Email me a code"}</button>
              </form>}
              <p className="err" role="alert">{back ? "" : s.problem}</p>
              {ways.whatsapp && ways.email && <button type="button" className="lk" onClick={() => s.pick(way === "whatsapp" ? "email" : "whatsapp")}>{way === "whatsapp" ? "Use email instead" : "Use WhatsApp instead"}</button>}
              {!ways.google && !byCode && <p role="alert">Sign-in is switched off right now.</p>}
            </>}
            {foot}
          </div></div>
          <div className="f b" inert={!back}><i className="eye" /><div className={`t${s.done ? " done" : ""}`}>
            <h2>Enter the code</h2><p className="sub">{way === "whatsapp" ? "Sent on WhatsApp to" : "Sent to"} {s.sentTo}</p>
            <form onSubmit={s.verify}>
              <div className="cd" style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }}>
                {Array.from({ length: n }, (_, i) => <i key={i} className={`${s.code[i] ? "on" : ""}${i === s.code.length ? " nx" : ""}`}>{s.code[i] ?? ""}</i>)}
                <input ref={box} inputMode="numeric" autoComplete="one-time-code" aria-label="Sign-in code" value={s.code} onChange={(e) => { s.setCode(e.target.value); const v = e.target.value.replace(/\D/g, ""); if (v.length === 6 && s.code.length < 6) void s.check(v); }} />
              </div>
              <button className="go" disabled={!!busy || s.code.length < 6}>{busy === "verify" && spin}Sign in</button>
              <p className="err" role="alert">{back ? s.problem : ""}</p>
            </form>
            <div className="two"><button type="button" onClick={s.back}>Change {way === "whatsapp" ? "number" : "email"}</button><button type="button" disabled={!!s.wait || !!busy} onClick={() => void s.send()}>{s.wait ? `Send again in ${s.wait}s` : "Send a new code"}</button></div>
            <div className="st" role="status">{s.done ? "You're in" : ""}</div>
            {foot}
          </div></div>
        </div></div>
      </section>
    </div>
  );
}
