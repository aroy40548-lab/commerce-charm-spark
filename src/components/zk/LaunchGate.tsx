import { useEffect, useRef, useState, type CSSProperties } from "react";
import { useContent } from "@/components/zk/content";
import word from "@/assets/zk/launch-word.png";
import mark from "@/assets/zk/launch-mark.png";

/** Live store paths that stay open while the launch page is on (payment partners check them). */
export const LAUNCH_OPEN = /^\/(main|test100|auth|about|terms|privacy|returns)(\/|$)/;

const pad = (n: number) => String(Math.max(0, n)).padStart(2, "0");
/** Where each letter sits in the wordmark image (2400 × 292). */
const W = 2400;
const LETTERS: [number, number][] = [[0, 365], [416, 798], [870, 1201], [1300, 1632], [1672, 2024], [2072, 2400]];
/** A fixed barcode, so it looks the same on every visit. */
const BARS = Array.from({ length: 46 }, (_, i) => 1 + ((i * 7919) % 5 === 0 ? 3 : (i * 104729) % 3));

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

const masked = (x0: number, x1: number): CSSProperties => {
  const w = x1 - x0;
  const m = { maskImage: `url(${word})`, maskSize: `${(W / w) * 100}% 100%`, maskPosition: `${(x0 / (W - w)) * 100}% 0`, maskRepeat: "no-repeat" };
  return { left: `${(x0 / W) * 100}%`, width: `${(w / W) * 100}%`, ...m, WebkitMaskImage: m.maskImage, WebkitMaskSize: m.maskSize, WebkitMaskPosition: m.maskPosition, WebkitMaskRepeat: "no-repeat" } as CSSProperties;
};

/** "Not launched yet" page shown on the main domain until Admin → Edit Store → Launch page is switched off. */
export function LaunchGate() {
  const { text } = useContent();
  const iso = text("launch.date");
  const c = useCountdown(iso);
  const root = useRef<HTMLDivElement>(null);
  const [y, mo, d] = iso.slice(0, 10).split("-");
  const date = d && mo && y ? `${d}.${mo}.${y}` : "";

  useEffect(() => {
    const t = document.title;
    document.title = "ZANKYO — launching soon";
    return () => { document.title = t; };
  }, []);

  // The slashes lean towards the pointer on laptops (one frame at a time, nothing on phones).
  useEffect(() => {
    const el = root.current;
    if (!el || !matchMedia("(hover: hover) and (pointer: fine)").matches || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0;
    const move = (e: PointerEvent) => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        el.style.setProperty("--px", ((e.clientX / innerWidth) - 0.5).toFixed(3));
        el.style.setProperty("--py", ((e.clientY / innerHeight) - 0.5).toFixed(3));
      });
    };
    window.addEventListener("pointermove", move, { passive: true });
    return () => { cancelAnimationFrame(raf); window.removeEventListener("pointermove", move); };
  }, []);

  const wordStyle = { maskImage: `url(${word})`, WebkitMaskImage: `url(${word})` } as CSSProperties;
  return (
    <div className="zk zk-launch" ref={root}>
      <div className="zl-bg" aria-hidden />
      <svg className="zl-slashes" viewBox="0 0 1920 1080" preserveAspectRatio="xMaxYMid slice" aria-hidden>
        <polygon className="s1" points="1110,104 1180,0 1430,0 1122,468 1110,474" />
        <polygon className="s2" points="1640,0 1850,0 1192,1012 902,1012 1430,222 1488,222" />
        <polygon className="s3" points="1902,216 1920,216 1920,560 1600,1012 1326,1012" />
        <polygon className="sweep" points="1300,0 1340,0 760,1080 720,1080" />
      </svg>
      <div className="zl-grain" aria-hidden />
      <p className="zl-vert" aria-hidden><span>ONCE IT'S GONE · IT'S GONE · ONCE IT'S GONE · IT'S GONE · </span><span>ONCE IT'S GONE · IT'S GONE · ONCE IT'S GONE · IT'S GONE · </span></p>

      <div className="zl-page">
        <div className="zl-top">
          <div className="zl-id">
            <span className="zl-mark" style={{ maskImage: `url(${mark})`, WebkitMaskImage: `url(${mark})` } as CSSProperties} aria-hidden />
            <p className="zl-meta"><span>ZANKYO</span><span>INDIAN STREETWEAR</span><span>ARCHIVE // DROP 001</span></p>
          </div>
          <div className="zl-code" aria-hidden>
            <div className="zl-bars">{BARS.map((w, i) => <i key={i} style={{ width: w * 1.6, animationDelay: `${0.6 + i * 0.012}s` }} />)}<b /></div>
            <small>ZK-001-{y ?? "2027"}-IN</small>
          </div>
        </div>

        <h1 className="zl-word" aria-label="ZANKYO">
          {LETTERS.map(([a, b], i) => <span key={i} style={{ ...masked(a, b), animationDelay: `${0.35 + i * 0.08}s` }} />)}
          <i className="g1" style={wordStyle} aria-hidden /><i className="g2" style={wordStyle} aria-hidden />
        </h1>

        <div className="zl-info">
          <div className="zl-say">
            <p className="zl-tag"><i />{text("launch.tag")}</p>
            <h2>{text("launch.title")}</h2>
            <p className="zl-line">{text("launch.line")}</p>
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
          </div>
          <div className="zl-clock">
            <p className="zl-when">{text("launch.when")}</p>
            <div className="zl-count">
              {c?.done ? <p className="zl-soon">Any moment now</p> : ([["Days", c?.d], ["Hours", c?.h], ["Min", c?.m], ["Sec", c?.s]] as const).map(([l, v]) => (
                <div className="zl-cell" key={l}><b key={v ?? "-"}>{v === undefined ? "--" : pad(v)}</b><span>{l}</span></div>
              ))}
            </div>
          </div>
        </div>

        <div className="zl-rule" aria-hidden />
        <div className="zl-bottom">
          <p className="zl-story">{text("intro.line").toUpperCase()}</p>
          <p className="zl-drop">DROP 001 // {date} // ZANKYO.IN</p>
        </div>
      </div>
    </div>
  );
}
