import { useEffect, useMemo, useRef } from "react";
import { Link } from "@tanstack/react-router";
import { T, useContent } from "@/components/zk/content";
import { ALL, money, pick, type Item } from "@/components/zk/item";
import { openPanel } from "@/components/zk/ui";
import { calm, clamp, onPhone } from "@/components/zk/motion";

/** Fanned pieces: cards open into an arc while the page scrolls. */
export function Arc({ items }: { items: Item[] }) {
  const box = useRef<HTMLElement>(null), ring = useRef<HTMLDivElement>(null), heads = useRef<HTMLHeadingElement>(null);
  const ids = useContent().text("arc.picks");
  const list = useMemo(() => pick(items, ids.split(",")), [items, ids]);
  useEffect(() => {
    const still = calm(), mq = document.querySelector<HTMLElement>(".mani .mq>div");
    let raf = 0, last = window.scrollY, speed = 0;
    const place = () => {
      const a = box.current, cards = ring.current ? ([...ring.current.children] as HTMLElement[]) : [], n = cards.length;
      if (!a || !n) return;
      const r = a.getBoundingClientRect(), w = window.innerWidth, small = onPhone();
      const p = still ? 0.6 : clamp(-r.top / (r.height - window.innerHeight || 1)), enter = still ? 1 : clamp((window.innerHeight - r.top) / (window.innerHeight * 0.95));
      const open = 1 - Math.pow(1 - enter, 3), R = small ? w * 1.28 : Math.min(w * 0.62, 980), wide = small ? 1.05 : 1.24, turn = (p - 0.5) * (small ? 0.62 : 0.3);
      let best = 0, near = 9;
      cards.forEach((c, i) => {
        const t = ((i - (n - 1) / 2) / Math.max(1, n - 1)) * wide - turn, x = Math.sin(t) * R * open, y = (R - Math.cos(t) * R) * open + (1 - open) * 160, s = (0.55 + 0.45 * open) * (1 - 0.1 * Math.abs(t));
        c.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) rotate(${(t * (small ? 24 : 22) * open).toFixed(2)}deg) scale(${s.toFixed(3)})`;
        c.style.zIndex = String(50 - Math.round(Math.abs(t) * 30));
        if (Math.abs(t) < near) { near = Math.abs(t); best = i; }
      });
      cards.forEach((c, i) => c.classList.toggle("mid", i === best));
      [...(heads.current?.children ?? [])].forEach((h, i) => h.classList.toggle("on", i === (p < 0.5 ? 0 : 1)));
    };
    const frame = () => {
      raf = 0;
      const r = box.current?.getBoundingClientRect();
      if (r && r.top < window.innerHeight && r.bottom > 0) place();
      // The big red line runs a little faster while you scroll.
      if (!still && mq) {
        speed = speed * 0.8 + Math.min(6, Math.abs(window.scrollY - last) / 14) * 0.2; last = window.scrollY;
        const run = mq.getAnimations()[0];
        if (run) run.playbackRate = 1 + speed;
        if (speed > 0.05) ask();
      }
    };
    const ask = () => { if (!raf) raf = requestAnimationFrame(frame); };
    place();
    window.addEventListener("scroll", ask, { passive: true });
    window.addEventListener("resize", place);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("scroll", ask); window.removeEventListener("resize", place); };
  }, [list]);
  if (!list.length) return null;
  return (
    <section className="arc" id="arc" ref={box} aria-label="Featured pieces"><div className="arc-s">
      <h2 className="an" ref={heads}><span className="on"><T k="arc.1a" /> <em><T k="arc.1b" /></em></span><span><T k="arc.2a" /> <em><T k="arc.2b" /></em></span></h2>
      <div className="arc-r" ref={ring}>{list.map((i) => <button type="button" key={i.id} onClick={() => openPanel({ kind: "product", id: i.id })} aria-label={`View ${i.name}`}><img src={i.img} alt="" decoding="async" /><span>{i.name}<em>{money(i.price)}</em></span></button>)}</div>
      <Link className="btn" to="/shop" search={ALL}><T k="arc.btn" /></Link>
    </div></section>
  );
}
