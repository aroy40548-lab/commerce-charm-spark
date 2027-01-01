import { useEffect, useRef, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ProductGrid } from "@/components/ProductCard";
import { useAnnouncement } from "@/hooks/useAnnouncement";
import { useFeatures } from "@/hooks/useFeatures";
import { useQuery } from "@tanstack/react-query";
import { getAffiliateProgram } from "@/lib/affiliate.functions";
import { usePartnerRate } from "@/hooks/usePartnerRate";
import { announcementStatus } from "@/lib/announcement";
import { Arc } from "@/components/zk/Arc";
import { CourtyardFilm, HomeClub, ZankyoFilm } from "@/components/zk/Films";
import { LookStrip } from "@/components/zk/LookStrip";
import { SectionHead } from "@/components/zk/SectionHead";
import { useShipping } from "@/components/zk/ProductPanel";
import { LOOK_COUNT } from "@/components/zk/looks";
import { T, useContent } from "@/components/zk/content";
import { ALL, money, pick, shippingLine, tagOf, useCats, useItems, type Item } from "@/components/zk/item";
import { openPanel, zkToast } from "@/components/zk/ui";
import { calm, clamp } from "@/components/zk/motion";
import { PREBOOK_HEAD } from "@/lib/prebookHead";
import { valueOf, type StoreContent } from "@/lib/storeContent";

export const Route = createFileRoute("/")({
  // While the store is closed, search engines and shared links get the pre-book page, which is what visitors see here.
  head: ({ matches }) => {
    const c = (matches[0]?.loaderData as { content?: { data?: StoreContent; pass?: boolean } | null } | undefined)?.content, d = c?.data ?? {};
    return valueOf(d, "launch.on") === "1" && !c?.pass && valueOf(d, "pre.front") === "1" ? PREBOOK_HEAD("https://zankyo.in/") : STORE_HEAD;
  },
  component: Home,
});

const STORE_HEAD = {
    meta: [
      { title: "ZANKYO | Official Streetwear Store India — Jorts, Wide Leg Sweatpants, Boxy Shirts" },
      {
        name: "description",
        content:
          "Zankyo official store (zankyo.in): Indian Gen Z streetwear — graphic tees, baggy jeans, jorts, wide leg sweatpants, Japanese trousers and boxy shirts. Shop ZANKYO online.",
      },
      { property: "og:title", content: "ZANKYO | Official Streetwear Store India" },
      {
        property: "og:description",
        content: "Zankyo official store: graphic tees, baggy denim, jorts and boxy shirts. Wear your story.",
      },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://zankyo.in/" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "https://zankyo.in/" }],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify([
          {
            "@context": "https://schema.org",
            "@type": "Organization",
            name: "ZANKYO",
            alternateName: ["Zankyo", "ZANKYO ONLINE SHOPPING"],
            url: "https://zankyo.in/",
            logo: "https://zankyo.in/favicon.png",
            email: "help@zankyo.in",
          },
          {
            "@context": "https://schema.org",
            "@type": "WebSite",
            name: "ZANKYO",
            alternateName: "Zankyo",
            url: "https://zankyo.in/",
            potentialAction: {
              "@type": "SearchAction",
              target: "https://zankyo.in/shop?q={search_term_string}",
              "query-input": "required name=search_term_string",
            },
          },
        ]),
      },
    ],
};

