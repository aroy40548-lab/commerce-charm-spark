/** Store search: words, type, size, price range and order. Plain functions, no page or database code. */
export interface Findable { name: string; desc: string; cat: string; tags: string[]; price: number; was: number; sizes: Array<{ title: string; availableForSale: boolean }> }
export type Sort = "new" | "low" | "high" | "off";
export const SORTS: ReadonlyArray<readonly [Sort, string]> = [["new", "Newest"], ["low", "Price, low to high"], ["high", "Price, high to low"], ["off", "Biggest saving"]];
/** lo and hi are null until the shopper moves that end of the price slider. */
export interface Filters { cats: string[]; sizes: string[]; lo: number | null; hi: number | null; sort: Sort }
export const NO_FILTERS: Filters = { cats: [], sizes: [], lo: null, hi: null, sort: "new" };

const STEP = 500;
/** Ends of the price slider, rounded out to the nearest 500. */
export function priceRange(items: ReadonlyArray<{ price: number }>) {
  if (!items.length) return { min: 0, max: STEP * 2 };
  const all = items.map((i) => i.price), min = Math.floor(Math.min(...all) / STEP) * STEP;
  return { min, max: Math.max(min + STEP * 2, Math.ceil(Math.max(...all) / STEP) * STEP) };
}

const LETTERS = ["XXS", "XS", "S", "S/M", "M", "M/L", "L", "L/XL", "XL", "XXL", "2XL", "3XL", "XXXL"];
const rank = (s: string) => { const i = LETTERS.indexOf(s.toUpperCase()), n = parseFloat(s); return i >= 0 ? i : Number.isFinite(n) ? 100 + n : 1000; };
export const sizeList = (items: ReadonlyArray<Findable>) => [...new Set(items.flatMap((i) => i.sizes.map((v) => v.title)))].sort((a, b) => rank(a) - rank(b) || a.localeCompare(b));

export function findItems<T extends Findable>(items: ReadonlyArray<T>, q: string, f: Filters, inCat: (i: T, name: string) => boolean = (i, name) => i.cat === name): T[] {
  const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const list = items.filter((i) => {
    const text = `${i.name} ${i.cat} ${i.desc} ${i.tags.join(" ")}`.toLowerCase();
    return words.every((w) => text.includes(w)) && (!f.cats.length || f.cats.some((c) => inCat(i, c)))
      && (!f.sizes.length || i.sizes.some((v) => v.availableForSale && f.sizes.includes(v.title)))
      && i.price >= (f.lo ?? 0) && i.price <= (f.hi ?? Infinity);
  });
  const saving = (i: T) => Math.max(0, i.was - i.price);
  if (f.sort === "low") list.sort((a, b) => a.price - b.price);
  if (f.sort === "high") list.sort((a, b) => b.price - a.price);
  if (f.sort === "off") list.sort((a, b) => saving(b) - saving(a));
  return list;
}
