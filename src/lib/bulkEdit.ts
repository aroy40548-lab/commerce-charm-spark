/** Changing price, MRP and stock of many sizes at once. The same rules show the preview and do the saving. */
export type SizeRow = { id: string; productId: string; price: number; mrp: number | null; stock: number };
export type BulkChange = {
  price?: { mode: "set" | "add" | "percent"; value: number } | undefined;
  mrp?: { mode: "set" | "clear"; value: number } | undefined;
  stock?: { mode: "set" | "add"; value: number } | undefined;
};
export type Planned = SizeRow & { newPrice: number; newMrp: number | null; newStock: number };

/** Whole rupees, never below ₹1; stock never below 0. */
export function planBulk(rows: SizeRow[], c: BulkChange): Planned[] {
  return rows.map((r) => {
    const p = c.price, s = c.stock;
    const price = !p ? r.price : Math.max(1, Math.round(p.mode === "set" ? p.value : p.mode === "add" ? r.price + p.value : r.price * (1 + p.value / 100)));
    const stock = !s ? r.stock : Math.max(0, Math.round(s.mode === "set" ? s.value : r.stock + s.value));
    return { ...r, newPrice: price, newMrp: !c.mrp ? r.mrp : c.mrp.mode === "clear" ? null : Math.round(c.mrp.value), newStock: stock };
  });
}
export const changed = (p: Planned) => p.newPrice !== p.price || p.newMrp !== p.mrp || p.newStock !== p.stock;