function Hero({ items }: { items: Item[] }) {
  const hero = useRef<HTMLElement>(null), stage = useRef<HTMLDivElement>(null);
  const offer = useAnnouncement();
  const ship = shippingLine(useShipping());
  const { photo, list } = useContent();
  const percent = offer && announcementStatus(offer) === "live" ? offer.text.match(/(\d+)\s*%/)?.[1] : undefined;
  useEffect(() => {
    // Phones: start the swipe strip on the middle look.
    const centre = () => { const r = stage.current; if (r && window.matchMedia("(max-width: 900px)").matches) r.scrollLeft = (r.scrollWidth - r.clientWidth) / 2; };
    centre();
    const t = [250, 900].map((ms) => window.setTimeout(centre, ms));
    return () => t.forEach(window.clearTimeout);
  }, []);
  return (
    <section
      className="hx" id="hero" ref={hero}
      onPointerMove={(e) => {
        if (e.pointerType === "touch" || !hero.current || !stage.current) return;
        const r = hero.current.getBoundingClientRect();
        stage.current.style.setProperty("--mx", String(((e.clientX - r.left) / r.width - 0.5) * 2));
        stage.current.style.setProperty("--my", String(((e.clientY - r.top) / r.height - 0.5) * 2));
      }}
    >
      <span className="zm-ring b" aria-hidden="true" /><span className="zm-ring a" aria-hidden="true" />
      <svg className="hx-mark" viewBox="0 0 768 768" aria-hidden="true"><polygon points="320,153 421,153 267,393 224,393 224,303" /><polygon points="482,153 583,153 292,614 183,614 351,352 371,352" /><polygon points="559,363 559,441 447,614 345,614 500,363" /></svg>
      <span className="hx-k" aria-hidden="true">残響</span>
      <div className="hx-in wrap">
        <div className="hx-l">
          <span className="hx-eb mono"><i /><T k="home.eyebrow" /></span>
          <h1 className="an"><T k="home.h1" /><br /><span className="ol"><T k="home.h2" /></span><br /><em><T k="home.h3" /></em></h1>
          <p><T k="home.text" />{ship && ` ${ship}.`}</p>
          <div className="row"><Link className="btn" to="/shop" search={ALL}><T k="home.btn1" /></Link><Link className="btn g" to="/collections"><T k="home.btn2" /></Link></div>
          {percent && <div className="hx-code mono"><b>-{percent}%</b><span>First order{offer?.code && <> · code <u>{offer.code}</u></>}</span></div>}
        </div>
        {/* Tap the photos to replay the split. */}
        <div className="hx-r" id="stage" ref={stage} onClick={(e) => e.currentTarget.classList.toggle("zr")}>
          {Array.from({ length: LOOK_COUNT }, (_, i) => <div className={`spw s${i}`} key={i}><div className="sp"><img {...photo(`look.img${i + 1}`)} alt="ZANKYO lookbook" /><span className="mono">Look 0{i + 1}</span></div></div>)}
        </div>
      </div>
      <div className="hx-cards wrap" id="hxc">
        {pick(items, list("home.picks")).map((i) => <button type="button" className="hc4" key={i.id} onClick={() => openPanel({ kind: "product", id: i.id })}><img src={i.img} alt="" /><span><small className="mono">{i.no}</small><b>{i.name}</b><em>{money(i.price)}</em></span><i>+</i></button>)}
      </div>
      <div className="hmq" aria-hidden="true"><div id="hmq">{Array.from({ length: 8 }, (_, i) => <span key={i}><span><T k="home.strip1" /></span><b>✦</b><span><T k="home.strip2" /></span><b>✦</b></span>)}</div></div>
    </section>
  );
}

/** Number that counts up once when it comes into view. */
function CountUp({ to, unit = "" }: { to: number; unit?: string }) {
  const el = useRef<HTMLElement>(null);
  const [v, setV] = useState(to);
  useEffect(() => {
    setV(to);
    if (!el.current || calm() || !to) return;
    let raf = 0;
    const io = new IntersectionObserver(([e]) => {
      if (!e?.isIntersecting) return;
      io.disconnect();
      const t0 = performance.now();
      const step = (t: number) => { const k = clamp((t - t0) / 900); setV(Math.round(to * (1 - Math.pow(1 - k, 4)))); if (k < 1) raf = requestAnimationFrame(step); };
      raf = requestAnimationFrame(step);
    }, { threshold: 0.2 });
    io.observe(el.current);
    return () => { io.disconnect(); cancelAnimationFrame(raf); };
  }, [to]);
  return <b ref={el}>{v}{unit}</b>;
}

