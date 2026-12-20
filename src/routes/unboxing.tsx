import { useRef, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { T, useContent } from "@/components/zk/content";
import { ALL } from "@/components/zk/item";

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
  const video = useRef<HTMLVideoElement>(null);
  const { photo, url, text, on } = useContent();
  const [playing, setPlaying] = useState(false);
  const toggle = () => { const v = video.current; if (!v) return; if (v.paused || v.ended) v.play().catch(() => undefined); else v.pause(); };
  return (
    <div className="page on wrap" id="p-unboxing">
      <section className="ubh">
        <span className="mono"><T k="ub.tag" /></span><h1 className="an"><T k="ub.title" /> <i><T k="ub.red" /></i></h1>
        <p className="ubs mono"><T k="ub.sub" /></p>
        <p className="ubl mono"><span /><T k="ub.line" /></p>
        {on("on.ubfilm") && <div className={`ubv${playing ? " pl" : ""}`}>
          <video id="ubvid" ref={video} playsInline preload="metadata" poster={url("ub.poster")} src={url("ub.video")} data-edit="ub.video" onClick={toggle} onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={() => setPlaying(false)} />
          <button type="button" className="ubp" onClick={toggle} aria-label={playing ? "Pause video" : "Play video"}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.2v13.6L19 12z" /></svg></button>
        </div>}
      </section>
      {on("on.ubseq") && <>
      <h2 className="an ubt"><T k="ub.seq" /> <i><T k="ub.seqred" /></i></h2>
      <figure className="ubq"><img {...photo("ub.seqimg")} alt="Four stages of the ZANKYO unboxing: the arrival, first reveal, the packaging pouch, the full archive" loading="lazy" /><figcaption className="mono"><T k="ub.cap" /></figcaption></figure>
      </>}
      {on("on.ubitems") && <>
      <h2 className="an ubt"><T k="ub.items" /> <i><T k="ub.itemsred" /></i></h2>
      <div className="ubg">{ITEMS.filter(({ n }) => text(`ub.name${n}`)).map(({ n, at }, i) => <article className="ubc" key={n}><img {...photo(`ub.img${n}`)} alt={text(`ub.name${n}`)} loading="lazy" style={{ objectPosition: at }} /><div><span className="mono">0{i + 1} //</span><h3 className="an"><T k={`ub.name${n}`} /></h3>{text(`ub.sub${n}`) && <small className="mono"><T k={`ub.sub${n}`} /></small>}<p><T k={`ub.text${n}`} /></p></div></article>)}</div>
      </>}
      {on("on.ubend") && <section className="ubx"><span className="mono"><T k="ub.endtag" /></span><h2 className="an"><T k="ub.endtitle" /></h2><p><T k="ub.endtext" /></p><Link className="btn" to="/shop" search={ALL}><T k="ub.btn" /></Link></section>}
    </div>
  );
}
