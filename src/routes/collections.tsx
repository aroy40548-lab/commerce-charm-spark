import { createFileRoute, Link } from "@tanstack/react-router";
import { ProductGrid } from "@/components/ProductCard";
import { T } from "@/components/zk/content";
import { COLLECTIONS, tagOf, useItems } from "@/components/zk/item";

export const Route = createFileRoute("/collections")({
  validateSearch: (s: Record<string, unknown>): { c?: string } => (COLLECTIONS.some((c) => c === s["c"]) ? { c: String(s["c"]) } : {}),
  head: () => ({
    meta: [
      { title: "Collections — ZANKYO" },
      { name: "description", content: "Explore ZANKYO collections: tees, baggy jeans, hoodies, headwear, accessories and footwear." },
      { property: "og:title", content: "Collections — ZANKYO" },
      { property: "og:description", content: "Explore every ZANKYO streetwear collection." },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://zankyo.in/collections" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "https://zankyo.in/collections" }],
  }),
  component: Collections,
});

/** A piece joins a collection through its tags in Admin → Products: shadows, genz or vault. */
function Collections() {
  const { c = "Shadows" } = Route.useSearch();
  const { items, loading } = useItems();
  return (
    <div className="page on wrap" id="p-collections">
      <div className="pt"><span className="mono"><T k="coll.eyebrow" /></span><h1 className="an"><T k="coll.title" /></h1><p><T k="coll.text" /></p></div>
      <div className="stabs">{COLLECTIONS.map((x) => <Link key={x} className="chip" to="/collections" search={{ c: x }} replace resetScroll={false} role="button" activeProps={{}} aria-pressed={x === c}>{x}</Link>)}</div>
      <ProductGrid items={items.filter((i) => i.tags.includes(tagOf(c)))} empty={loading ? "Loading…" : "No pieces yet."} />
    </div>
  );
}
