import { useRef, type CSSProperties } from "react";
import mark from "@/assets/zk/launch-mark.png";
import word from "@/assets/zk/launch-word.png";

export const FINISHES = [{ key: "steel", label: "Black steel" }, { key: "bone", label: "Bone" }, { key: "red", label: "Red" }] as const;
export type Finish = (typeof FINISHES)[number]["key"];
export const inr = (n: number) => n.toLocaleString("en-IN");

/** Every digit is a wheel. Wheels are counted from the right, so typing one more digit only adds a wheel. */
function Wheels({ value }: { value: number }) {
  const parts = [...inr(value)];
  return (
    <span className="gc-num" style={{ "--n": parts.length } as CSSProperties}>
      <span className="gc-rs">₹</span>
      {parts.map((c, i) => {
        const key = parts.length - i;
        return /\d/.test(c)
          ? <span key={key} className="gc-w"><span style={{ transform: `translateY(${-Number(c) * 10}%)` }}>{Array.from({ length: 10 }, (_, d) => <i key={d}>{d}</i>)}</span></span>
          : <span key={`c${key}`} className="gc-c">{c}</span>;
      })}
    </span>
  );
}

export type CardFace = { amount: number; finish: Finish; to?: string; from?: string; message?: string };

function Front({ amount, to }: CardFace) {
  return (
    <>
      <i className="gc-mark" style={{ "--m": `url(${mark})` } as CSSProperties} />
      <i className="gc-word" style={{ "--m": `url(${word})` } as CSSProperties} />
      <Wheels value={amount} />
      <span className="gc-foot">{to ? `For ${to}` : "Gift card"}</span>
    </>
  );
}

/**
 * The gift card: a sealed metal plate. It turns over while the words on the back are written,
 * and it is cut open along the angle of the ZANKYO mark to show the code inside.
 */
export function GiftCard({ face, back = false, code, open = false, onTap }: { face: CardFace; back?: boolean; code?: string | null | undefined; open?: boolean; onTap?: (() => void) | undefined }) {
  const el = useRef<HTMLDivElement>(null);
  const move = (e: React.PointerEvent) => {
    if (e.pointerType === "touch" || !el.current) return;
    const r = el.current.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    el.current.style.setProperty("--ry", `${(x - 0.5) * 16}deg`); el.current.style.setProperty("--rx", `${(0.5 - y) * 12}deg`);
    el.current.style.setProperty("--lx", `${x * 100}%`); el.current.style.setProperty("--ly", `${y * 100}%`);
  };
  const rest = () => { for (const v of ["--ry", "--rx", "--lx", "--ly"]) el.current?.style.removeProperty(v); };
  return (
    <div ref={el} className={`gc ${face.finish}${back && !open ? " back" : ""}${code ? " paid" : ""}${open ? " open" : ""}`} onPointerMove={move} onPointerLeave={rest}>
      <div className="gc-turn">
        <div className="gc-side gc-in" aria-hidden={!open}>
          <span>Your code</span><b data-code>{code}</b><i style={{ "--m": `url(${mark})` } as CSSProperties} />
        </div>
        <div className="gc-side gc-half a" role="img" aria-label={`ZANKYO gift card, ₹${inr(face.amount)}`}><Front {...face} /></div>
        <div className="gc-side gc-half b" aria-hidden="true"><Front {...face} /></div>
        <i className="gc-cut" aria-hidden="true" />
        <div className="gc-side gc-back" aria-hidden={!back}>
          <span className="gc-to">{face.to ? `For ${face.to}` : "For someone"}</span>
          <p>{face.message || "Your words go here."}</p>
          <span className="gc-from">{face.from ? `From ${face.from}` : ""}</span>
        </div>
      </div>
      {onTap && !open && <button type="button" className="gc-tap" onClick={onTap} aria-label="Cut the card open" />}
    </div>
  );
}