function Facts({ pieces }: { pieces: number }) {
  const offer = useAnnouncement();
  const ship = useShipping();
  const affiliates = useFeatures().affiliates;
  const { rate } = usePartnerRate();
  const percent = Number(offer && announcementStatus(offer) === "live" ? offer.text.match(/(\d+)\s*%/)?.[1] ?? 0 : 0);
  return (
    <div className="facts">
      <div><CountUp to={pieces} /><span><T k="facts.1" /></span></div>
      {percent > 0 && <div><CountUp to={percent} unit="%" /><span><T k="facts.2" /></span></div>}
      {affiliates && <div><CountUp to={rate} unit="%" /><span><T k="facts.3" /></span></div>}
      <div><b>{ship && ship.fee > 0 && ship.freeOver <= 0 ? money(ship.fee) : "FREE"}</b><span>{ship && ship.fee > 0 && ship.freeOver > 0 ? `Shipping over ${money(ship.freeOver)}` : "Shipping all India"}</span></div>
    </div>
  );
}

const DROPS = [
  { name: "Shadows", k: "drops3.1", cls: "dark", photos: [["thorn-embroidered-jacket", { width: "46%", left: "4%", top: "6%", "--r": "-5deg" }], ["ghost-town-zip-hoodie", { width: "48%", left: "46%", top: "14%", "--r": "4deg" }]] },
  { name: "Gen Z", k: "drops3.2", cls: "red", photos: [["tribal-wash-baggy-denim", { width: "40%", left: "4%", top: "8%", "--r": "-4deg" }], ["saint-ringer-tee", { width: "44%", left: "44%", top: "12%", "--r": "5deg" }]] },
  { name: "Vault", k: "drops3.3", cls: "sil", photos: [["landscape-print-baggy-denim", { width: "40%", left: "6%", top: "8%", "--r": "-3deg" }], ["rust-fade-knit", { width: "46%", left: "44%", top: "16%", "--r": "5deg" }]] },
] as const;

function DropCards({ items }: { items: Item[] }) {
  return (
    <div className="drops3" id="cpan">
      {DROPS.map((d) => {
        const list = items.filter((i) => i.tags.includes(tagOf(d.name)));
        return (
          <Link className={`dc ${d.cls}`} key={d.name} to="/collections" search={{ c: d.name }}>
            <div className="fg">{d.photos.map(([id, css], k) => { const p = items.find((i) => i.id === id) ?? list[k]; return p && <img key={id} src={p.img} alt="" loading="lazy" style={css as React.CSSProperties} />; })}</div>
            <span className="mono">{list.length} designs</span><h3 className="an"><T k={d.k} /></h3><span className="btn sm"><T k="drops3.btn" /></span>
          </Link>
        );
      })}
    </div>
  );
}

/** The store has no inbox for requests, so this opens the shopper's email app with everything filled in. */
function BulkForm() {
  return (
    <form id="bulk" className="fm" style={{ margin: 0 }} onSubmit={(e) => {
      e.preventDefault();
      const v = new FormData(e.currentTarget);
      const body = `Name: ${v.get("n")}\nPhone or email: ${v.get("c")}\n\n${v.get("m")}`;
      window.location.href = `mailto:help@zankyo.in?subject=${encodeURIComponent("Bulk / custom order")}&body=${encodeURIComponent(body)}`;
      zkToast("Opening your email app. Press send there.");
    }}>
      <label>Name<input name="n" required autoComplete="name" /></label>
      <label>Phone or email<input name="c" required /></label>
      <label>What do you need?<textarea name="m" rows={2} required placeholder="e.g. 25 hoodies for a college fest" /></label>
      <button className="btn r"><T k="bulk.btn" /></button>
    </form>
  );
}

