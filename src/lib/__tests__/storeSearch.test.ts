import { describe, expect, it } from "vitest";
import { NO_FILTERS, findItems, priceRange, sizeList, type Findable } from "@/lib/storeSearch";

const it0 = (name: string, cat: string, price: number, was: number, sizes: string, tags: string[] = []): Findable => ({ name, cat, price, was, tags, desc: "", sizes: sizes.split(",").map((t) => ({ title: t.replace("!", ""), availableForSale: !t.endsWith("!") })) });
const all = [it0("Red Zip Hoodie", "HOODIES", 2499, 4999, "S,M!,L"), it0("Moon Baggy Denim", "BAGGY JEANS", 3299, 3999, "30,28", ["vault"]), it0("Saint Tee", "TEES", 999, 0, "M,XL")];
const names = (q: string, f = {}) => findItems(all, q, { ...NO_FILTERS, ...f }).map((i) => i.name);

describe("store search", () => {
  it("needs every word, in any order, also from type and tags", () => {
    expect(names("hoodie red")).toEqual(["Red Zip Hoodie"]);
    expect(names("vault")).toEqual(["Moon Baggy Denim"]);
    expect(names("red denim")).toEqual([]);
  });
  it("leaves out pieces whose chosen size is sold out", () => expect(names("", { sizes: ["M"] })).toEqual(["Saint Tee"]));
  it("combines types and a price range", () => expect(names("", { cats: ["TEES", "HOODIES"], lo: 1000, hi: 2499 })).toEqual(["Red Zip Hoodie"]));
  it("sorts by price and saving without touching the original list", () => {
    expect(names("", { sort: "low" })[0]).toBe("Saint Tee");
    expect(names("", { sort: "off" })[0]).toBe("Red Zip Hoodie");
    expect(all[0]!.name).toBe("Red Zip Hoodie");
  });
  it("rounds the slider ends out and orders sizes", () => {
    expect(priceRange(all)).toEqual({ min: 500, max: 3500 });
    expect(priceRange([])).toEqual({ min: 0, max: 1000 });
    expect(sizeList(all)).toEqual(["S", "M", "L", "XL", "28", "30"]);
  });
});
