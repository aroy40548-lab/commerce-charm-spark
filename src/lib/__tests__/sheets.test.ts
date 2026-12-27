import { describe, expect, it } from "vitest";
import { code128 } from "@/lib/code128";
import { readCsv, readSheet } from "@/lib/export/readSheet";
import { makeXlsx } from "@/lib/export/xlsx";
import { HEAD, compare, type SizeLine } from "@/lib/productSheet";

const line = (id: string, size: string, x: Partial<SizeLine> = {}): SizeLine => ({ id, product: "Rose Tee", size, sku: "", price: 1799, mrp: 2599, stock: 5, status: "active", collection: "Tees", ...x });
const store = [line("a", "S"), line("b", "M")];
const row = (l: SizeLine) => [l.id, l.product, l.size, l.sku, String(l.price), l.mrp === null ? "" : String(l.mrp), String(l.stock), l.status, l.collection];

describe("sheets", () => {
  it("reads back what it writes", async () => {
    const x = makeXlsx([{ name: "A", head: ["Name", "N"], widths: [9, 9], rows: [["रॉय & <Sons>", 1.5], [null, 7]] }]);
    expect(await readSheet(new Blob([x as BlobPart]))).toEqual([["Name", "N"], ["रॉय & <Sons>", "1.5"], ["", "7"]]);
  });
  it("reads csv with quotes, also with semicolons", () => {
    expect(readCsv('a,b\r\n"x, ""y""",2\r\n')).toEqual([["a", "b"], ['x, "y"', "2"]]);
    expect(readCsv("a;b\n1;2")).toEqual([["a", "b"], ["1", "2"]]);
  });
  it("finds changes, new products and bad rows", () => {
    const r = compare([HEAD, row(store[0]!), ["b", "Rose Tee", "M", "", "₹1,599", "", "9", "", ""], ["", "New Hoodie", "L", "NH-L", "2999", "", "4", "", "Hoodies"], ["", "New Hoodie", "XL", "", "2999", "", "", "", ""], ["zzz", "Gone", "S", "", "5", "", "1", "", ""], ["", "Bad", "S", "", "free", "", "1", "", ""], []], store);
    expect(r.changes).toHaveLength(1);
    expect(r.changes[0]!.next).toEqual({ sku: "", price: 1599, mrp: null, stock: 9 });
    expect(r.fresh).toEqual([{ product: "New Hoodie", collection: "Hoodies", sizes: [{ size: "L", sku: "NH-L", price: 2999, mrp: null, stock: 4 }, { size: "XL", sku: "", price: 2999, mrp: null, stock: 0 }] }]);
    expect(r.problems).toHaveLength(2);
  });
  it("wants the right columns", () => expect(() => compare([["x"]], store)).toThrow(/first row/));
  it("barcodes have the right width", () => {
    // start, letters, check sum: 11 units each; stop: 13
    expect(code128("ZK1001").reduce((a, b) => a + b, 0)).toBe(11 * 8 + 13);
  });
});
