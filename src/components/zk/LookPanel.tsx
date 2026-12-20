import { useEffect, useRef, useState } from "react";
import { Price } from "@/components/ProductCard";
import { useShipping } from "@/components/zk/ProductPanel";
import { money, pad, shippingLine, type Item } from "@/components/zk/item";
import type { Look } from "@/components/zk/looks";
import { addToBag, openPanel, zkToast } from "@/components/zk/ui";

/** Shop the look: numbered dots on the photo, one size per piece, whole look into the bag. */
export function LookPanel({ looks, index }: { looks: Look[]; index: number }) {
  const [cur, setCur] = useState(index);
  const [act, setAct] = useState("");
  const [sizes, setSizes] = useState<Record<string, string>>({});
  const rows = useRef<Record<string, HTMLLIElement | null>>({});
  const start = useRef<number | null>(null);
  const ship = useShipping();
  const go = (d: number) => { setCur((c) => (c + d + looks.length) % looks.length); setAct(""); };
  useEffect(() => {
    const on = (e: KeyboardEvent) => { if (e.key === "ArrowRight") go(1); else if (e.key === "ArrowLeft") go(-1); };
    document.addEventListener("keydown", on);
    return () => document.removeEventListener("keydown", on);
  });
  const look = looks[cur];
  if (!look) return null;
  const sizeOf = (i: Item) => {
    const chosen = i.sizes.find((v) => v.id === sizes[`${cur}|${i.id}`]);
    const middle = i.sizes[Math.floor((i.sizes.length - 1) / 2)];
    return chosen ?? (middle?.availableForSale ? middle : i.sizes.find((v) => v.availableForSale) ?? middle);
  };
  const hot = (id: string) => {
    const next = act === id ? "" : id;
    setAct(next);
    if (next) rows.current[id]?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  };
  const addAll = async () => {
    let ok = 0;
    for (const { item } of look.pieces) { const v = sizeOf(item); if (v?.availableForSale && (await addToBag(item, v))) ok++; }
    if (!ok) { zkToast("Sold out"); return; }
    openPanel({ kind: "bag" });
    zkToast(`Look added · ${ok}${ok === 1 ? " piece" : " pieces"}`);
  };
  return (
    <div className="lkv" id="lkv">
      <div className="lkv-m">
        <div className="lkv-f" id="lkf"
          onTouchStart={(e) => { start.current = e.touches[0]?.clientX ?? null; }}
          onTouchEnd={(e) => { const s = start.current, x = e.changedTouches[0]?.clientX; start.current = null; if (s !== null && x !== undefined && Math.abs(x - s) > 50) go(x < s ? 1 : -1); }}>
          <img src={look.img} alt={look.name} />
          {look.pieces.map((p, k) => <button type="button" key={p.item.id} className={`lkv-h${act === p.item.id ? " lk-on" : ""}`} onClick={() => hot(p.item.id)} style={{ left: `${p.x}%`, top: `${p.y}%` }} aria-label={p.item.name}>{k + 1}</button>)}
        </div>
        <div className="lkv-n"><button type="button" onClick={() => go(-1)} aria-label="Previous look">←</button><span className="mono">Look {pad(cur + 1)} / {pad(looks.length)}</span><button type="button" onClick={() => go(1)} aria-label="Next look">→</button></div>
      </div>
      <div className="lkv-s">
        <small className="mono" style={{ color: "var(--z-red)" }}>Shop the look // {pad(cur + 1)}</small>
        <h2 className="an">{look.name}</h2>
        <p className="mono lkv-k">In this look</p>
        <ul className="lkv-l">
          {look.pieces.map(({ item }, k) => {
            const chosen = sizeOf(item);
            return (
              <li key={item.id} ref={(el) => { rows.current[item.id] = el; }} className={`${act === item.id ? "lk-on" : ""}${item.stock < 1 ? " gone" : ""}`}>
                <button type="button" className="lkv-th" onClick={() => hot(item.id)} aria-label="Show on photo"><span className="lkv-b">{k + 1}</span><img src={item.img} alt="" /></button>
                <div className="lkv-i"><b>{item.name}</b><Price item={item} />
                  <div className="qs" role="group" aria-label="Size">{item.sizes.map((v) => <button type="button" key={v.id} className={`${v.id === chosen?.id ? "lk-sel" : ""}${v.availableForSale ? "" : " sold"}`} disabled={!v.availableForSale} aria-pressed={v.id === chosen?.id} onClick={() => setSizes({ ...sizes, [`${cur}|${item.id}`]: v.id })}>{v.title}</button>)}</div>
                  <button type="button" className="lkv-dt mono" onClick={() => openPanel({ kind: "product", id: item.id })}>View details →</button>
                </div>
              </li>
            );
          })}
        </ul>
        <div className="lkv-bd"><div><small className="mono">Complete the look</small><b className="an">Bundle of {look.pieces.length} pieces</b><span className="mono">{shippingLine(ship)}</span></div><em className="an">{money(look.total)}</em></div>
        <button type="button" className="btn r lkv-add" onClick={() => void addAll()}>Add full look to bag →</button>
      </div>
    </div>
  );
}
