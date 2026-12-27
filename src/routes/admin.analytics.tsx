import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { FileSpreadsheet, Loader2 } from "lucide-react";
import { getAnalytics } from "@/lib/admin/core.functions";
import { Card, PageHeader, Spinner, Stat, btnGhost, inputCls, inr, useAction } from "@/components/admin/ui";
import { PERIODS, spanLabel, spanOf, type Period } from "@/lib/period";
import { SalesChart } from "@/components/admin/SalesChart";
import { VisitorStats } from "@/components/admin/VisitorStats";

export const Route = createFileRoute("/admin/analytics")({ component: Analytics });

const orders = (n: number) => `${n} order${n === 1 ? "" : "s"}`;

function Change({ v }: { v: number | null }) {
  if (v === null) return <span>no earlier data</span>;
  const up = v >= 0;
  return <span className={up ? "text-emerald-700 dark:text-emerald-300" : "text-destructive"}>{up ? "up" : "down"} {Math.abs(v).toFixed(0)}% on the time before</span>;
}

/** Ranked list with a proportional bar; the value is always printed, so the bar is only a cue. */
function Ranked({ rows, value }: { rows: Array<{ name: string; v: number; note?: string }>; value: (n: number) => string }) {
  const max = Math.max(...rows.map((r) => r.v), 1);
  if (!rows.length) return <p className="text-sm text-muted-foreground">No data for this period.</p>;
  return (
    <ul className="space-y-2.5">
      {rows.map((r) => (
        <li key={r.name} className="text-sm">
          <div className="flex justify-between gap-3"><span className="min-w-0 truncate">{r.name}</span><span className="shrink-0 font-medium tabular-nums">{value(r.v)}{r.note && <span className="ml-1 text-xs font-normal text-muted-foreground">{r.note}</span>}</span></div>
          <div className="mt-1 h-1.5 rounded-full bg-muted"><div className="h-1.5 rounded-full bg-foreground" style={{ width: `${(r.v / max) * 100}%` }} /></div>
        </li>
      ))}
    </ul>
  );
}

