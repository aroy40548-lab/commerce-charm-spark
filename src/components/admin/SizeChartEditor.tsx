import { useEffect, useRef, useState } from "react";
import { Plus, Trash2, X } from "lucide-react";
import { Card, btnGhost, inputCls } from "@/components/admin/ui";
import { formatMeasure, rebase, toBase, UNIT_LABEL, type SizeChart, type SizeUnit } from "@/lib/sizeChart";

const PRESETS: Record<string, string[]> = {
  "T-shirt / Top": ["Chest", "Length", "Shoulder", "Sleeve"],
  "Hoodie / Jacket": ["Chest", "Length", "Shoulder", "Sleeve", "Hem"],
  "Jeans / Pants": ["Waist", "Hip", "Length", "Inseam", "Thigh"],
  "Shorts": ["Waist", "Hip", "Length", "Thigh"],
};

const other = (u: SizeUnit): SizeUnit => (u === "in" ? "cm" : "in");
const texts = (v: number | null, base: SizeUnit) => ({ in: formatMeasure(v, base, "in"), cm: formatMeasure(v, base, "cm") });
const numCls = "min-h-10 w-full rounded-lg border border-border bg-background py-2 pl-2.5 pr-8 text-base tabular-nums outline-none focus:border-foreground disabled:bg-muted/50 sm:text-sm";

/**
 * One measurement as two boxes — inches and cm. Typing in either fills the other right away;
 * the chart stores a single value in its main unit.
 */
function MeasurePair({ value, base, onChange, label, disabled, stacked }: {
  value: number | null; base: SizeUnit; onChange: (v: number | null) => void; label: string; disabled: boolean; stacked?: boolean;
}) {
  const [txt, setTxt] = useState(() => texts(value, base));
  const last = useRef<{ value: number | null; base: SizeUnit }>({ value, base });
  // Re-sync when the value changes from outside (unit switch, row removed, chart reset).
  useEffect(() => {
    if (last.current.value !== value || last.current.base !== base) {
      last.current = { value, base };
      setTxt(texts(value, base));
    }
  }, [value, base]);

  const edit = (u: SizeUnit, raw: string) => {
    const clean = raw.replace(",", ".").replace(/\s/g, "");
    if (!/^\d{0,4}(\.\d{0,2})?$/.test(clean)) return;
    const n = clean === "" || clean === "." ? null : Number(clean);
    const o = other(u);
    setTxt({ [u]: clean, [o]: n == null ? "" : formatMeasure(n, u, o) } as { in: string; cm: string });
    const stored = n == null ? null : toBase(n, u, base);
    last.current = { value: stored, base };
    onChange(stored);
  };

  return (
    <div className={stacked ? "grid gap-1" : "grid grid-cols-2 gap-1.5"}>
      {(["in", "cm"] as const).map((u) => (
        <label key={u} className="relative block">
          <span className="sr-only">{label} in {u === "in" ? "inches" : "centimetres"}</span>
          <input
            type="text" inputMode="decimal" autoComplete="off" disabled={disabled}
            value={txt[u]} onChange={(e) => edit(u, e.target.value)} placeholder="—"
            className={`${numCls} ${u === base ? "" : "bg-muted/40"}`}
          />
          <span className="pointer-events-none absolute inset-y-0 right-2.5 flex items-center text-[11px] text-muted-foreground">{u}</span>
        </label>
      ))}
    </div>
  );
}

