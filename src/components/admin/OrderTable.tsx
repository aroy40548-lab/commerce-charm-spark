import { useState } from "react";
import { OrderPeek } from "@/components/admin/OrderPeek";
import { Whereabouts, dateTime, inr } from "@/components/admin/ui";

type Row = { id: string; order_number: number; created_at: string; customer_name: string; email: string; total: number; status: string; payment_method: string; paid_at: string | null; tracking_status: string | null; city?: string; bought?: string };
const DUE = ["confirmed", "shipped", "delivered"];

/** Orders as a list; a tap opens the order from the side, so the list stays where it is. */
export type OrderRow = Row;
export function OrderTable({ rows, small = false, picked, onPick }: { rows: Row[]; small?: boolean; picked?: Set<string>; onPick?: (ids: string[], on: boolean) => void }) {
  const [open, setOpen] = useState<string | null>(null);
  return (
    <>
      <table className="w-full text-[15px]">
        <thead className="text-left text-[13px] text-muted-foreground">
          <tr className="border-b border-border">{onPick && <th className="w-9 px-2"><input type="checkbox" className="h-4 w-4" aria-label="Select all orders" checked={rows.length > 0 && rows.every((r) => picked?.has(r.id))} onChange={(e) => onPick(rows.map((r) => r.id), e.target.checked)} /></th>}<th className="px-2 py-2.5 font-medium">Order</th><th className="px-2 py-2.5 font-medium">Customer</th>{!small && <th className="hidden px-2 py-2.5 font-medium md:table-cell">Bought</th>}<th className="px-2 py-2.5 font-medium">Where it is</th><th className="px-2 py-2.5 text-right font-medium">Total</th></tr>
        </thead>
        <tbody className="divide-y divide-border">
          {rows.map((o) => {
            const due = o.payment_method === "cod" && !o.paid_at && DUE.includes(o.status);
            return (
              <tr key={o.id} onClick={() => setOpen(o.id)} className={`cursor-pointer transition-colors hover:bg-muted ${picked?.has(o.id) ? "bg-muted" : ""}`}>
                {onPick && <td className="px-2" onClick={(e) => e.stopPropagation()}><input type="checkbox" className="h-4 w-4" aria-label={`Select ZK${o.order_number}`} checked={!!picked?.has(o.id)} onChange={(e) => onPick([o.id], e.target.checked)} /></td>}
                <td className="px-2 py-3"><button type="button" className="font-bold" aria-label={`Open order ZK${o.order_number}`}>ZK{o.order_number}</button><span className="block text-[13px] text-muted-foreground">{dateTime(o.created_at)}</span></td>
                <td className="max-w-40 px-2 py-3"><span className="block truncate">{o.customer_name || o.email}</span>{o.city && <span className="block truncate text-[13px] text-muted-foreground">{o.city}</span>}</td>
                {!small && <td className="hidden max-w-72 px-2 py-3 md:table-cell"><span className="line-clamp-2">{o.bought}</span></td>}
                <td className="px-2 py-3"><Whereabouts order={o} /></td>
                <td className="px-2 py-3 text-right font-bold tabular-nums">{inr(o.total)}<span className={`block text-[13px] ${due ? "text-amber-800 dark:text-amber-300" : "font-normal text-muted-foreground"}`}>{due ? "To collect" : o.payment_method === "cod" ? "Cash" : o.payment_method === "razorpay" ? "Online" : "Other"}</span></td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <OrderPeek id={open} onClose={() => setOpen(null)} />
    </>
  );
}
