import { useId } from "react";
import { piecesLabel, tierPerks } from "@/components/club/perks";
import { durationLabel, type PublicTier } from "@/lib/membership";
import { money } from "@/components/zk/item";

/** Cut faces of the Obsidian card: points in a 1000 x 600 box, brightness. */
const FACES: ReadonlyArray<readonly [string, number]> = [["0,0 230,0 120,190", 9], ["230,0 520,0 340,150", 4], ["120,190 230,0 340,150", 14], ["520,0 760,0 640,210", 11], ["340,150 520,0 640,210", 6], ["760,0 1000,0 1000,170", 5], ["640,210 760,0 1000,170", 15], ["0,0 120,190 0,330", 5], ["120,190 340,150 280,400", 7], ["340,150 640,210 520,430", 12], ["280,400 340,150 520,430", 4], ["640,210 1000,170 860,420", 8], ["520,430 640,210 860,420", 16], ["0,330 120,190 280,400", 12], ["0,330 280,400 150,600", 6], ["0,330 150,600 0,600", 10], ["280,400 520,430 430,600", 13], ["150,600 280,400 430,600", 4], ["520,430 860,420 700,600", 6], ["430,600 520,430 700,600", 10], ["1000,170 1000,470 860,420", 12], ["860,420 1000,470 1000,600", 5], ["700,600 860,420 1000,600", 13]];
const Faces = ({ lit }: { lit?: boolean }) => (
  <svg className={lit ? "fc lit" : "fc"} viewBox="0 0 1000 600" preserveAspectRatio="none" aria-hidden="true">
    {FACES.map(([p, b]) => <polygon key={p} points={p} fill={`rgba(255,255,255,${((b * (lit ? 2.1 : 0.42)) / 100).toFixed(3)})`} stroke={`rgba(255,255,255,${lit ? 0.34 : 0.05})`} strokeWidth="1" vectorEffect="non-scaling-stroke" />)}
  </svg>
);

/** The light on the card follows the mouse. Touch screens keep the slow drift from the CSS. */
const move = (e: React.PointerEvent<HTMLElement>) => {
  if (e.pointerType === "touch") return;
  const c = e.currentTarget, r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
  const k = c.classList.contains("vip") ? 4 : 6;
  c.classList.add("pt");
  for (const [n, v] of [["--lx", `${x * 100}%`], ["--ly", `${y * 100}%`], ["--shine", `${x * 80}%`], ["--ry", `${(x - 0.5) * k}deg`], ["--rx", `${(0.5 - y) * k}deg`]] as const) c.style.setProperty(n, v);
};
const leave = (e: React.PointerEvent<HTMLElement>) => { e.currentTarget.classList.remove("pt"); e.currentTarget.removeAttribute("style"); };

/** Club passes side by side, Obsidian first. Prices, discounts and perks come from Admin → Membership. */
export function ClubCards({ tiers, opts, picked, busy, onPick }: {
  tiers: ReadonlyArray<PublicTier>; opts: { freeShipping: boolean; earlyAccess: boolean }; picked?: string | null; busy?: boolean; onPick: (t: PublicTier) => void;
}) {
  const id = useId();
  const list = [...tiers].sort((a, b) => Number(b.badge === "obsidian") - Number(a.badge === "obsidian") || a.price - b.price);
  return (
    <div className={`cps${list.length === 3 && list[0]?.badge === "obsidian" ? " n3" : ""}`}>
      {list.map((t) => {
        const vip = t.badge === "obsidian", perks = tierPerks(t, opts).slice(t.discountPerItem > 0 ? 1 : 0);
        return (
          <article key={t.id} className={`cp ${vip ? "vip" : t.badge}`} onPointerMove={move} onPointerLeave={leave}>
            {vip && <><Faces /><Faces lit /><i className="mk" /></>}
            {vip && <svg className="cr" viewBox="0 0 24 24" aria-hidden="true" fill={`url(#${id})`}><defs><linearGradient id={id} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#fff" /><stop offset=".5" stopColor="#8f9299" /><stop offset="1" stopColor="#fff" /></linearGradient></defs><path d="M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5z" /><path d="M5 20.2h14V22H5z" /></svg>}
            <h3>{t.name}</h3>
            <div className="z">{money(t.price)}<small>for {durationLabel(t.durationDays)}</small></div>
            {t.discountPerItem > 0 && <span className="sv">{money(t.discountPerItem)} off {piecesLabel(t)}</span>}
            <ul>{perks.map((p) => <li key={p}>{p}</li>)}</ul>
            <button type="button" className="go" disabled={busy} onClick={() => onPick(t)}>{picked !== t.id ? `Get ${t.name}` : busy ? "Opening payment…" : `Pay ${money(t.price)}`}</button>
          </article>
        );
      })}
    </div>
  );
}
