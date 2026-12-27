import { describe, expect, it } from "vitest";
import { changed, planBulk } from "@/lib/bulkEdit";

const rows = [{ id: "a", productId: "p", price: 1799, mrp: 2599, stock: 5 }, { id: "b", productId: "p", price: 1799, mrp: null, stock: 0 }];
describe("many at once", () => {
  it("percent gives whole rupees", () => expect(planBulk(rows, { price: { mode: "percent", value: -10 } }).map((r) => r.newPrice)).toEqual([1619, 1619]));
  it("never goes below ₹1 or 0 pieces", () => {
    const r = planBulk(rows, { price: { mode: "add", value: -9999 }, stock: { mode: "add", value: -3 } });
    expect(r.map((x) => [x.newPrice, x.newStock])).toEqual([[1, 2], [1, 0]]);
  });
  it("counts only real changes", () => {
    expect(planBulk(rows, { mrp: { mode: "clear", value: 0 } }).filter(changed)).toHaveLength(1);
    expect(planBulk(rows, { stock: { mode: "set", value: 5 } }).filter(changed)).toHaveLength(1);
  });
});
