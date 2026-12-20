import { useEffect } from "react";
import { useLocation } from "@tanstack/react-router";
import { calm } from "@/components/zk/motion";

const SLASH = "polygon(38% 0,100% 0,62% 100%,0 100%)";

/** Small red slashes fly out of a button. */
function burst(from: Element) {
  const host = document.querySelector(".zk"), r = from.getBoundingClientRect();
  if (!host || !r.width) return;
  for (let i = 0; i < 12; i++) {
    const e = document.createElement("i"), a = (i / 12) * Math.PI * 2 + Math.random() * 0.4, d = 34 + Math.random() * 44, s = 6 + Math.random() * 9;
    e.style.cssText = `position:fixed;left:${r.left + r.width / 2}px;top:${r.top + r.height / 2}px;width:${s}px;height:${s * 1.7}px;background:${i % 3 ? "#e0323e" : "#f3f1ec"};clip-path:${SLASH};z-index:9001;pointer-events:none`;
    host.appendChild(e);
    e.animate([{ transform: "translate(-50%,-50%) scale(.3)", opacity: 1 }, { transform: `translate(${Math.cos(a) * d}px,${Math.sin(a) * d}px) rotate(${(Math.random() - 0.5) * 120}deg) scale(1)`, opacity: 0 }],
      { duration: 620 + Math.random() * 220, easing: "cubic-bezier(.1,.8,.3,1)" }).onfinish = () => e.remove();
  }
}

/** Extra motion for the store and Social. Display only: it never blocks a tap and stays off for people who prefer less motion. */
export function Flair({ ready }: { ready: boolean }) {
  const { pathname } = useLocation();

  // Reading line, hover tilt, pulling buttons, bursts.
  useEffect(() => {
    if (calm()) return;
    const mouse = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    const line = document.querySelector<HTMLElement>("#zkline");
    let raf = 0, held: HTMLElement | null = null, x = 0, y = 0;
    const progress = () => { const m = document.documentElement.scrollHeight - window.innerHeight; line?.style.setProperty("transform", `scaleX(${m > 200 ? Math.min(1, window.scrollY / m) : 0})`); };
    const let_go = () => { held?.style.removeProperty("--rx"); held?.style.removeProperty("--ry"); held?.style.removeProperty("--px"); held?.style.removeProperty("--py"); held?.removeAttribute("data-held"); held = null; };
    const frame = () => {
      raf = 0;
      progress();
      if (!held) return;
      const r = held.getBoundingClientRect(), px = (x - r.left) / r.width - 0.5, py = (y - r.top) / r.height - 0.5;
      if (held.matches(".btn")) { held.style.setProperty("--px", `${(px * 10).toFixed(1)}px`); held.style.setProperty("--py", `${(py * 8).toFixed(1)}px`); }
      else { held.style.setProperty("--rx", `${(-py * 9).toFixed(2)}deg`); held.style.setProperty("--ry", `${(px * 11).toFixed(2)}deg`); }
    };
    const ask = () => { if (!raf) raf = requestAnimationFrame(frame); };
    const move = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      x = e.clientX; y = e.clientY;
      const t = (e.target as Element | null)?.closest?.<HTMLElement>(".zk .pimg, .zk .ct, .zk .btn:not(:disabled), .zk .zks-tilt") ?? null;
      if (t !== held) { let_go(); held = t; t?.setAttribute("data-held", ""); }
      if (held) ask();
    };
    const tap = (e: MouseEvent) => {
      const b = (e.target as Element | null)?.closest?.("button[aria-pressed='false']");
      if (b?.matches(".heart, [aria-label='Like'], [aria-label='Save'], [aria-label='Follow']")) burst(b);
    };
    progress();
    window.addEventListener("scroll", ask, { passive: true });
    document.addEventListener("click", tap, true);
    if (mouse) document.addEventListener("pointermove", move, { passive: true });
    return () => { cancelAnimationFrame(raf); let_go(); window.removeEventListener("scroll", ask); document.removeEventListener("click", tap, true); document.removeEventListener("pointermove", move); };
  }, [pathname]);

  // Photos open like a slash, Social cards rise, both once. New cards are picked up while the feed grows.
  useEffect(() => {
    if (calm()) return;
    const WHAT = ".zk .ww-g figure, .zk .ubq, .zk .ubc, .zk-social .zk-feed-card, .zk-social .zks-cell, .zk-social .zks-row";
    const done = new WeakSet<Element>();
    const io = new IntersectionObserver((es) => {
      let k = 0;
      es.forEach((e) => {
        if (!e.isIntersecting) return;
        io.unobserve(e.target);
        const el = e.target as HTMLElement, delay = Math.min(k++, 6) * 70;
        const frames = el.matches(".ww-g figure, .ubq")
          ? [{ clipPath: "polygon(0 0,0 0,-30% 100%,-30% 100%)" }, { clipPath: "polygon(0 0,130% 0,100% 100%,-30% 100%)" }]
          : [{ opacity: 0, transform: "translateY(46px) skewY(2.5deg) scale(.96)" }, { opacity: 1, transform: "none" }];
        el.animate(frames, { duration: el.matches(".ww-g figure, .ubq") ? 1000 : 620, delay, easing: "cubic-bezier(.16,1,.3,1)", fill: "backwards" });
      });
    }, { threshold: 0.06 });
    const collect = () => document.querySelectorAll(WHAT).forEach((e) => { if (done.has(e)) return; done.add(e); io.observe(e); });
    collect();
    const main = document.querySelector(".zk main");
    let t = 0;
    const mo = new MutationObserver(() => { window.clearTimeout(t); t = window.setTimeout(collect, 60); });
    if (main) mo.observe(main, { childList: true, subtree: true });
    return () => { window.clearTimeout(t); mo.disconnect(); io.disconnect(); };
  }, [pathname, ready]);

  return <div id="zkline" aria-hidden="true" />;
}

/** Three moving slashes, shown while something loads. */
export function SlashLoader({ className = "" }: { className?: string }) {
  return <span className={`zks-load ${className}`} role="status" aria-label="Loading"><i /><i /><i /></span>;
}
