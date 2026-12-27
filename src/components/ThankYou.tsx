import { type CSSProperties, type ReactNode } from "react";
import mark from "@/assets/zk/launch-mark.png";
import "@/styles/thanks.css";

const Line = ({ children, at }: { children: ReactNode; at: number }) => <span className="ty-l"><span style={{ "--at": `${at}s` } as CSSProperties}>{children}</span></span>;

/** After a payment: a black plate with the ZANKYO mark is cut open, and the thanks stand behind it. */
export function ThankYou({ name, meal, children }: { name: string; meal: boolean; children?: ReactNode }) {
  const plate = <i style={{ "--m": `url(${mark})` } as CSSProperties} />;
  return (
    <section className="ty">
      <div className="ty-in">
        <h1 className="an"><Line at={1.15}>You chose us{name ? "," : "."}</Line>{name && <Line at={1.27}><em>{name}.</em></Line>}</h1>
        <p className="ty-big"><Line at={1.5}>Thank you for your purchase and your trust.</Line><Line at={1.62}>We'll look after both.</Line></p>
        {meal && <div className="ty-meal">
          <svg viewBox="0 0 120 108" aria-hidden="true"><path className="st" d="M44 40q-7-9 0-18t0-18M60 40q-7-9 0-18t0-18M76 40q-7-9 0-18t0-18" /><g className="co"><circle cx="60" cy="34" r="14" /><text x="60" y="39.5">10</text></g><path className="bo" d="M12 54h96c0 26-17 42-34 46H46C29 96 12 80 12 54Z" /></svg>
          <div><b>Someone will eat because of you.</b><span>Your ₹10 pays for a meal for a hungry or homeless person. We show what it did on ZANKYO Social and Instagram.</span></div>
        </div>}
        <div className="ty-more">{children}</div>
      </div>
      <div className="ty-lid" aria-hidden="true"><div className="ty-half a">{plate}</div><div className="ty-half b">{plate}</div><i className="ty-cut" /></div>
    </section>
  );
}
