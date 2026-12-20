import { useEffect, useLayoutEffect, useRef } from "react";
import { useRouterState } from "@tanstack/react-router";
import { Flair } from "@/components/zk/Flair";
import { Intro } from "@/components/zk/Intro";
import { calm, onPhone } from "@/components/zk/motion";

declare global { interface Window { __zkR?: number } }

const REVEAL = ".facts>div,.eyebrow,.sh,.lk-strip>*,.ctiles>*,.pgrid>*,.drops3>*,.mani,.band,.ww-h,.ww-g>*,.ww .row,.pt";
const HEAD: Array<[string, number, string?]> = [[".tick", 0, "zk-t"], ["header.z", 1, "zk-t"], [".hx-eb", 2], [".hx h1", 3], [".hx p", 5], [".hx .row", 6], [".hx-code", 7], [".hx-cards", 8], [".hx .hmq", 9], ["#tabs", 8, "zk-b"]];

// The server has no screen to lay out.
const useBeforePaint = typeof window === "undefined" ? useEffect : useLayoutEffect;

/** Sections pop in one by one as you scroll to them. */
class Reveal {
  private marked = new WeakSet<Element>();
  private pending = new Set<HTMLElement>();
  private head: Array<[HTMLElement, number]> = [];
  private io: IntersectionObserver | null = null;
  private base = 0;
  private n = 0;
  private mark(e: HTMLElement, cls = "zk-r") {
    if (this.marked.has(e)) return false;
    this.marked.add(e);
    e.classList.add(cls);
    if (cls === "zk-r") e.style.setProperty("--zrot", `${this.n++ % 2 ? 2.5 : -2.5}deg`);
    return true;
  }
  private clean(e: HTMLElement, ms: number) {
    window.setTimeout(() => { e.classList.remove("zk-r", "zk-t", "zk-b", "zk-i"); ["--zd", "--zb", "--zrot"].forEach((p) => e.style.removeProperty(p)); }, ms);
  }
  private show(list: HTMLElement[]) {
    list.sort((a, b) => (a.compareDocumentPosition(b) & 2 ? 1 : -1)).forEach((e, k) => {
      this.io?.unobserve(e); this.pending.delete(e);
      const z = Math.min(k, 6);
      e.style.setProperty("--zb", `${this.base}ms`); e.style.setProperty("--zd", String(z));
      e.classList.add("zk-i"); this.clean(e, this.base + z * 90 + 1400);
    });
  }
  /** `opened`: the shopper just came to this page, so what is on the first screen is simply there and only the rest pops in. */
  collect(opened = false) {
    document.querySelectorAll<HTMLElement>(".page").forEach((pg) => pg.querySelectorAll<HTMLElement>(REVEAL).forEach((e) => {
      if (e.closest(".hx") || e.hidden) return;
      if (opened && !this.marked.has(e) && e.getBoundingClientRect().top + window.scrollY < window.innerHeight) { this.marked.add(e); return; }
      if (this.mark(e)) { this.pending.add(e); this.io?.observe(e); }
    }));
  }
  prepare() {
    for (const [sel, d, cls] of HEAD) { const e = document.querySelector<HTMLElement>(`.zk ${sel}`); if (e && this.mark(e, cls)) this.head.push([e, d]); }
    document.documentElement.classList.add("zk-rv");
    this.collect();
  }
  start(fast: boolean) {
    if (this.io) return;
    window.__zkR = 1;
    const zb = fast ? 150 : 500;
    this.base = zb;
    for (const [e, d] of this.head) { e.style.setProperty("--zb", `${zb}ms`); e.style.setProperty("--zd", String(d)); e.classList.add("zk-i"); this.clean(e, zb + d * 90 + 1400); }
    window.setTimeout(() => document.documentElement.classList.remove("zk-hold"), zb + 850);
    this.io = new IntersectionObserver((es) => { const v = es.filter((x) => x.isIntersecting).map((x) => x.target as HTMLElement); if (v.length) this.show(v); }, { threshold: 0.05, rootMargin: "0px 0px -6% 0px" });
    this.pending.forEach((e) => this.io?.observe(e));
    window.setTimeout(() => { this.base = 0; }, 1500);
  }
}

