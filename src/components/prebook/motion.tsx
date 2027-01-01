import { useEffect, useRef, useState } from "react";
import front from "@/assets/zk/denim-front.webp";
import back from "@/assets/zk/denim-back.webp";
import sit from "@/assets/zk/denim-sit.webp";

const DIGITS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
function Digit({ n }: { n: number }) {
  return <span className="pb-digit"><span style={{ transform: `translateY(${-n * 10}%)` }}>{DIGITS.map((d) => <i key={d}>{d}</i>)}</span></span>;
}
/** The time until booking opens. Every digit rolls like a counter. */
export function Countdown({ left }: { left: number }) {
  const d = Math.floor(left / 86400), parts: Array<[string, number]> = [["hours", Math.floor(left / 3600) % 24], ["minutes", Math.floor(left / 60) % 60], ["seconds", left % 60]];
  if (d) parts.unshift([d === 1 ? "day" : "days", d]);
  return (
    <div className="pb-count" role="timer" aria-label={parts.map(([k, n]) => `${n} ${k}`).join(", ")}>
      {parts.map(([k, n]) => <div key={k} aria-hidden="true"><b>{String(n).padStart(2, "0").split("").map((c, i) => <Digit key={i} n={Number(c)} />)}</b><small>{k}</small></div>)}
    </div>
  );
}

/** The jeans' own edges, drawn on the photos (360 by 640). */
const SEW: Array<{ img: string; alt: string; title: string; text: string; seams: string[]; marks: string[] }> = [
  { img: front, alt: "Front of the jeans, from the waist to the shoes", title: "Wide at the knee", text: "The leg curves out from the hip and stays wide past the knee. That is the barrel shape.",
    seams: ["M103 192C97 230 86 290 82 345C77 400 76 455 82 500C86 535 90 560 97 582", "M244 192C256 235 271 290 280 345C288 395 291 445 288 495C285 535 281 560 278 582"], marks: ["M77 430H168", "M200 430H290"] },
  { img: back, alt: "Back of the jeans with both back pockets", title: "Closer at the hem", text: "Below the knee it comes back in, so the cloth stacks on the shoe and you don't walk on it.",
    seams: ["M114 212C106 265 97 330 91 390C85 440 84 500 89 545C92 575 96 592 100 606", "M250 212C260 265 270 330 276 390C280 440 279 500 273 545C269 575 265 592 262 606"], marks: ["M100 604H178", "M196 604H262"] },
  { img: sit, alt: "Sitting, the stiff denim folding at the knees", title: "It fades where you fold it", text: "Raw denim is stiff at first. Every time you sit, the same folds come back, and that is where the colour goes first.",
    seams: ["M14 252C5 300 14 360 40 412C56 445 64 470 62 496", "M346 252C355 300 346 360 322 412C306 445 302 470 304 496"], marks: ["M104 352C128 366 146 392 154 424", "M256 352C236 370 226 396 222 424"] },
];

const clamp = (v: number) => Math.min(1, Math.max(0, v));

/** Scrolling sews the shape of the jeans onto the photos: front, back, sitting. With reduced motion all three stand still, already sewn. */
export function Sewn() {
  const ref = useRef<HTMLElement>(null), [at, setAt] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let raf = 0;
    const draw = () => {
      raf = 0;
      const r = el.getBoundingClientRect(), p = clamp(-r.top / Math.max(1, r.height - window.innerHeight)) * SEW.length;
      SEW.forEach((_, i) => el.style.setProperty(`--s${i}`, clamp((p - i + (i ? 0.1 : 0.25)) / 0.75).toFixed(3)));
      setAt(Math.min(SEW.length - 1, Math.floor(p)));
    };
    const on = () => { raf ||= requestAnimationFrame(draw); };
    draw();
    window.addEventListener("scroll", on, { passive: true }); window.addEventListener("resize", on);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("scroll", on); window.removeEventListener("resize", on); };
  }, []);
  return (
    <section className="pb-sewn" ref={ref} aria-label="The shape">
      <div className="pb-sewn-in">
        {SEW.map((s, i) => (
          <figure key={s.title} data-on={i <= at ? "" : undefined} data-now={i === at ? "" : undefined} style={{ "--s": `var(--s${i}, 0)` } as React.CSSProperties}>
            <div className="pb-sewn-pic">
              <img src={s.img} alt={s.alt} width={900} height={1600} loading="lazy" />
              <svg viewBox="0 0 360 640" aria-hidden="true">
                <mask id={`pb-sew-${i}`} maskUnits="userSpaceOnUse" x="0" y="0" width="360" height="640">{[...s.seams, ...s.marks].map((d, k) => <path key={d} className={k < s.seams.length ? "run" : "run late"} d={d} pathLength={1} />)}</mask>
                <g mask={`url(#pb-sew-${i})`}>{[...s.seams, ...s.marks].map((d) => <path key={d} className="thread" d={d} />)}</g>
              </svg>
            </div>
            <figcaption><h2>{s.title}</h2><p>{s.text}</p></figcaption>
          </figure>
        ))}
      </div>
    </section>
  );
}

/** Sets --p from 0 to 1 while the element travels up the screen. */
export function useTravel<E extends HTMLElement>() {
  const ref = useRef<E>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let raf = 0;
    const draw = () => { raf = 0; const r = el.getBoundingClientRect(), h = window.innerHeight; el.style.setProperty("--p", clamp((h * 0.82 - r.top) / Math.max(1, Math.min(r.height, h * 0.7))).toFixed(3)); };
    const on = () => { raf ||= requestAnimationFrame(draw); };
    draw();
    window.addEventListener("scroll", on, { passive: true }); window.addEventListener("resize", on);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("scroll", on); window.removeEventListener("resize", on); };
  }, []);
  return ref;
}

/** True while the element is on the screen. */
export function useSeen(ref: React.RefObject<HTMLElement | null>) {
  const [seen, setSeen] = useState(true);
  useEffect(() => {
    if (!ref.current) return;
    const io = new IntersectionObserver(([e]) => setSeen(!!e?.isIntersecting), { rootMargin: "0px 0px -90px 0px" });
    io.observe(ref.current);
    return () => io.disconnect();
  }, [ref]);
  return seen;
}
