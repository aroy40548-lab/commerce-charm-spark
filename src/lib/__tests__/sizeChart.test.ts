import { describe, expect, it } from "vitest";
import { cleanChart, convert, findRow, formatMeasure, parseSizeChart, rebase, toBase, type SizeChart } from "../sizeChart";

describe("size chart unit conversion", () => {
  it("converts inches to cm", () => expect(convert(40, "in", "cm")).toBe(101.6));
  it("converts cm to inches", () => expect(convert(101.6, "cm", "in")).toBe(40));
  it("keeps same unit", () => expect(convert(22, "in", "in")).toBe(22));
  it("typing cm on an inch chart reads back as the same cm", () => {
    const stored = toBase(100, "cm", "in");
    expect(formatMeasure(stored, "in", "cm")).toBe("100");
    expect(formatMeasure(stored, "in", "in")).toBe("39.4");
  });
  it("typing inches on a cm chart reads back as the same inches", () => {
    const stored = toBase(38.5, "in", "cm");
    expect(formatMeasure(stored, "cm", "in")).toBe("38.5");
  });
});

const chart: SizeChart = { unit: "in", columns: ["Chest", "Length"], rows: [{ size: "S", values: [38, 27] }, { size: "M", values: [40, null] }, { size: " ", values: [1, 1] }] };

describe("size chart helpers", () => {
  it("switches main unit without losing values", () => {
    const cm = rebase(chart, "cm");
    expect(cm.rows[1]?.values[0]).toBe(101.6);
    expect(formatMeasure(cm.rows[1]?.values[0], "cm", "in")).toBe("40");
  });
  it("matches product sizes to chart rows", () => {
    expect(findRow(chart, "m")).toBe(1);
    expect(findRow(chart, "Medium (M)")).toBe(1);
    expect(findRow(chart, "XS")).toBe(-1);
  });
  it("drops unnamed sizes before saving", () => expect(cleanChart(chart)?.rows.map((r) => r.size)).toEqual(["S", "M"]));
  it("pads short value lists", () => expect(parseSizeChart({ unit: "cm", columns: ["A", "B"], rows: [{ size: "S", values: [1] }] })?.rows[0]?.values).toEqual([1, null]));
});
