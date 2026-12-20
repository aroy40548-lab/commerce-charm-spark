import { createFileRoute, Link } from "@tanstack/react-router";
import { Prose, T, useContent } from "@/components/zk/content";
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
  const { text } = useContent();
  return (
    <div className="page on wrap" id="p-about">
      <div className="pt"><span className="mono"><T k="about.eyebrow" /></span><h1 className="an"><T k="about.title" /></h1></div>
      <div className="abt">
        <Prose text={text("about.intro")} edit="about.intro" />
        {[1, 2, 3, 4, 5].map((n) => text(`about.h${n}`) && <div key={n}><h2 className="an"><span>0{n}</span><T k={`about.h${n}`} /></h2><Prose text={text(`about.p${n}`)} edit={`about.p${n}`} /></div>)}
        <p style={{ marginTop: 20 }}><Link className="btn" to="/shop" search={ALL}><T k="about.btn" /></Link></p>
      </div>
    </div>
  );
}