export function SizeChartEditor({ chart, setChart, sizes, canEdit }: {
  chart: SizeChart | null; setChart: (c: SizeChart | null) => void; sizes: string[]; canEdit: boolean;
}) {
  const start = (cols: string[]) => setChart({ unit: "in", columns: cols, rows: (sizes.length ? sizes : ["S", "M", "L", "XL"]).map((s) => ({ size: s, values: cols.map(() => null) })) });

  if (!chart) {
    return (
      <Card title="Size chart">
        <p className="mb-3 text-xs text-muted-foreground">Pick a starting layout. You can rename, add or remove measurements after.</p>
        <div className="grid gap-2 sm:flex sm:flex-wrap">
          {Object.entries(PRESETS).map(([k, cols]) => <button key={k} type="button" disabled={!canEdit} onClick={() => start(cols)} className={btnGhost}><Plus className="h-4 w-4" /> {k}</button>)}
          <button type="button" disabled={!canEdit} onClick={() => start(["Chest"])} className={btnGhost}><Plus className="h-4 w-4" /> Custom</button>
        </div>
      </Card>
    );
  }

  const setCell = (r: number, c: number, v: number | null) =>
    setChart({ ...chart, rows: chart.rows.map((row, i) => (i !== r ? row : { ...row, values: chart.columns.map((_, j) => (j === c ? v : row.values[j] ?? null)) })) });
  const setSize = (i: number, size: string) => setChart({ ...chart, rows: chart.rows.map((x, k) => (k === i ? { ...x, size } : x)) });
  const removeRow = (i: number) => setChart({ ...chart, rows: chart.rows.filter((_, k) => k !== i) });
  const setCol = (j: number, name: string) => setChart({ ...chart, columns: chart.columns.map((x, k) => (k === j ? name : x)) });
  const removeCol = (j: number) => setChart({ ...chart, columns: chart.columns.filter((_, k) => k !== j), rows: chart.rows.map((r) => ({ ...r, values: r.values.filter((_, k) => k !== j) })) });
  const addRow = () => setChart({ ...chart, rows: [...chart.rows, { size: "", values: chart.columns.map(() => null) }] });
  const addCol = () => setChart({ ...chart, columns: [...chart.columns, "New"], rows: chart.rows.map((r) => ({ ...r, values: [...r.values, null] })) });
  const missing = sizes.filter((s) => !chart.rows.some((r) => r.size.trim().toLowerCase() === s.trim().toLowerCase()));
  const filled = chart.rows.reduce((n, r) => n + r.values.filter((v) => v != null).length, 0);
  const total = chart.rows.length * chart.columns.length;

  return (
    <Card
      title="Size chart"
      action={
        <div className="flex items-center gap-2">
          <span className="hidden text-[11px] text-muted-foreground sm:inline">Shoppers see first:</span>
          <div role="radiogroup" aria-label="Unit shoppers see first" className="flex rounded-lg border border-border text-xs">
            {(["in", "cm"] as const).map((u) => (
              <button key={u} type="button" role="radio" aria-checked={chart.unit === u} disabled={!canEdit} onClick={() => setChart(rebase(chart, u))}
                className={`min-h-9 px-3 first:rounded-l-lg last:rounded-r-lg ${chart.unit === u ? "bg-foreground text-background" : ""}`}>
                {UNIT_LABEL[u]}
              </button>
            ))}
          </div>
        </div>
      }
    >
      <fieldset disabled={!canEdit}>
        <p className="mb-3 text-xs text-muted-foreground">
          Type each measurement in <b>inches or cm</b> — the other box fills itself (1 in = 2.54 cm). Shoppers can switch between both. <span className="tabular-nums">{filled}/{total}</span> filled.
        </p>

        {/* Measurement names */}
        <div className="mb-3">
          <p className="mb-1.5 text-xs font-medium text-muted-foreground">Measurements</p>
          <div className="flex flex-wrap gap-2">
            {chart.columns.map((c, j) => (
              <div key={j} className="flex items-center rounded-lg border border-border bg-background pr-1 focus-within:border-foreground">
                <input value={c} aria-label={`Measurement ${j + 1} name`} onChange={(e) => setCol(j, e.target.value)} className="min-h-9 w-28 rounded-lg bg-transparent px-2.5 text-base outline-none sm:text-sm" />
                {chart.columns.length > 1 && (
                  <button type="button" aria-label={`Remove ${c || "measurement"}`} onClick={() => removeCol(j)} className="grid h-8 w-8 place-items-center rounded-md text-muted-foreground hover:bg-muted"><X className="h-3.5 w-3.5" /></button>
                )}
              </div>
            ))}
            {chart.columns.length < 8 && <button type="button" onClick={addCol} className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-dashed border-border px-3 text-xs hover:bg-muted"><Plus className="h-3.5 w-3.5" /> Measurement</button>}
          </div>
        </div>

        {/* Phones: one card per size */}
        <div className="space-y-3 md:hidden">
          {chart.rows.map((r, i) => (
            <div key={i} className="rounded-xl border border-border p-3">
              <div className="flex items-center gap-2">
                <input value={r.size} aria-label="Size name" placeholder="Size" onChange={(e) => setSize(i, e.target.value)} className={`${inputCls} w-24 font-semibold`} />
                <span className="flex-1" />
                <button type="button" aria-label={`Remove size ${r.size}`} onClick={() => removeRow(i)} className="grid h-10 w-10 place-items-center rounded-lg text-muted-foreground hover:bg-muted"><Trash2 className="h-4 w-4" /></button>
              </div>
              <div className="mt-2 space-y-2">
                {chart.columns.map((c, j) => (
                  <div key={j}>
                    <p className="mb-1 text-[11px] text-muted-foreground">{c || "—"}</p>
                    <MeasurePair label={`${r.size} ${c}`} value={r.values[j] ?? null} base={chart.unit} onChange={(v) => setCell(i, j, v)} disabled={!canEdit} />
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        {/* Tablets & laptops: table, inches above cm in each cell */}
        <div className="hidden overflow-x-auto md:block">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border text-left text-xs text-muted-foreground">
                <th className="pb-2 pr-2 font-medium">Size</th>
                {chart.columns.map((c, j) => <th key={j} className="min-w-[7.5rem] pb-2 pr-2 font-medium">{c || "—"}</th>)}
                <th className="w-10" />
              </tr>
            </thead>
            <tbody>
              {chart.rows.map((r, i) => (
                <tr key={i} className="border-b border-border/60 align-top last:border-b-0">
                  <td className="py-2 pr-2"><input value={r.size} aria-label="Size name" placeholder="Size" onChange={(e) => setSize(i, e.target.value)} className={`${inputCls} w-20 font-semibold`} /></td>
                  {chart.columns.map((c, j) => (
                    <td key={j} className="py-2 pr-2"><MeasurePair stacked label={`${r.size} ${c}`} value={r.values[j] ?? null} base={chart.unit} onChange={(v) => setCell(i, j, v)} disabled={!canEdit} /></td>
                  ))}
                  <td className="py-2"><button type="button" aria-label={`Remove size ${r.size}`} onClick={() => removeRow(i)} className="grid h-10 w-10 place-items-center rounded-lg text-muted-foreground hover:bg-muted"><Trash2 className="h-4 w-4" /></button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" className={btnGhost} onClick={addRow}><Plus className="h-4 w-4" /> Size</button>
          {missing.length > 0 && (
            <button type="button" className={btnGhost} onClick={() => setChart({ ...chart, rows: [...chart.rows, ...missing.map((size) => ({ size, values: chart.columns.map(() => null) }))] })}>
              <Plus className="h-4 w-4" /> Add {missing.join(", ")} from this product
            </button>
          )}
          <button type="button" className={btnGhost} onClick={() => { if (confirm("Remove the whole size chart?")) setChart(null); }}><Trash2 className="h-4 w-4" /> Remove chart</button>
        </div>
        <textarea value={chart.note ?? ""} onChange={(e) => setChart({ ...chart, note: e.target.value })} rows={2} maxLength={500} placeholder="Fit tip, e.g. Oversized fit — take your usual size." className={`${inputCls} mt-3`} />
      </fieldset>
    </Card>
  );
}
