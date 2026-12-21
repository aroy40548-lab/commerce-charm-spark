import { useEffect, useMemo, useRef } from "react";
import { Link } from "@tanstack/react-router";
import { T, useContent } from "@/components/zk/content";
import { ALL, money, pick, type Item } from "@/components/zk/item";
import { openPanel } from "@/components/zk/ui";
import { calm, clamp, onPhone } from "@/components/zk/motion";

/**
 * Fanned pieces: cards open into an arc while the page scrolls, and can be swiped or dragged sideways.
 * Cards far from the middle fade out, so any number of pieces fits (Admin → Edit Store → Pieces in the fan).
 */
export function Arc({ items }: { items: Item[] }) {
  const box = useRef<HTMLElement>(null), ring = useRef<HTMLDivElement>(null), heads = useRef<HTMLHeadingElement>(null);
  const ids = useContent().text("arc.picks");
  const list = useMemo(() => pick(items, ids.split(",")), [items, ids]);
  useEffect(() => {
    const still = calm(), mq = document.querySelector<HTMLElement>(".mani .mq>div"), area = box.current?.querySelector<HTMLElement>(".arc-s");
    let raf = 0, last = window.scrollY, speed = 0;
    // Sideways swipe, in radians of the arc; it keeps gliding a little after the finger lets go.
    let spin = 0, vel = 0, glide = 0;
    const step = () => (onPhone() ? 0.175 : 0.2);
    const range = () => { const n = ring.current?.children.length ?? 0; return (Math.max(0, n - 1) / 2) * step() + 0.06; };
    const place = () => {
      const a = box.current, cards = ring.current ? ([...ring.current.children] as HTMLElement[]) : [], n = cards.length;
      if (!a || !n) return;
      const r = a.getBoundingClientRect(), w = window.innerWidth, small = onPhone();
      const p = still ? 0.6 : clamp(-r.top / (r.height - window.innerHeight || 1)), enter = still ? 1 : clamp((window.innerHeight - r.top) / (window.innerHeight * 0.95));
      const open = 1 - Math.pow(1 - enter, 3), R = small ? w * 1.28 : Math.min(w * 0.62, 980), turn = (p - 0.5) * (small ? 0.62 : 0.3) * Math.min(1, 7 / n) + spin;
      // Beyond this angle a card fades out, so only the pieces near the middle show.
      const edge = small ? 0.62 : 0.8, fade = 0.18;
      let best = 0, near = 9;
      cards.forEach((c, i) => {
        const t = (i - (n - 1) / 2) * step() - turn, x = Math.sin(t) * R * open, y = (R - Math.cos(t) * R) * open + (1 - open) * 160, s = (0.55 + 0.45 * open) * (1 - 0.1 * Math.abs(t));
        const seen = clamp(1 - (Math.abs(t) - edge) / fade);
        c.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) rotate(${(t * (small ? 24 : 22) * open).toFixed(2)}deg) scale(${s.toFixed(3)})`;
        c.style.zIndex = String(50 - Math.round(Math.abs(t) * 30));
        c.style.opacity = seen.toFixed(3);
        c.style.visibility = seen <= 0 ? "hidden" : "";
        c.tabIndex = seen < 0.5 ? -1 : 0;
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
    const setSpin = (v: number) => { const m = range(); spin = Math.max(-m, Math.min(m, v)); ask(); };

    // Drag / swipe. Vertical moves still scroll the page; a real drag never opens the card under the finger.
    let down: { x: number; y: number; s: number; t: number; id: number } | null = null, moved = false, side = false;
    const px = () => (onPhone() ? window.innerWidth * 1.28 : Math.min(window.innerWidth * 0.62, 980)) * 0.9;
    const onDown = (e: PointerEvent) => {
      if (e.button !== 0 || (e.target as HTMLElement).closest("a.btn")) return;
      cancelAnimationFrame(glide); vel = 0;
      down = { x: e.clientX, y: e.clientY, s: spin, t: e.timeStamp, id: e.pointerId }; moved = false; side = false;
    };
    const onMove = (e: PointerEvent) => {
      if (!down || e.pointerId !== down.id) return;
      const dx = e.clientX - down.x, dy = e.clientY - down.y;
      if (!side) {
        if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) { down = null; return; }
        if (Math.abs(dx) < 8) return;
        side = true; moved = true; area?.classList.add("drag");
        try { area?.setPointerCapture(e.pointerId); } catch { /* already released */ }
      }
      const before = spin;
      setSpin(down.s - dx / px());
      const dt = Math.max(1, e.timeStamp - down.t);
      vel = vel * 0.6 + ((spin - before) / dt) * 0.4; down.t = e.timeStamp;
    };
    const onUp = () => {
      if (!down) return;
      down = null; area?.classList.remove("drag");
      if (!side || still) return;
      let v = vel * 16;
      const go = () => { v *= 0.92; setSpin(spin + v); if (Math.abs(v) > 0.0004) glide = requestAnimationFrame(go); };
      glide = requestAnimationFrame(go);
    };
    // A drag ends with a click on the card under the finger; that click is not a tap.
    const onClick = (e: MouseEvent) => { if (moved) { e.preventDefault(); e.stopPropagation(); moved = false; } };
    // Sideways wheel or trackpad swipe.
    const onWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
      e.preventDefault(); cancelAnimationFrame(glide); setSpin(spin + e.deltaX / px());
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
      e.preventDefault(); setSpin(spin + (e.key === "ArrowRight" ? step() : -step()));
    };

    place();
    window.addEventListener("scroll", ask, { passive: true });
    window.addEventListener("resize", place);
    area?.addEventListener("pointerdown", onDown);
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    area?.addEventListener("click", onClick, true);
    area?.addEventListener("wheel", onWheel, { passive: false });
    ring.current?.addEventListener("keydown", onKey);
    const ringEl = ring.current;
    return () => {
      cancelAnimationFrame(raf); cancelAnimationFrame(glide);
      window.removeEventListener("scroll", ask); window.removeEventListener("resize", place);
      area?.removeEventListener("pointerdown", onDown); window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp); window.removeEventListener("pointercancel", onUp);
      area?.removeEventListener("click", onClick, true); area?.removeEventListener("wheel", onWheel);
      ringEl?.removeEventListener("keydown", onKey);
    };
  }, [list]);
  if (!list.length) return null;
  return (
    <section className="arc" id="arc" ref={box} aria-label="Featured pieces"><div className="arc-s">
      <h2 className="an" ref={heads}><span className="on"><T k="arc.1a" /> <em><T k="arc.1b" /></em></span><span><T k="arc.2a" /> <em><T k="arc.2b" /></em></span></h2>
      <div className="arc-r" ref={ring} aria-roledescription="carousel" aria-label="Swipe to see more pieces">{list.map((i) => <button type="button" key={i.id} onClick={() => openPanel({ kind: "product", id: i.id })} aria-label={`View ${i.name}`}><img src={i.img} alt="" decoding="async" draggable={false} /><span>{i.name}<em>{money(i.price)}</em></span></button>)}</div>
      <p className="arc-hint mono" aria-hidden="true">← Swipe →</p>
      <Link className="btn" to="/shop" search={ALL}><T k="arc.btn" /></Link>
    </div></section>
  );
}
