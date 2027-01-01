import type { ReactNode } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Prose, T, useContent, useStoreClosed } from "@/components/zk/content";
import { ALL } from "@/components/zk/item";

export const Route = createFileRoute("/about")({
  head: () => ({
    meta: [
      { title: "About — ZANKYO" },
      { name: "description", content: "Meet ZANKYO, a contemporary Indian streetwear brand built around creativity, self-expression, and Gen Z culture." },
      { property: "og:title", content: "About — ZANKYO" },
      { property: "og:description", content: "Contemporary streetwear built around creativity, self-expression, and a new generation." },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://zankyo.in/about" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "https://zankyo.in/about" }],
  }),
  component: About,
});

function About() {
  const { text, photo } = useContent(), closed = useStoreClosed();
  const part = (n: number, cls = "", extra?: ReactNode) => text(`about.h${n}`) ? (
    <section className={`ab-s ${cls}`}><div className="wrap"><h2 className="an"><T k={`about.h${n}`} /></h2><div className="ab-t"><Prose text={text(`about.p${n}`)} edit={`about.p${n}`} />{extra}</div></div></section>
  ) : null;
  return (
    <div className="page on ab" id="p-about">
      <header className="ab-h wrap">
        <div><span className="mono"><T k="about.eyebrow" /></span><h1 className="an"><T k="about.title" /></h1><div className="ab-i"><Prose text={text("about.intro")} edit="about.intro" /></div></div>
        <div className="ab-ph" aria-hidden="true"><span><img {...photo("look.img1")} alt="" fetchPriority="high" /></span><span><img {...photo("look.img4")} alt="" decoding="async" /></span></div>
      </header>
      {part(1)}
      {part(2, "red")}
      {part(3)}
      {part(4, "offer")}
      {part(5)}
      {part(6, "place")}
      {part(7, "dark", closed ? undefined : <p><Link className="btn r" to="/shop" search={ALL}><T k="about.btn" /></Link></p>)}
      {part(8)}
    </div>
  );
}
