import { useEffect, useRef, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { ProductGrid } from "@/components/ProductCard";
import { NO_FILTERS } from "@/lib/storeSearch";
import { T } from "@/components/zk/content";
import { FindBar, useFound } from "@/components/zk/Find";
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

function Shop() {
  const { q, category } = Route.useSearch();
  const navigate = useNavigate();
  const { items, loading, failed } = useItems();
  const names = useCats(items);
  const [text, setText] = useState(q ?? "");
  const [filters, setFilters] = useState(NO_FILTERS);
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

  const active = category && category !== "All" ? category : "All";
  const list = useFound(items, text, filters, active === "All" ? undefined : active);

  return (
    <div className="page on wrap" id="p-shop">
      <div className="pt"><span className="mono"><T k="shop.eyebrow" /></span><h1 className="an"><T k="shop.title" /> <span style={{ color: "var(--z-red)" }} id="sc">({list.length})</span></h1><p><T k="shop.text" /></p></div>
      <div className="tools" id="chips">{["All", ...names].map((c) => <button type="button" key={c} className="chip" aria-pressed={c === active} onClick={() => void navigate({ to: "/shop", search: { q, category: c === "All" ? undefined : c }, replace: true, resetScroll: false })}>{c}</button>)}</div>
      <FindBar items={items} count={list.length} q={text} setQ={setText} f={filters} setF={setFilters} types={false} />
      <ProductGrid items={list} empty={loading ? "Loading the archive…" : failed ? "Couldn't load products. Please refresh." : "Nothing matches. Try another filter."} />
    </div>
  );
}
