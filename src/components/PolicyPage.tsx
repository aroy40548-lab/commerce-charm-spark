import { useEffect, useRef, useState } from "react";
import { Prose, T, useContent } from "@/components/zk/content";

/** Return policy, Terms and Privacy Policy. The words live in Admin → Edit Store ("## " starts a new part). */
export function PolicyPage({ id }: { id: "returns" | "terms" | "privacy" }) {
  const { text } = useContent();
  const facts = text(`${id}.facts`).split("\n").map((l) => l.split(/:\s*(.*)/s)).filter((f) => f[0]?.trim());
  const parts = text(`${id}.body`).split(/^## /m).filter((p) => p.trim()).map((p) => { const i = p.indexOf("\n"); return i < 0 ? { title: p, body: "" } : { title: p.slice(0, i), body: p.slice(i + 1) }; });
  const [at, setAt] = useState(0);
  const box = useRef<HTMLDivElement>(null), nav = useRef<HTMLElement>(null);
  // Marks the part you are reading, and on a phone slides its name into view.
  useEffect(() => {
    const io = new IntersectionObserver((es) => { const e = es.filter((x) => x.isIntersecting).at(-1); if (e) setAt(Number((e.target as HTMLElement).dataset["n"])); }, { rootMargin: "-25% 0px -65% 0px" });
    box.current?.querySelectorAll("section").forEach((s) => io.observe(s));
    return () => io.disconnect();
  }, [parts.length]);
  useEffect(() => {
    const n = nav.current, a = n?.children[at] as HTMLElement | undefined;
    if (!n || !a) return;
    if (n.scrollWidth > n.clientWidth) n.scrollTo({ left: a.offsetLeft - 20, behavior: "smooth" });
    else if (n.scrollHeight > n.clientHeight) n.scrollTo({ top: a.offsetTop - n.clientHeight / 2, behavior: "smooth" });
  }, [at]);
  const jump = (e: React.MouseEvent, i: number) => {
    e.preventDefault();
    box.current?.children[i]?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  };
  return (
    <article className="page on wrap lg" id={`p-${id}`}>
      <header className="lg-h">
        <i aria-hidden="true" /><i aria-hidden="true" />
        <span className="mono"><T k={`${id}.eyebrow`} /></span>
        <h1 className="an"><T k={`${id}.title`} /></h1>
        <p><T k={`${id}.summary`} /></p>
        {id === "returns" && <a className="btn" href={`mailto:help@zankyo.in?subject=${encodeURIComponent("Return or exchange request")}&body=${encodeURIComponent("Order number: \nReason: \n\nPhotos (for a damaged or wrong item): ")}`}>Email a return request</a>}
      </header>
      <dl className="lg-f" data-edit={`${id}.facts`}>{facts.map(([label, value], i) => <div key={i}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
      <div className="lg-g">
        <nav className="lg-n" aria-label="On this page" ref={nav}>{parts.map((p, i) => <a key={i} href={`#part-${i + 1}`} aria-current={i === at ? "true" : undefined} onClick={(e) => jump(e, i)}>{p.title}</a>)}</nav>
        <div className="lg-b" ref={box}>{parts.map((p, i) => <section key={i} id={`part-${i + 1}`} data-n={i}><h2>{p.title}</h2><Prose text={p.body} edit={`${id}.body`} /></section>)}</div>
      </div>
    </article>
  );
}