function Home() {
  const { items, loading, failed } = useItems();
  const cats = useCats(items);
  const affiliates = useFeatures().affiliates;
  const { rate } = usePartnerRate();
  const tagged = (t: string) => { const l = items.filter((i) => i.tags.includes(t)); return (l.length ? l : items).slice(0, 8); };
  const all = <Link className="mono" to="/shop" search={ALL}>View all →</Link>;
  const note = { margin: "-10px 0 16px" };
  const { on, photo } = useContent();
  return (
    <div className="page on" id="p-home">
      <Hero items={items} />
      {on("on.facts") && <Facts pieces={items.length} />}
      {on("on.cats") && <section className="s wrap">
        <p className="eyebrow"><T k="cats.eyebrow" /></p>
        <SectionHead k="cats"><Link className="mono" to="/shop" search={ALL}>All products →</Link></SectionHead>
        <div className="ctiles" id="catl">
          {cats.map((c, i) => {
            const l = items.filter((x) => x.cat === c), p = l[0];
            return p && <Link className={`ct k${i % 4}`} key={c} to="/shop" search={{ q: undefined, category: c }}><img loading="lazy" decoding="async" src={p.img} alt="" /><div><small>{l.length} {l.length === 1 ? "piece" : "pieces"}</small><h3 className="an">{c}</h3><b>SHOP NOW →</b></div></Link>;
          })}
        </div>
      </section>}
      {on("on.new") && <section className="s wrap">
        <SectionHead k="new">{all}</SectionHead>
        <p className="note" style={note}><T k="new.note" /></p>
        <ProductGrid items={tagged("new")} empty={loading ? "Loading the drop…" : failed ? "Couldn't load the store. Please refresh." : "New pieces are on the way."} />
      </section>}
      {on("on.film") && <ZankyoFilm />}
      {on("on.arc") && <Arc items={items} />}
      {on("on.looks") && <LookStrip items={items} />}
      {on("on.yard") && <CourtyardFilm />}
      {on("on.drops") && <section className="s wrap"><SectionHead k="drops3" /><DropCards items={items} /></section>}
      {on("on.homeclub") && <HomeClub />}
      {on("on.mani") && <div className="mani"><div className="mq" aria-hidden="true"><div id="mmq">{Array.from({ length: 6 }, (_, i) => <span key={i}><span><T k="mani.1" /></span><b>✦</b><span><T k="mani.2" /></span><b>✦</b></span>)}</div></div><p><T k="mani.text" /></p></div>}
      {on("on.trend") && <section className="s wrap"><SectionHead k="trend"><Link className="mono" to="/shop" search={ALL}>Shop all →</Link></SectionHead><ProductGrid items={tagged("hot")} /></section>}
      {on("on.bulk") && <section className="s wrap">
        <div className="band">
          <div><span className="mono" style={{ background: "var(--z-ink)", color: "var(--z-bone)", padding: "5px 10px", display: "inline-block", marginBottom: 12 }}><T k="bulk.tag" /></span><h2 className="an"><T k="bulk.title" /></h2><p style={{ fontWeight: 500 }}><T k="bulk.text" /></p></div>
          <div><BulkForm /></div>
        </div>
      </section>}
      {affiliates && on("on.partner") && <section className="s wrap"><div className="band" style={{ gridTemplateColumns: "1fr auto", background: "var(--z-red)" }}><div><h2 className="an"><T k="partner.title" vars={{ rate }} /></h2></div><div style={{ background: "transparent", display: "flex", alignItems: "center" }}><Link className="btn" to="/affiliate"><T k="partner.btn" /></Link></div></div></section>}
      {on("on.wall") && <section className="ww"><div className="wrap">
        <div className="ww-h"><span className="mono"><T k="wall.tag" /></span><h2 className="an"><T k="wall.title" /> <i><T k="wall.red" /></i></h2><p><T k="wall.text" /></p></div>
        <div className="ww-g"><figure className="a"><img loading="lazy" {...photo("wall.img1")} alt="ZANKYO shirts wall" /><figcaption className="mono"><T k="wall.cap1" /></figcaption></figure><figure className="b"><img loading="lazy" {...photo("wall.img2")} alt="ZANKYO denim wall" /><figcaption className="mono"><T k="wall.cap2" /></figcaption></figure></div>
        <div className="row" style={{ marginTop: 28 }}><Link className="btn" to="/shop" search={ALL}><T k="wall.btn" /></Link><Link className="btn g" to="/collections"><T k="home.btn2" /></Link></div>
      </div></section>}
    </div>
  );
}