function Analytics() {
  const [period, setPeriod] = useState<Period>("30");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const { busy, run } = useAction();
  const span = spanOf(period, { from: from || null, to: to || null });
  const q = useQuery({ queryKey: ["admin-analytics", span.from, span.to], queryFn: () => getAnalytics({ data: span }), placeholderData: keepPreviousData });
  const a = q.data, label = spanLabel(span);
  const excel = () => a && run("x", async () => {
    const [{ makeXlsx }, { save }] = await Promise.all([import("@/lib/export/xlsx"), import("@/lib/export/pdf")]);
    const two = (name: string, h: string, rows: Array<{ name: string; v: number }>, money = true) => ({ name, head: [h, money ? "Sales" : "Number"], widths: [34, 16], rows: rows.map((r) => [r.name, r.v]), ...(money ? { money: [1] } : {}) });
    save(makeXlsx([
      { name: "Overview", head: ["ZANKYO report", label], widths: [30, 26], money: [1], rows: [["Total sales", a.sales], ["Orders", String(a.orders)], ["Each order", a.aov], ["Customers", String(a.customers.total)], ["Came back", String(a.customers.returning)], ["Discounts given", a.discountsGiven], ["Refunded", a.refunded], ["Cancelled orders", String(a.cancelled)], ["Left at checkout", String(a.abandoned)]] },
      { name: "Products", head: ["Product", "Pieces", "Sales"], widths: [40, 10, 16], money: [2], rows: a.topProducts.map((p) => [p.title, p.qty, p.revenue]) },
      two(a.monthly ? "By month" : "By day", "Date", a.chart.map((c) => ({ name: c.date, v: c.sales }))),
      two("Collections", "Collection", a.byCategory.map((c) => ({ name: c.name, v: c.sales }))), two("Sizes", "Size", a.bySize, false), two("Cities", "City", a.byCity), two("States", "State", a.byState),
      two("Payment", "Method", a.byPayment.map((c) => ({ name: c.name, v: c.sales }))), two("Codes", "Code", a.byDiscount.map((c) => ({ name: c.name, v: c.sales }))), two("Partners", "Partner", a.byAffiliate.map((c) => ({ name: c.name, v: c.sales }))),
    ]), `ZANKYO report ${label.replace(/[^\w ]+/g, "")}.xlsx`, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
  }, "Excel file saved");
  return (
    <div>
      <PageHeader title="Numbers" subtitle="Paid and cash-on-delivery orders that weren't cancelled or refunded." action={<button type="button" disabled={!a || !!busy} onClick={() => void excel()} className={btnGhost}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileSpreadsheet className="h-4 w-4" />} Excel</button>} />
      <div className="mb-5 flex flex-wrap items-center gap-2">
        <select aria-label="Time" value={period} onChange={(e) => setPeriod(e.target.value as Period)} className={`${inputCls} !w-52`}>{PERIODS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
        {period === "custom" && <><input type="date" aria-label="From" value={from} onChange={(e) => setFrom(e.target.value)} className={`${inputCls} !w-40`} /><input type="date" aria-label="To" value={to} onChange={(e) => setTo(e.target.value)} className={`${inputCls} !w-40`} /></>}
        <span className="text-sm text-muted-foreground">{label}</span>
      </div>
      {q.isError ? <p role="alert">Couldn't load the numbers. Please try again.</p> : !a ? <Spinner /> : (
        <div className={`space-y-4 transition-opacity ${q.isPlaceholderData ? "opacity-50" : ""}`}>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Stat label="Total sales" value={inr(a.sales)} sub={<Change v={a.salesChange} />} />
            <Stat label="Orders" value={a.orders} sub={<Change v={a.ordersChange} />} />
            <Stat label="Each order" value={inr(a.aov)} />
            <Stat label="Customers" value={a.customers.total} sub={`${a.customers.returning} came back, ${a.customers.new} new`} />
          </div>
          <Card title={a.monthly ? "Sales by month" : "Sales by day"}><SalesChart data={a.chart} height={260} /></Card>
          <div className="grid gap-4 lg:grid-cols-2">
            <Card title="Best products"><Ranked rows={a.topProducts.slice(0, 10).map((p) => ({ name: p.title, v: p.revenue, note: `${p.qty} sold` }))} value={inr} /></Card>
            <Card title="Collections"><Ranked rows={a.byCategory.map((c) => ({ name: c.name, v: c.sales }))} value={inr} /></Card>
            <Card title="Cities"><Ranked rows={a.byCity.slice(0, 10)} value={inr} /></Card>
            <Card title="States"><Ranked rows={a.byState.slice(0, 10)} value={inr} /></Card>
            <Card title="Sizes sold"><Ranked rows={a.bySize} value={(n) => `${n} piece${n === 1 ? "" : "s"}`} /></Card>
            <Card title="When people order"><Ranked rows={a.byWeekday} value={orders} /><h3 className="mb-2 mt-5 text-sm font-bold">Time of day</h3><Ranked rows={a.byHour} value={orders} /></Card>
            <Card title="Payment methods"><Ranked rows={a.byPayment.map((c) => ({ name: c.name, v: c.sales, note: orders(c.orders) }))} value={inr} /></Card>
            <Card title="Discount codes"><Ranked rows={a.byDiscount.map((c) => ({ name: c.name, v: c.orders, note: inr(c.sales) }))} value={orders} /></Card>
            <Card title="Partner sales"><Ranked rows={a.byAffiliate.map((c) => ({ name: c.name, v: c.sales, note: orders(c.orders) }))} value={inr} /></Card>
            <Card title="Other numbers">
              <dl className="space-y-2 text-sm">
                {([["Discounts given", inr(a.discountsGiven)], ["Refunded", inr(a.refunded)], ["Cancelled orders", a.cancelled], ["Left at checkout", a.abandoned]] as const).map(([k, v]) => (
                  <div key={k} className="flex justify-between"><dt className="text-muted-foreground">{k}</dt><dd className="font-medium">{v}</dd></div>
                ))}
              </dl>
            </Card>
          </div>
        </div>
      )}
      <div className="mt-8"><VisitorStats /></div>
    </div>
  );
}
