import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { FileSpreadsheet, FileText, Loader2 } from "lucide-react";
import { adminPayments } from "@/lib/admin/payments.functions";
import { pick, stageName, totals, type How, type Stage, type What } from "@/lib/payments";
import { PERIODS, spanLabel, spanOf, type Period } from "@/lib/period";
import { Empty, Field, PageHeader, Spinner, Stat, btn, btnGhost, dateTime, inputCls, useAction } from "@/components/admin/ui";

export const Route = createFileRoute("/admin/payments")({ component: Payments });

const money = (n: number) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2, minimumFractionDigits: 0 }).format(n);
const TONE = { Received: "text-emerald-700 dark:text-emerald-300", "To collect": "text-amber-700 dark:text-amber-300", Refund: "text-destructive", Cancelled: "text-muted-foreground" };

function Payments() {
  const [period, setPeriod] = useState<Period>("month");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [what, setWhat] = useState<What>("all");
  const [how, setHow] = useState<How>("all");
  const [stage, setStage] = useState<Stage>("all");
  const [show, setShow] = useState(100);
  const { busy, run } = useAction();
  const span = spanOf(period, { from: from || null, to: to || null });
  const waiting = period === "custom" && !from && !to;
  const q = useQuery({ queryKey: ["admin-payments", span.from, span.to], enabled: !waiting, queryFn: () => adminPayments({ data: span }) });
  const rows = pick(q.data?.rows ?? [], what, how, stage), t = totals(rows), label = spanLabel(span);
  const make = (kind: "excel" | "pdf") => run(kind, async () => {
    const r = await import("@/lib/export/paymentsReport");
    if (kind === "excel") r.paymentsExcel(rows, label); else await r.paymentsPdf(rows, label);
  }, kind === "excel" ? "Excel file saved" : "PDF saved");
  const off = !q.data || !!busy || !rows.length;

  return (
    <div>
      <PageHeader title="Payments" subtitle="Money that came in, cash still with the courier, and refunds." action={
        <>
          <button type="button" disabled={off} onClick={() => void make("excel")} className={btn}>{busy === "excel" ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileSpreadsheet className="h-4 w-4" />} Excel</button>
          <button type="button" disabled={off} onClick={() => void make("pdf")} className={btnGhost}>{busy === "pdf" ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileText className="h-4 w-4" />} PDF</button>
        </>
      } />
      <div className="mb-4 grid gap-3 rounded-xl border border-border bg-background p-4 sm:grid-cols-2 lg:grid-cols-5">
        <Field label="Time"><select value={period} onChange={(e) => { setPeriod(e.target.value as Period); setShow(100); }} className={inputCls}>{PERIODS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Field>
        {period === "custom" && <Field label="From"><input type="date" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} className={inputCls} /></Field>}
        {period === "custom" && <Field label="To"><input type="date" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} className={inputCls} /></Field>}
        <Field label="What"><select value={what} onChange={(e) => setWhat(e.target.value as What)} className={inputCls}><option value="all">Everything</option><option value="received">Received</option><option value="collect">Cash to collect</option><option value="refunds">Refunds</option><option value="cancelled">Cancelled</option></select></Field>
        <Field label="Method"><select value={how} onChange={(e) => setHow(e.target.value as How)} className={inputCls}><option value="all">All methods</option><option value="online">Online</option><option value="cod">Cash on delivery</option><option value="other">Gift card or by hand</option></select></Field>
        <Field label="Order"><select value={stage} onChange={(e) => setStage(e.target.value as Stage)} className={inputCls}><option value="all">Any status</option><option value="toship">To ship</option><option value="shipped">Shipped</option><option value="delivered">Delivered</option><option value="cancelled">Cancelled</option><option value="refunded">Returned or refunded</option></select></Field>
      </div>
      <p className="mb-3 text-sm text-muted-foreground"><b className="text-foreground">{label}</b>. Excel and PDF hold exactly these {rows.length} lines, with the customer, address, pieces and every date.</p>
      {waiting ? <Empty>Choose a first or last day.</Empty> : q.isLoading ? <Spinner /> : q.isError ? <Empty>Couldn't load the payments. Please try again.</Empty> : (
        <>
          {q.data?.cut && <p role="alert" className="mb-3 text-sm text-destructive">This is a very long time span, so the oldest lines are left out. Choose a shorter one.</p>}
          <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Stat label="Received" value={money(t.received)} sub={t.methods.map(([m, v]) => `${m}: ${money(v)}`).join(", ")} />
            <Stat label="Refunded" value={money(t.refunded)} />
            <Stat label="Net" value={money(t.net)} />
            <Stat label="Cash still to collect" value={money(t.collect)} />
            {t.meals > 0 && <Stat label={`For ${Math.round(t.meals / 10)} meals`} value={money(t.meals)} />}
          </div>
          {!rows.length ? <Empty>No payments in this time.</Empty> : (
            <div className="overflow-x-auto rounded-xl border border-border bg-background">
              <table className="w-full text-sm">
                <thead className="bg-muted/50 text-left text-xs text-muted-foreground"><tr><th className="px-4 py-2.5">Date</th><th className="px-4 py-2.5">Type</th><th className="px-4 py-2.5">Order</th><th className="hidden px-4 py-2.5 sm:table-cell">Customer</th><th className="hidden px-4 py-2.5 md:table-cell">Method</th><th className="hidden px-4 py-2.5 lg:table-cell">Order status</th><th className="px-4 py-2.5 text-right">Amount</th></tr></thead>
                <tbody className="divide-y divide-border">
                  {rows.slice(0, show).map((r, i) => (
                    <tr key={`${r.what}${r.type}${i}`}>
                      <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">{dateTime(r.at)}</td>
                      <td className={`whitespace-nowrap px-4 py-3 font-medium ${TONE[r.type]}`}>{r.type}</td>
                      <td className="whitespace-nowrap px-4 py-3 font-semibold">{r.orderId ? <Link to="/admin/orders/$id" params={{ id: r.orderId }} className="underline underline-offset-2">{r.what}</Link> : r.what}</td>
                      <td className="hidden max-w-44 px-4 py-3 sm:table-cell"><span className="block truncate">{r.customer || r.email}</span><span className="block truncate text-xs text-muted-foreground">{r.phone}</span></td>
                      <td className="hidden px-4 py-3 text-muted-foreground md:table-cell">{r.method}</td>
                      <td className="hidden px-4 py-3 text-xs text-muted-foreground lg:table-cell">{stageName(r.status)}{r.deliveredAt ? `, ${dateTime(r.deliveredAt)}` : ""}</td>
                      <td className="whitespace-nowrap px-4 py-3 text-right font-semibold tabular-nums">{money(r.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {rows.length > show && <button type="button" onClick={() => setShow(show + 200)} className={`${btnGhost} mt-3`}>Show more ({rows.length - show} left)</button>}
        </>
      )}
    </div>
  );
}