/** Liquid cursor: laptops with a mouse only. */
function useLiquidCursor(canvas: React.RefObject<HTMLCanvasElement | null>) {
  useEffect(() => {
    const cv = canvas.current;
    const wide = window.matchMedia("(min-width: 901px)");
    const c = cv?.getContext("2d");
    if (!cv || !c || !window.matchMedia("(hover: hover) and (pointer: fine)").matches || !wide.matches || calm() || document.documentElement.classList.contains("zk-lite")) return;
    const N = 8, B = Array.from({ length: N }, () => ({ x: -99, y: -99, vx: 0, vy: 0, r: 0 }));
    const m = { x: -99, y: -99, on: false, big: false, down: false };
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    let w = 0, h = 0, run = false, raf = 0;
    const size = () => { w = window.innerWidth; h = window.innerHeight; cv.width = w * dpr; cv.height = h * dpr; c.setTransform(dpr, 0, 0, dpr, 0, 0); };
    size();
    const tick = () => {
      if (!wide.matches) { run = false; return; }
      c.clearRect(0, 0, w, h);
      let moving = false;
      B.forEach((b, i) => {
        const lead = i ? B[i - 1]! : m, k = i ? 0.34 - i * 0.018 : 0.3, px = b.x, py = b.y;
        b.x += (lead.x - b.x) * k; b.y += (lead.y - b.y) * k; b.vx = b.x - px; b.vy = b.y - py;
        const sp = Math.hypot(b.vx, b.vy), want = Math.max(3, (m.down ? 9 : m.big ? 30 : 15) * (1 - i * 0.085));
        b.r += (want - b.r) * 0.2;
        if (sp > 0.15 || Math.abs(want - b.r) > 0.3) moving = true;
        const st = Math.min(sp * 0.09, 1.1);
        c.save(); c.translate(b.x, b.y); c.rotate(Math.atan2(b.vy, b.vx)); c.beginPath();
        c.ellipse(0, 0, b.r * (1 + st), b.r / Math.sqrt(1 + st), 0, 0, 6.2832); c.fillStyle = "#fff"; c.fill(); c.restore();
      });
      const last = B[N - 1]!;
      if (moving || (m.on && Math.hypot(last.x - m.x, last.y - m.y) > 0.6)) raf = requestAnimationFrame(tick); else run = false;
    };
    const wake = () => { if (!run) { run = true; raf = requestAnimationFrame(tick); } };
    const move = (e: MouseEvent) => {
      if (!m.on) B.forEach((b) => { b.x = e.clientX; b.y = e.clientY; });
      m.x = e.clientX; m.y = e.clientY; m.on = true;
      m.big = !!(e.target as Element | null)?.closest?.("a,button,input,textarea,select,summary,[role=tab],label");
      cv.style.opacity = "1"; wake();
    };
    const leave = () => { m.on = false; cv.style.opacity = "0"; };
    const down = () => { m.down = true; wake(); };
    const up = () => { m.down = false; };
    window.addEventListener("resize", size); window.addEventListener("mousemove", move, { passive: true });
    window.addEventListener("mousedown", down); window.addEventListener("mouseup", up); document.addEventListener("mouseleave", leave);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", size); window.removeEventListener("mousemove", move);
      window.removeEventListener("mousedown", down); window.removeEventListener("mouseup", up); document.removeEventListener("mouseleave", leave);
    };
  }, [canvas]);
}

/** Everything that moves across the whole store. Display only. */
export function StoreMotion({ ready }: { ready: boolean }) {
  // The page that is really on screen; the address changes a little earlier, while the page still loads.
  const page = useRouterState({ select: (s) => s.matches[s.matches.length - 1]?.pathname ?? "/" });
  const waiting = useRouterState({ select: (s) => s.status === "pending" });
  const reveal = useRef<Reveal | null>(null);
  const wipe = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const first = useRef(true);
  useLiquidCursor(canvas);

  // Child effects run first, so the page is prepared here before the intro can end.
  if (typeof window !== "undefined" && !reveal.current) reveal.current = new Reveal();
  const begin = (fast: boolean) => { reveal.current?.prepare(); reveal.current?.start(fast); };

  useEffect(() => { if (!calm()) document.documentElement.classList.add("zm"); }, []);

  // The slashes cover the exact moment one page replaces the other.
  useBeforePaint(() => {
    if (first.current) { first.current = false; return; }
    document.documentElement.classList.add("zk-nav");
    if (window.__zkR) reveal.current?.collect(true);
    const el = wipe.current;
    if (!el || calm() || document.documentElement.classList.contains("zk-intro")) return;
    el.style.visibility = "visible";
    const runs = [...el.children].map((b, i) => b.animate(
      [{ transform: "translateX(0) skewX(-24deg)" }, { transform: `translateX(${i === 0 ? -190 : i === 1 ? 900 : 190}%) skewX(-24deg)` }],
      { duration: onPhone() ? 300 : 360, delay: i === 1 ? 25 : 0, easing: "cubic-bezier(.7,0,.2,1)", fill: "both" },
    ));
    const hide = () => { el.style.visibility = "hidden"; };
    runs[runs.length - 1]!.onfinish = hide;
    return () => { runs.forEach((r) => r.cancel()); hide(); };
  }, [page]);

  // Per page: reveal new sections, light up headings, rest the loops nobody can see.
  useEffect(() => {
    const t = window.setTimeout(() => { if (window.__zkR) reveal.current?.collect(document.documentElement.classList.contains("zk-nav")); }, 60);
    const seen = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("zm-in"); seen.unobserve(e.target); } }), { threshold: 0.2 });
    document.querySelectorAll(".zk .sh, .zk .facts").forEach((e) => seen.observe(e));
    const rest = new IntersectionObserver((es) => es.forEach((e) => e.target.classList.toggle("zm-off", !e.isIntersecting)), { rootMargin: "80px" });
    document.querySelectorAll(".zk .tick, .zk .hx, .zk .mani").forEach((e) => rest.observe(e));
    return () => { window.clearTimeout(t); seen.disconnect(); rest.disconnect(); };
  }, [page, ready]);

  return (
    <>
      <Intro onEnd={begin} />
      <Flair ready={ready} />
      <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden="true"><filter id="zkgoo"><feGaussianBlur stdDeviation="7" /><feColorMatrix values="1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 0 24 -10" /></filter></svg>
      <canvas id="zkb" ref={canvas} aria-hidden="true" />
      <div id="zkwait" data-on={waiting || undefined} aria-hidden="true" />
      <div id="zmw" ref={wipe} aria-hidden="true"><i /><i /><i /></div>
    </>
  );
}
