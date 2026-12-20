import { useEffect, useMemo, useRef, useState } from "react";
import { SectionHead } from "@/components/zk/SectionHead";
import { useShipping } from "@/components/zk/ProductPanel";
import { looksFrom } from "@/components/zk/looks";
import { T, useContent } from "@/components/zk/content";
import { money, pad, shippingLine, type Item } from "@/components/zk/item";
import { openPanel } from "@/components/zk/ui";

/** Try the look: swipe the photos, the list beside them follows. */
export function LookStrip({ items }: { items: Item[] }) {
  const { text, url } = useContent();
  // eslint-disable-next-line react-hooks/exhaustive-deps -- url only changes together with text
  const looks = useMemo(() => looksFrom(items, text, url), [items, text]);
  const [cur, setCur] = useState(0);
  const strip = useRef<HTMLDivElement>(null), bar = useRef<HTMLElement>(null), timer = useRef(0), at = useRef(0);
  const ship = shippingLine(useShipping());
  const progress = () => {
    const s = strip.current;
    if (!s || !bar.current) return;
    const m = s.scrollWidth - s.clientWidth;
    bar.current.style.transform = `scaleX(${m > 2 ? Math.max(0.12, s.scrollLeft / m) : 1})`;
  };
  useEffect(() => { progress(); window.addEventListener("resize", progress); return () => window.removeEventListener("resize", progress); }, [looks]);
  const nearest = () => {
    const s = strip.current;
    if (!s) return;
    const r = s.getBoundingClientRect(), mid = r.left + r.width / 2;
    const d = [...s.children].map((c) => { const q = c.getBoundingClientRect(); return Math.abs(q.left + q.width / 2 - mid); });
    setCur(Math.max(0, d.indexOf(Math.min(...d))));
  };
  const go = (d: number) => { const s = strip.current; s?.scrollBy({ left: d * Math.min(320, s.clientWidth * 0.8), behavior: "smooth" }); };
  const look = looks[cur] ?? looks[0];
  if (!look) return null;
  return (
    <section className="s wrap" id="lookS">
      <SectionHead k="looks"><div className="lk-arr"><button type="button" onClick={() => go(-1)} aria-label="Previous looks">←</button><button type="button" onClick={() => go(1)} aria-label="Next looks">→</button></div></SectionHead>
      <p className="note" style={{ margin: "-10px 0 16px" }}><span>{looks.length} looks</span> · <T k="looks.note" />{ship && ` ${ship}.`}</p>
      <div className="tl" id="tl">
        <div className="tl-st" id="tls"><div className="lk-strip" id="lks" ref={strip} onScroll={(e) => {
          progress();
          const x = e.currentTarget.scrollLeft;
          if (Math.abs(x - at.current) < 24) return; // small snaps while loading are not a swipe
          at.current = x;
          window.clearTimeout(timer.current);
          timer.current = window.setTimeout(nearest, 60);
        }}>
          {looks.map((l, i) => (
            <button type="button" key={l.name} className={`lk-c${i === cur ? " on" : ""}`} onClick={() => openPanel({ kind: "look", index: i })} onPointerOver={(e) => { if (e.pointerType === "mouse") setCur(i); }} aria-label={`Open look ${i + 1}: ${l.name}`}>
              <img decoding="async" src={l.img} alt="" /><span className="lk-g" /><span className="lk-t"><small className="mono">Look {pad(i + 1)}</small><b className="an">{l.name}</b></span>
            </button>
          ))}
        </div></div>
        <aside className="tl-p" id="tlp" aria-live="polite">
          <h3 className="mono">In this look</h3>
          {look.pieces.map(({ item }) => <button type="button" className="tl-i" key={item.id} onClick={() => openPanel({ kind: "product", id: item.id })}><img src={item.img} alt="" /><span><b>{item.name}</b><em className="mono">{money(item.price)}</em></span></button>)}
          <button type="button" className="btn r" onClick={() => openPanel({ kind: "look", index: looks.indexOf(look) })}>Shop full look · {money(look.total)} →</button>
        </aside>
        <div className="tl-bar"><span className="mono" id="tln">{pad(cur + 1)} / {pad(looks.length)}</span><div className="tl-pr"><i id="tlb" ref={bar as React.RefObject<HTMLElement>} /></div><span className="mono">Gallery opening</span></div>
      </div>
    </section>
  );
}
