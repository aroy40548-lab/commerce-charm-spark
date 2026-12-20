import { useMemo } from "react";
import { useCategories, useProducts } from "@/hooks/useProducts";
import type { Product, Variant } from "@/lib/catalog";

/** A product in the flat shape the storefront design uses. Everything comes from the store database. */
export interface Item {
  id: string;
  no: string;
  name: string;
  desc: string;
  cat: string;
  price: number;
  was: number;
  stock: number;
  tags: string[];
  img: string;
  /** Cut-out photo without background (the product photo whose alt text is "cutout"). */
  cut: string | null;
  photos: string[];
  sizes: Variant[];
  product: Product;
}

export const ALL = { q: undefined, category: undefined } as const;

export function toItem(p: Product, index: number): Item {
  const n = p.node;
  const photos = n.images.edges.map((e) => e.node);
  const cut = photos.find((x) => x.altText === "cutout")?.url ?? null;
  const plain = photos.filter((x) => x.url !== cut).map((x) => x.url);
  const sizes = n.variants.edges.map((e) => e.node);
  const first = sizes[0];
  return {
    id: n.handle,
    no: n.tags.find((t) => /^zk-\d+$/i.test(t))?.toUpperCase() ?? `ZK-${String(index + 1).padStart(3, "0")}`,
    name: n.title,
    desc: n.description,
    cat: n.productType,
    price: Number(n.priceRange.minVariantPrice.amount),
    was: Number(first?.compareAtPrice?.amount ?? 0),
    stock: sizes.reduce((t, v) => t + Math.max(0, v.quantityAvailable), 0),
    tags: n.tags.map((t) => t.toLowerCase()),
    img: plain[0] ?? cut ?? "",
    cut,
    photos: plain,
    sizes,
    product: p,
  };
}

export function useItems() {
  const q = useProducts();
  const items = useMemo(() => (q.data ?? []).map(toItem), [q.data]);
  return { items, loading: q.isLoading, failed: q.isError };
}

/** Category names in the order set in Admin → Collections. */
export function useCats(items: Item[]) {
  const { data } = useCategories();
  return useMemo(() => data?.map((c) => c.name) ?? [...new Set(items.map((i) => i.cat))], [data, items]);
}

export const money = (n: number) => "₹" + Math.round(n).toLocaleString("en-IN");
export const off = (i: Item) => (i.was > i.price ? Math.round((1 - i.price / i.was) * 100) : 0);
export const pad = (n: number) => String(n).padStart(2, "0");
export const tagOf = (collection: string) => collection.toLowerCase().replace(" ", "");
export const COLLECTIONS = ["Shadows", "Gen Z", "Vault"] as const;

/** Pieces chosen in Edit Store, in that order. Falls back to the newest ones when they are gone. */
export function pick(items: Item[], ids: string[]) {
  const found = ids.map((id) => items.find((i) => i.id === id)).filter((i): i is Item => !!i);
  return found.length >= Math.min(3, ids.length) ? found : items.slice(0, ids.length);
}

/** Text for the shipping promise, always true to the shipping price set in Admin → Settings. */
export function shippingLine(s: { fee: number; freeOver: number } | null | undefined) {
  if (!s) return "";
  if (s.fee <= 0) return "Free shipping all over India";
  return s.freeOver > 0 ? `Free shipping over ${money(s.freeOver)}` : `Shipping ${money(s.fee)} all over India`;
}
