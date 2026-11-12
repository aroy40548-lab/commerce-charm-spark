// Size chart stored on a product. Values are kept in one base unit (`unit`);
// the admin can type in either unit and the other fills itself (1 in = 2.54 cm).
export type SizeUnit = "in" | "cm";
export type SizeChart = {
  unit: SizeUnit;
  columns: string[]; // e.g. ["Chest", "Length", "Shoulder"]
  rows: Array<{ size: string; values: Array<number | null> }>;
  note?: string | undefined;
};

export const CM_PER_INCH = 2.54;
export const UNIT_LABEL: Record<SizeUnit, string> = { in: "Inches", cm: "CM" };

const round = (v: number, dp: number) => Math.round(v * 10 ** dp) / 10 ** dp;

/** For showing: converted and rounded to one decimal. */
export function convert(value: number, from: SizeUnit, to: SizeUnit): number {
  const v = from === to ? value : from === "in" ? value * CM_PER_INCH : value / CM_PER_INCH;
  return round(v, 1);
}

/** For storing: keeps two decimals so typing 100 cm on an inch chart still reads back as 100 cm. */
export function toBase(value: number, from: SizeUnit, base: SizeUnit): number {
  if (from === base) return round(value, 2);
  return round(from === "in" ? value * CM_PER_INCH : value / CM_PER_INCH, 2);
}

/** "40", "40.5" — no trailing ".0". */
export function formatMeasure(value: number | null | undefined, from: SizeUnit, to: SizeUnit): string {
  if (value == null) return "";
  return String(convert(value, from, to));
}

/** Changes the chart's base unit without losing precision. */
export function rebase(chart: SizeChart, unit: SizeUnit): SizeChart {
  if (chart.unit === unit) return chart;
  return { ...chart, unit, rows: chart.rows.map((r) => ({ ...r, values: r.values.map((v) => (v == null ? null : toBase(v, chart.unit, unit))) })) };
}

/** Row matching a product size ("M", "m ", "Medium (M)" all find "M"). */
export function findRow(chart: SizeChart, size: string | null | undefined) {
  if (!size) return -1;
  const k = size.trim().toLowerCase();
  const exact = chart.rows.findIndex((r) => r.size.trim().toLowerCase() === k);
  if (exact >= 0) return exact;
  return chart.rows.findIndex((r) => {
    const s = r.size.trim().toLowerCase();
    return !!s && (k.split(/[\s/()-]+/).includes(s) || s.split(/[\s/()-]+/).includes(k));
  });
}

/** Ready to save: drops unnamed sizes, names blank measurements; null when nothing is left. */
export function cleanChart(chart: SizeChart | null): (SizeChart & { note: string }) | null {
  if (!chart) return null;
  const rows = chart.rows.filter((r) => r.size.trim()).map((r) => ({ size: r.size.trim(), values: chart.columns.map((_, j) => r.values[j] ?? null) }));
  if (!rows.length || !chart.columns.length) return null;
  return { unit: chart.unit, columns: chart.columns.map((c, j) => c.trim() || `Measure ${j + 1}`), rows, note: (chart.note ?? "").trim() };
}

export function parseSizeChart(raw: unknown): SizeChart | null {
  if (!raw || typeof raw !== "object") return null;
  const c = raw as Partial<SizeChart>;
  if (!Array.isArray(c.columns) || !Array.isArray(c.rows) || !c.rows.length) return null;
  const columns = c.columns.map(String).slice(0, 8);
  return {
    unit: c.unit === "cm" ? "cm" : "in",
    columns,
    rows: c.rows.slice(0, 20).map((r) => {
      const values = (Array.isArray(r?.values) ? r.values : []).map((v) => (typeof v === "number" && isFinite(v) ? v : null));
      return { size: String(r?.size ?? ""), values: columns.map((_, j) => values[j] ?? null) };
    }),
    note: c.note ? String(c.note).slice(0, 500) : undefined,
  };
}
