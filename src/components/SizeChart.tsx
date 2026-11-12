import { useState } from "react";
import { Ruler, X } from "lucide-react";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { findRow, formatMeasure, parseSizeChart, UNIT_LABEL, type SizeUnit } from "@/lib/sizeChart";

type ChartSize = { id: string; title: string; available: boolean };

const other = (u: SizeUnit): SizeUnit => (u === "in" ? "cm" : "in");

/**
 * "Size chart" link beside the size heading. Opens a sheet with the same size buttons as the
 * product page: tap one to see its measurements big (inches or cm), then select it.
 */
export function SizeChartButton({ raw, sizes = [], selected, onPick }: {
  raw: unknown;
  sizes?: ChartSize[];
  selected?: string | undefined;
  onPick?: ((id: string) => void) | undefined;
}) {
  const chart = parseSizeChart(raw);
  const [open, setOpen] = useState(false);
  const [unit, setUnit] = useState<SizeUnit | null>(null);
  const [focus, setFocus] = useState<string | null>(null);
  if (!chart) return null;

  const shown: SizeUnit = unit ?? chart.unit;
  // Size buttons: the product's own sizes when they match the chart, otherwise the chart's rows.
  const linked = sizes.length > 0 && sizes.some((sz) => findRow(chart, sz.title) >= 0);
  const buttons: ChartSize[] = linked ? sizes : chart.rows.filter((r) => r.size.trim()).map((r) => ({ id: r.size, title: r.size, available: true }));
  const current = focus ?? selected ?? buttons.find((b) => b.available)?.title ?? buttons[0]?.title ?? null;
  const rowIdx = findRow(chart, current);
  const row = rowIdx >= 0 ? chart.rows[rowIdx] : null;
  const pick = linked && onPick ? buttons.find((b) => b.title === current && b.available) : undefined;
  const focusRow = (i: number) => {
    const r = chart.rows[i];
    if (!r) return;
    setFocus(linked ? (buttons.find((b) => findRow(chart, b.title) === i)?.title ?? r.size) : r.size);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => { setFocus(null); setOpen(true); }}
        className="zk-label inline-flex min-h-9 items-center gap-1.5 text-[11px] text-foreground underline decoration-border underline-offset-4 hover:decoration-foreground"
      >
        <Ruler className="h-3.5 w-3.5" /> Size chart
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[calc(100dvh-1.5rem)] w-[calc(100%-1.5rem)] max-w-2xl grid-cols-[minmax(0,1fr)] gap-0 overflow-y-auto overflow-x-hidden rounded-2xl p-0 [&>button:last-child]:hidden">
          <DialogHeader className="sticky top-0 z-10 flex-row items-center gap-2 space-y-0 border-b border-border bg-background py-2.5 pl-4 pr-2 text-left sm:gap-3 sm:pl-6 sm:pr-3">
            <DialogTitle className="zk-display min-w-0 flex-1 truncate text-xl sm:text-2xl">Size chart</DialogTitle>
            <div role="radiogroup" aria-label="Units" className="flex shrink-0 rounded-full border border-border p-0.5 text-xs">
              {(["in", "cm"] as const).map((u) => (
                <button
                  key={u} type="button" role="radio" aria-checked={shown === u} onClick={() => setUnit(u)}
                  className={`min-h-8 rounded-full px-3.5 transition-colors sm:px-4 ${shown === u ? "bg-foreground text-background" : "text-muted-foreground hover:text-foreground"}`}
                >
                  {UNIT_LABEL[u]}
                </button>
              ))}
            </div>
            <DialogClose className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground" aria-label="Close size chart">
              <X className="h-4 w-4" />
            </DialogClose>
          </DialogHeader>
          <DialogDescription className="sr-only">Garment measurements for each size, in inches or centimetres.</DialogDescription>

          <div className="min-w-0 space-y-5 px-4 py-4 sm:px-6 sm:py-5">
            <div>
              <p className="zk-label text-[11px] text-muted-foreground">Choose a size</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {buttons.map((b) => (
                  <button
                    key={b.id} type="button" onClick={() => setFocus(b.title)} aria-pressed={current === b.title}
                    title={b.available ? undefined : "Sold out"}
                    className={`min-h-11 min-w-12 rounded-lg border px-4 py-2 text-sm transition-colors active:opacity-80 ${current === b.title ? "border-foreground bg-foreground text-background" : "border-border hover:border-foreground/50"} ${b.available ? "" : "line-through opacity-50"}`}
                  >
                    {b.title}
                  </button>
                ))}
              </div>
            </div>

            {row ? (
              <div className="rounded-xl border border-border bg-muted/40 p-3 sm:p-4" aria-live="polite">
                <p className="text-xs text-muted-foreground">Size <b className="text-foreground">{row.size}</b> measures</p>
                <dl className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
                  {chart.columns.map((c, j) => {
                    const v = row.values[j];
                    return (
                      <div key={j} className="min-w-0 rounded-lg bg-background px-3 py-2.5">
                        <dt className="truncate text-[11px] text-muted-foreground">{c}</dt>
                        <dd className="mt-0.5 text-lg font-bold tabular-nums leading-tight sm:text-xl">
                          {v == null ? "—" : <>{formatMeasure(v, chart.unit, shown)}<span className="ml-0.5 text-xs font-medium text-muted-foreground">{shown}</span></>}
                        </dd>
                        {v != null && <p className="text-[10px] tabular-nums text-muted-foreground">{formatMeasure(v, chart.unit, other(shown))} {other(shown)}</p>}
                      </div>
                    );
                  })}
                </dl>
              </div>
            ) : current && (
              <p className="rounded-xl bg-muted px-3 py-2.5 text-xs text-muted-foreground">No measurements for {current} yet.</p>
            )}

            <div className="-mx-4 overflow-x-auto sm:mx-0 sm:rounded-xl sm:border sm:border-border">
              <table className="w-full min-w-max border-collapse text-sm">
                <caption className="sr-only">All sizes in {shown === "in" ? "inches" : "centimetres"}</caption>
                <thead>
                  <tr className="border-y border-border bg-muted text-left text-xs text-muted-foreground sm:border-t-0">
                    <th scope="col" className="sticky left-0 z-[1] bg-muted px-4 py-2.5 font-medium">Size</th>
                    {chart.columns.map((c, j) => <th key={j} scope="col" className="px-3 py-2.5 text-right font-medium">{c} <span className="font-normal">({shown})</span></th>)}
                  </tr>
                </thead>
                <tbody>
                  {chart.rows.map((r, i) => {
                    const on = i === rowIdx;
                    return (
                      <tr key={i} onClick={() => focusRow(i)} className={`cursor-pointer border-b border-border/60 last:border-b-0 ${on ? "bg-foreground text-background" : "hover:bg-muted/50"}`}>
                        <th scope="row" className={`sticky left-0 z-[1] px-4 py-3 text-left font-semibold ${on ? "bg-foreground" : "bg-background"}`}>{r.size}</th>
                        {chart.columns.map((_, j) => <td key={j} className="px-3 py-3 text-right tabular-nums">{r.values[j] == null ? "—" : formatMeasure(r.values[j], chart.unit, shown)}</td>)}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {chart.note && <p className="rounded-lg bg-muted p-3 text-xs leading-5 text-muted-foreground">{chart.note}</p>}
            <p className="text-[11px] text-muted-foreground">Garment measurements, laid flat. 1 inch = 2.54 cm.</p>
          </div>

          {pick && onPick && (
            <div className="sticky bottom-0 border-t border-border bg-background px-4 py-3 sm:px-6">
              <button
                type="button" onClick={() => { onPick(pick.id); setOpen(false); }}
                className="zk-label flex min-h-12 w-full items-center justify-center rounded-full bg-foreground text-xs text-background active:opacity-80"
              >
                {selected === pick.title ? `Keep size ${pick.title}` : `Select size ${pick.title}`}
              </button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
