import { useState } from "react";
import { COURIERS } from "@/lib/orderSteps";
import { Field, inputCls } from "./ui";

/** The courier of a parcel: a full list, and "Other" for a name that isn't in it. */
export function CourierPick({ value, onChange, label = "Courier" }: { value: string; onChange: (name: string) => void; label?: string }) {
  const [other, setOther] = useState(false), own = !COURIERS.includes(value) && (other || !!value);
  return (
    <div className="space-y-2">
      <Field label={label}>
        <select value={own ? "other" : value} onChange={(e) => { const o = e.target.value === "other"; setOther(o); onChange(o ? "" : e.target.value); }} className={inputCls}>
          {COURIERS.map((c) => <option key={c} value={c}>{c}</option>)}
          <option value="other">Other</option>
        </select>
      </Field>
      {own && <Field label="Name of the courier"><input required autoFocus maxLength={60} value={value} onChange={(e) => onChange(e.target.value)} className={inputCls} /></Field>}
    </div>
  );
}
