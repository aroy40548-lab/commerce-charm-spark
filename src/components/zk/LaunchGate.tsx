import { useEffect, useState } from "react";
import { useContent } from "@/components/zk/content";

/** Live store paths that stay open while the launch page is on (payment partners check them). */
export const LAUNCH_OPEN = /^\/(main|auth|about|terms|returns)(\/|$)/;

const pad = (n: number) => String(Math.max(0, n)).padStart(2, "0");

function useCountdown(iso: string) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, []);
  const end = Date.parse(`${iso}:00+05:30`);
  if (now === null || !Number.isFinite(end)) return null;
  const s = Math.max(0, Math.floor((end - now) / 1000));
  return { done: s === 0, d: Math.floor(s / 86400), h: Math.floor(s / 3600) % 24, m: Math.floor(s / 60) % 60, s: s % 60 };
}

function Digit({ v, label }: { v: string; label: string }) {
  return (
    <div className="zl-cell">
      <b key={v}>{v}</b>
      <span>{label}</span>
    </div>
  );
}

/** "Not launched yet" page shown on the main domain until Admin → Edit Store → Launch page is switched off. */
export function LaunchGate() {
  const { text } = useContent();
  const word = text("intro.word") || "ZANKYO";
  const c = useCountdown(text("launch.date"));
  useEffect(() => {
    const t = document.title;
    document.title = `${word} — launching soon`;
    return () => { document.title = t; };
  }, [word]);
  const ring = `${text("intro.line")} · ${text("intro.kanji")} · ${word} · DROP 001 · `.toUpperCase();
  return (
    <div className="zk zk-launch">
      <div className="zl-glow" aria-hidden />
      <div className="zl-grid" aria-hidden />
      <div className="zl-scan" aria-hidden />
      <div className="zl-slash" aria-hidden><i /><i /><i /></div>
      <div className="zl-kanji" aria-hidden>{text("intro.kanji")}</div>

      <svg className="zl-ring" viewBox="0 0 400 400" aria-hidden>
        <defs><path id="zl-c" d="M200,200 m-170,0 a170,170 0 1,1 340,0 a170,170 0 1,1 -340,0" /></defs>
        <text><textPath href="#zl-c">{ring.repeat(3).slice(0, 160)}</textPath></text>
      </svg>

      <main className="zl-in">
        <p className="zl-tag"><i />{text("launch.tag")}</p>
        <h1 className="zl-word" aria-label={word}>
          {[...word].map((ch, i) => (
            <span key={i} data-ch={ch} style={{ animationDelay: `${0.15 + i * 0.09}s` }}>{ch}</span>
          ))}
        </h1>
        <h2 className="zl-title">{text("launch.title")}</h2>
        <p className="zl-line">{text("launch.line")}</p>

        <p className="zl-when">{text("launch.when")}</p>
        <div className="zl-count" aria-live="off">
          {c && !c.done ? (
            <>
              <Digit v={pad(c.d)} label="Days" />
              <Digit v={pad(c.h)} label="Hours" />
              <Digit v={pad(c.m)} label="Min" />
              <Digit v={pad(c.s)} label="Sec" />
            </>
          ) : c?.done ? (
            <p className="zl-soon">Any moment now</p>
          ) : (
            ["Days", "Hours", "Min", "Sec"].map((l) => <Digit key={l} v="--" label={l} />)
          )}
        </div>

        <div className="zl-cta">
          <a className="zl-btn ig" href={text("foot.insta")} target="_blank" rel="noopener noreferrer">
            <svg viewBox="0 0 24 24" aria-hidden><rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4.2" /><circle cx="17.4" cy="6.6" r="1.1" className="f" /></svg>
            {text("launch.insta")}
          </a>
          <a className="zl-btn wa" href={text("foot.wa")} target="_blank" rel="noopener noreferrer">
            <svg viewBox="0 0 24 24" aria-hidden><path d="M4 20l1.3-4A8 8 0 1 1 8.4 19z" /><path d="M9 8.6c0 3 2.4 5.9 5.6 6.4l1.2-1.4-1.8-1-1 .8c-1.2-.5-2.2-1.5-2.7-2.7l.8-1-1-1.8z" className="f" /></svg>
            {text("launch.wa")}
          </a>
        </div>
      </main>

      <div className="zl-tick" aria-hidden>
        <div>{Array.from({ length: 8 }, (_, i) => <span key={i}>{text("launch.tag")} ✦ {text("launch.when")} ✦ {word} ✦ </span>)}</div>
      </div>
      <p className="zl-foot">
        <a href="/about">About</a><a href="/terms">Terms</a><a href="/returns">Returns</a><span>© {word}</span>
      </p>
    </div>
  );
}
