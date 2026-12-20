import { useId, useState } from "react";
import type { Variant } from "@/lib/catalog";
import { formatMeasure, type SizeChart } from "@/lib/sizeChart";

/** Sizes with what is left, and the size guide right next to them. The chosen size is marked in the guide too. */
export function SizePicker({ label, sizes, value, onPick, chart, shake }: { label: string; sizes: Variant[]; value: string | null; onPick: (id: string) => void; chart: SizeChart | null; /** Changes when someone tries to buy without a size. */ shake: number }) {
  const [open, setOpen] = useState(false);
  const [unit, setUnit] = useState<"in" | "cm">(chart?.unit === "cm" ? "cm" : "in");
  const guide = useId();
  const picked = sizes.find((v) => v.id === value);
  return (
    <div className="szp">
      <div className="szh">
        <b className="mono">{label}{picked && <span key={picked.id}>{picked.title}</span>}</b>
        {chart && <button type="button" className="sg" aria-expanded={open} aria-controls={guide} onClick={() => setOpen(!open)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 8h18v8H3zM7 8v4M11 8v3M15 8v4M19 8v3" /></svg>Size guide</button>}
      </div>
      <div className={`sizes ${shake ? "zm-no" : ""}`} key={shake} role="group" aria-label={label}>
        {sizes.map((v) => {
          const n = v.quantityAvailable;
          return <button type="button" key={v.id} className="sz" onClick={() => onPick(v.id)} aria-pressed={v.id === value} disabled={!v.availableForSale}><span>{v.title}</span>{!v.availableForSale ? <small>Sold out</small> : n <= 3 && <small>{n} left</small>}</button>;
        })}
      </div>
      {chart && (
        <div className="sgb" id={guide} data-open={open || undefined} inert={!open}>
          <div><div className="sgi">
            <div className="sgu" role="group" aria-label="Unit">{(["in", "cm"] as const).map((u) => <button key={u} type="button" aria-pressed={unit === u} onClick={() => setUnit(u)}>{u === "in" ? "Inches" : "cm"}</button>)}</div>
            <table><thead><tr><th scope="col">Size</th>{chart.columns.map((c) => <th scope="col" key={c}>{c}</th>)}</tr></thead>
              <tbody>{chart.rows.map((r) => <tr key={r.size} data-on={r.size === picked?.title || undefined}><th scope="row">{r.size}</th>{r.values.map((v, i) => <td key={i}>{formatMeasure(v, chart.unit, unit) || "–"}</td>)}</tr>)}</tbody></table>
            {chart.note && <p className="note">{chart.note}</p>}
          </div></div>
        </div>
      )}
    </div>
  );
}
