import { useEffect, useMemo, useRef, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { ProductGrid } from "@/components/ProductCard";
import { useCategories } from "@/hooks/useProducts";
import { productInCategory } from "@/lib/catalog";
import { T } from "@/components/zk/content";
import { useCats, useItems } from "@/components/zk/item";

type ShopSearch = { q?: string | undefined; category?: string | undefined };

export const Route = createFileRoute("/shop")({
  validateSearch: (search: Record<string, unknown>): ShopSearch => ({
    q: typeof search["q"] === "string" && search["q"] ? search["q"] : undefined,
    category: typeof search["category"] === "string" && search["category"] ? search["category"] : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Shop All — ZANKYO" },
      { name: "description", content: "Browse the full ZANKYO catalog: tees, baggy jeans, hoodies, headwear, accessories and footwear." },
      { property: "og:title", content: "Shop All — ZANKYO" },
      { property: "og:description", content: "Browse the full ZANKYO streetwear catalog." },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://zankyo.in/shop" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "https://zankyo.in/shop" }],
  }),
  component: Shop,
});

const STEP = 500;

function Shop() {
  const { q, category } = Route.useSearch();
  const navigate = useNavigate();
  const { items, loading, failed } = useItems();
  const { data: cats } = useCategories();
  const names = useCats(items);
  const [text, setText] = useState(q ?? "");
  const [size, setSize] = useState("");
  const [sort, setSort] = useState("");
  const [max, setMax] = useState<number | null>(null);
  const typed = useRef(q ?? "");
  // Follow links such as /shop?q=denim, without fighting the shopper's typing.
  useEffect(() => { if ((q ?? "") !== typed.current) { typed.current = q ?? ""; setText(q ?? ""); } }, [q]);
  useEffect(() => {
    const t = window.setTimeout(() => {
      const v = text.trim();
      if (v === (q ?? "")) return;
      typed.current = v;
      void navigate({ to: "/shop", search: { q: v || undefined, category }, replace: true, resetScroll: false });
    }, 350);
    return () => window.clearTimeout(t);
  }, [text, q, category, navigate]);

  const top = Math.max(9000, ...items.map((i) => Math.ceil(i.price / STEP) * STEP));
  const limit = max ?? top;
  const sizes = useMemo(() => [...new Set(items.flatMap((i) => i.sizes.map((v) => v.title)))], [items]);
  const active = category && category !== "All" ? category : "All";
  const row = (cats ?? []).find((c) => c.name === active);
  const needle = text.trim().toLowerCase();
  const list = items.filter((i) =>
    (active === "All" || productInCategory(i.product, row, active)) &&
    (!needle || `${i.name} ${i.desc} ${i.cat}`.toLowerCase().includes(needle)) &&
    i.price <= limit && (!size || i.sizes.some((v) => v.title === size && v.availableForSale)));
  if (sort) list.sort((a, b) => (sort === "lo" ? a.price - b.price : b.price - a.price));

  return (
    <div className="page on wrap" id="p-shop">
      <div className="pt"><span className="mono"><T k="shop.eyebrow" /></span><h1 className="an"><T k="shop.title" /> <span style={{ color: "var(--z-red)" }} id="sc">({list.length})</span></h1><p><T k="shop.text" /></p></div>
      <div className="tools" id="chips">{["All", ...names].map((c) => <button type="button" key={c} className="chip" aria-pressed={c === active} onClick={() => void navigate({ to: "/shop", search: { q, category: c === "All" ? undefined : c }, replace: true, resetScroll: false })}>{c}</button>)}</div>
      <div className="tools">
        <input id="q" type="search" placeholder="Search products" aria-label="Search products" value={text} onChange={(e) => setText(e.target.value)} />
        <select id="sizef" aria-label="Filter by size" value={size} onChange={(e) => setSize(e.target.value)}><option value="">Any size</option>{sizes.map((s) => <option key={s}>{s}</option>)}</select>
        <label className="rng">Max ₹<input id="pmax" type="range" min={1000} max={top} step={STEP} value={limit} aria-label="Maximum price" onChange={(e) => setMax(Number(e.target.value))} /><span id="pmv">{limit.toLocaleString("en-IN")}</span></label>
        <select id="sort" aria-label="Sort" value={sort} onChange={(e) => setSort(e.target.value)}><option value="">Newest</option><option value="lo">Price: low to high</option><option value="hi">Price: high to low</option></select>
      </div>
      <ProductGrid items={list} empty={loading ? "Loading the archive…" : failed ? "Couldn't load products. Please refresh." : "Nothing matches. Try another filter."} />
    </div>
  );
}
