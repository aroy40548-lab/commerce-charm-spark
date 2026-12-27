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
  const s = useSignIn(), { ways, busy } = s, back = !!s.sentTo;
  const first = useRef<HTMLInputElement>(null), box = useRef<HTMLInputElement>(null), was = useRef(false);
  useEffect(() => {
    if (back === was.current) return;
    was.current = back;
    const t = window.setTimeout(() => (back ? box : first).current?.focus({ preventScroll: true }), back ? 500 : 50);
    return () => window.clearTimeout(t);
  }, [back]);
  // Signs in by itself once the typing stops.
  const { code, check } = s, tried = useRef("");
  useEffect(() => {
    if (!back || code.length < 6 || tried.current === code) return;
    const t = window.setTimeout(() => { tried.current = code; void check(code); }, 800);
    return () => window.clearTimeout(t);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code, back]);
  const num = s.typed.trim(), label = num && !/^[+0]/.test(num) ? `+91 ${num}` : num;
  const byCode = !!ways?.whatsapp, n = Math.max(6, s.code.length);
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
              {ways.google && byCode && <div className="or">or use WhatsApp</div>}
              {byCode && <form onSubmit={(e) => void s.send(e)} noValidate>
                <label htmlFor="sit-to">WhatsApp number</label>
                <div className="fi">{!/^[+0]/.test(num) && <span>+91</span>}
                  <input ref={first} id="sit-to" value={s.typed} onChange={(e) => s.type(e.target.value)} type="tel" inputMode="tel" autoComplete="tel" placeholder="98765 43210" />
                </div>
                <button className="go wa" disabled={!!busy}>{busy === "send" && spin}Send code on WhatsApp</button>
              </form>}
              <p className="err" role="alert">{back ? "" : s.problem}</p>
              {!ways.google && !byCode && <p role="alert">Sign-in is switched off right now.</p>}
            </>}
            {foot}
          </div></div>
          <div className="f b" inert={!back}><i className="eye" /><div className={`t${s.done ? " done" : ""}`}>
            <h2>Enter the code</h2><p className="sub">Sent on WhatsApp to {s.sentTo}</p>
            <form onSubmit={s.verify}>
              <div className="cd" style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }}>
                {Array.from({ length: n }, (_, i) => <i key={i} className={`${s.code[i] ? "on" : ""}${i === s.code.length ? " nx" : ""}`}>{s.code[i] ?? ""}</i>)}
                <input ref={box} inputMode="numeric" autoComplete="one-time-code" aria-label="Sign-in code" value={s.code} onChange={(e) => s.setCode(e.target.value)} />
              </div>
              <button className="go" disabled={!!busy || s.code.length < 6}>{busy === "verify" && spin}Sign in</button>
              <p className="err" role="alert">{back ? s.problem : ""}</p>
            </form>
            <div className="two"><button type="button" onClick={s.back}>Change number</button><button type="button" disabled={!!s.wait || !!busy} onClick={() => void s.send()}>{s.wait ? `Send again in ${s.wait}s` : "Send a new code"}</button></div>
            <div className="st" role="status">{s.done ? "You're in" : ""}</div>
            {foot}
          </div></div>
        </div></div>
      </section>
    </div>
  );
}
