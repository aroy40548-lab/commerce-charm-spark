import { createFileRoute, Link } from "@tanstack/react-router";
import { T, useContent } from "@/components/zk/content";
import { ALL } from "@/components/zk/item";
import { Film } from "@/components/zk/Film";

export const Route = createFileRoute("/unboxing")({
  head: () => ({
    meta: [
      { title: "UNBOXING // 001 — The ZANKYO Archive Box | ZANKYO" },
      {
        name: "description",
        content:
          "Inside every ZANKYO ARCHIVE 001 box: the matte black outer armor, frosted graphite garment pouch, 400 GSM collector's document and the 3-slash stealth metal keychain. Watch the unboxing.",
      },
      { property: "og:title", content: "UNBOXING // 001 — The ZANKYO Archive Box" },
      {
        property: "og:description",
        content:
          "Matte black archive box, frosted garment pouch, collector's document and a stealth metal keychain with a holder's privilege code.",
      },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://zankyo.in/unboxing" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "https://zankyo.in/unboxing" }],
  }),
  component: UnboxingPage,
});

const ITEMS = [1, 2, 3, 4, 5, 6].map((n) => ({ n, at: ["50% 50%", "50% 30%", "50% 20%"][n - 1] ?? "50% 50%" }));

function UnboxingPage() {
  const { photo, url, text, on } = useContent();
  const facts = text("ub.line").split("//").map((x) => x.trim()).filter(Boolean);
  const stages = text("ub.cap").split("→").map((x) => x.trim()).filter(Boolean);
  const items = ITEMS.filter(({ n }) => text(`ub.name${n}`));
  return (
    <div className="page on wrap ub" id="p-unboxing">
      <section className="ubh">
        <i className="ub-sl" aria-hidden="true" /><i className="ub-sl b" aria-hidden="true" />
        <div>
          <span className="mono ub-tag"><T k="ub.tag" /></span>
          <h1 className="an"><span><T k="ub.title" /></span> <i><T k="ub.red" /></i></h1>
          <p className="ubs"><T k="ub.sub" /></p>
          <p className="ub-facts" data-edit="ub.line">{facts.map((f) => <span key={f}>{f}</span>)}</p>
        </div>
        {on("on.ubfilm") && <Film src={url("ub.video")} poster={url("ub.poster")} edit="ub.video" />}
      </section>
      {on("on.ubseq") && <section>
        <h2 className="an ubt"><T k="ub.seq" /> <i><T k="ub.seqred" /></i></h2>
        <figure className="ubq" role="img" aria-label={`The ZANKYO unboxing: ${stages.join(", ")}`}>
          <div className="ub-st">{[0, 1, 2, 3].map((i) => <div key={i} style={{ "--i": i } as React.CSSProperties}><span><img {...photo("ub.seqimg")} alt="" loading="lazy" decoding="async" /></span><b>{i + 1}</b><small data-edit="ub.cap">{(stages[i] ?? "").replace(/^stage\s*\d+\s*/i, "")}</small></div>)}</div>
        </figure>
      </section>}
      {on("on.ubitems") && <section>
        <h2 className="an ubt"><T k="ub.items" /> <i><T k="ub.itemsred" /></i></h2>
        <div className="ubg">{items.map(({ n, at }) => <article className="ubc" key={n}><div className="ub-ph"><img {...photo(`ub.img${n}`)} alt={text(`ub.name${n}`)} loading="lazy" decoding="async" style={{ objectPosition: at }} /></div><div className="ub-tx"><h3 className="an"><T k={`ub.name${n}`} /></h3>{text(`ub.sub${n}`) && <small><T k={`ub.sub${n}`} /></small>}<p><T k={`ub.text${n}`} /></p></div></article>)}</div>
      </section>}
      {on("on.ubend") && <section className="ubx"><i aria-hidden="true" /><i aria-hidden="true" /><i aria-hidden="true" /><div><span className="mono ub-tag"><T k="ub.endtag" /></span><h2 className="an"><T k="ub.endtitle" /></h2><p><T k="ub.endtext" /></p><Link className="btn r" to="/shop" search={ALL}><T k="ub.btn" /></Link></div></section>}
    </div>
  );
}
