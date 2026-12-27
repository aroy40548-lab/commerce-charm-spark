/** The product sheet: what goes into Excel and what comes back out. */
export type SizeLine = { id: string; product: string; size: string; sku: string; price: number; mrp: number | null; stock: number; status: string; collection: string };
export const HEAD = ["ID (do not change)", "Product", "Size", "SKU", "Price", "MRP", "Stock", "Status", "Collection"];
export type Change = { line: SizeLine; next: { sku: string; price: number; mrp: number | null; stock: number }; what: string[] };
export type Fresh = { product: string; collection: string; sizes: Array<{ size: string; sku: string; price: number; mrp: number | null; stock: number }> };

const number = (s: string) => { const t = s.replace(/[₹,\s]/g, ""); return t === "" ? null : Number(t); };

/** Compares a sheet with the store: which sizes change, which products are new, and which rows can't be used. */
export function compare(rows: string[][], store: SizeLine[]) {
  const head = (rows[0] ?? []).map((h) => h.trim().toLowerCase()), at = (n: string) => head.findIndex((h) => h === n || h.startsWith(`${n} `));
  const col = { id: at("id"), product: at("product"), size: at("size"), sku: at("sku"), price: at("price"), mrp: at("mrp"), stock: at("stock"), collection: at("collection") };
  if (col.product < 0 || col.size < 0 || col.price < 0 || col.stock < 0) throw new Error("The first row must have: ID, Product, Size, SKU, Price, MRP, Stock. Download the sheet here and change that one.");
  const known = new Map(store.map((l) => [l.id, l])), changes: Change[] = [], fresh = new Map<string, Fresh>(), problems: string[] = [], seen = new Set<string>();
  rows.slice(1).forEach((r, i) => {
    const get = (c: number) => (c < 0 ? "" : (r[c] ?? "").trim()), n = i + 2;
    if (!r.some((x) => x.trim())) return;
    const id = get(col.id), price = number(get(col.price)), mrp = number(get(col.mrp)), stock = number(get(col.stock)) ?? 0;
    if (price === null || !(price >= 1) || price > 1e6) { problems.push(`Row ${n}: the price is missing or wrong`); return; }
    if (mrp !== null && !(mrp >= 0 && mrp <= 1e6)) { problems.push(`Row ${n}: the MRP is wrong`); return; }
    if (!Number.isInteger(stock) || stock < 0 || stock > 1e5) { problems.push(`Row ${n}: the stock must be a whole number`); return; }
    const next = { sku: get(col.sku).slice(0, 80), price, mrp, stock };
    if (id) {
      const line = known.get(id);
      if (!line) { problems.push(`Row ${n}: this ID isn't in the store any more`); return; }
      if (seen.has(id)) { problems.push(`Row ${n}: the same size is in the sheet twice`); return; }
      seen.add(id);
      const what = [next.price !== line.price ? `price ${line.price} to ${next.price}` : "", next.mrp !== line.mrp ? `MRP ${line.mrp ?? "none"} to ${next.mrp ?? "none"}` : "", next.stock !== line.stock ? `stock ${line.stock} to ${next.stock}` : "", next.sku !== line.sku ? `SKU to ${next.sku || "none"}` : ""].filter(Boolean);
      if (what.length) changes.push({ line, next, what });
      return;
    }
    const product = get(col.product), size = get(col.size);
    if (!product || !size) { problems.push(`Row ${n}: a new product needs a name and a size`); return; }
    const f = fresh.get(product.toLowerCase()) ?? { product: product.slice(0, 200), collection: get(col.collection), sizes: [] };
    if (f.sizes.some((s) => s.size.toLowerCase() === size.toLowerCase())) { problems.push(`Row ${n}: ${product} has the size ${size} twice`); return; }
    f.sizes.push({ size: size.slice(0, 60), ...next }); fresh.set(product.toLowerCase(), f);
  });
  return { changes, fresh: [...fresh.values()], problems };
}
