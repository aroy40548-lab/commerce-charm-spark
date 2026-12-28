import { useEffect, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { FileSpreadsheet, Loader2, Plus, Printer } from "lucide-react";
import { toast } from "sonner";
import { CourierPick } from "@/components/admin/CourierPick";
import { ManyBar, manyBtn } from "@/components/admin/ManyBar";
import { OrderTable, type OrderRow } from "@/components/admin/OrderTable";
import { adminOrdersFull, listOrders, orderAction } from "@/lib/admin/orders.functions";
import { COURIERS, stepOf } from "@/lib/orderSteps";
import { PERIODS, spanOf, type Period } from "@/lib/period";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Empty, Field, PageHeader, Spinner, Tabs, btn, btnGhost, inputCls, useCanEdit } from "@/components/admin/ui";

const VIEWS = [["all", "All"], ["unfulfilled", "To pack and ship"], ["shipped", "Shipped"], ["delivered", "Delivered"], ["cod", "COD"], ["drafts", "Created in admin"], ["cancelled", "Cancelled"], ["refunded", "Refunded"]] as const;
type View = (typeof VIEWS)[number][0];
type Act = NonNullable<Parameters<typeof orderAction>[0]>["data"];

export const Route = createFileRoute("/admin/orders/")({
  validateSearch: (s: Record<string, unknown>): { view?: View | undefined } => ({ view: VIEWS.some(([v]) => v === s["view"]) ? (s["view"] as View) : undefined }),
  component: Orders,
});

function Orders() {
  const { view = "all" } = Route.useSearch();
  const navigate = useNavigate({ from: "/admin/orders/" });
  const qc = useQueryClient();
  const canEdit = useCanEdit("orders");
  const [q, setQ] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const [pay, setPay] = useState<"all" | "online" | "cod" | "due" | "other">("all");
  const [sort, setSort] = useState<"new" | "old" | "high" | "low">("new");
  const [period, setPeriod] = useState<Period>("all");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [picked, setPicked] = useState<Map<string, OrderRow>>(new Map());
  const [busy, setBusy] = useState("");
  const [ship, setShip] = useState(false);
  useEffect(() => { const t = window.setTimeout(() => { setSearch(q.trim()); setPage(0); }, 300); return () => window.clearTimeout(t); }, [q]);
  const span = spanOf(period, { from: from || null, to: to || null });
  const res = useQuery({ queryKey: ["admin-orders", view, search, page, pay, sort, span.from, span.to], queryFn: () => listOrders({ data: { view, q: search, page, pay, sort, from: span.from, to: span.to } }), placeholderData: keepPreviousData });
  const rows = res.data?.rows ?? [], list = [...picked.values()], first = <T,>(f: (v: T) => void) => (v: T) => { setPage(0); f(v); };
  const pick = (ids: string[], on: boolean) => setPicked((cur) => { const n = new Map(cur); for (const id of ids) { const r = rows.find((x) => x.id === id); if (on && r) n.set(id, r); else if (!on) n.delete(id); } return n; });
  const at = (n: number) => list.filter((o) => stepOf(o) === n);

  /** The same step for each order, one after the other, so every customer is told and one failure doesn't stop the rest. */
  const each = async (todo: OrderRow[], make: (o: OrderRow) => Act, done: string) => {
    let good = 0; const bad: string[] = [];
    for (const o of todo) {
      setBusy(`${good + bad.length + 1} of ${todo.length}`);
      try { await orderAction({ data: make(o) }); good++; } catch (e) { bad.push(`ZK${o.order_number}: ${e instanceof Error ? e.message : "failed"}`); }
    }
    setBusy("");
    await Promise.all(["admin-orders", "admin-order", "admin-dashboard", "admin-to-ship", "admin-payments"].map((k) => qc.invalidateQueries({ queryKey: [k] })));
    if (good) toast.success(`${good} ${done}`);
    if (bad.length) toast.error(bad.slice(0, 3).join(". "));
    setPicked(new Map());
  };
  const excel = async () => {
    setBusy("Excel");
    try {
      const full = await adminOrdersFull({ data: { ids: list.map((o) => o.id).slice(0, 200) } });
      const [{ makeXlsx }, { save }] = await Promise.all([import("@/lib/export/xlsx"), import("@/lib/export/pdf")]);
      const d = (s: string | null) => (s ? new Date(s) : null);
      save(makeXlsx([{ name: "Orders", widths: [11, 19, 13, 22, 15, 28, 46, 46, 9, 13, 13, 13, 15, 19, 16, 18, 19, 19, 30], money: [9, 10, 11, 12],
        head: ["Order", "Ordered on", "Status", "Customer", "Phone", "Email", "Address", "Bought", "Pieces", "Price of pieces", "Discount", "Shipping", "Total", "Method", "Paid", "Tracking no.", "Shipped on", "Delivered on", "Note"],
        rows: full.map((o) => { const a = (o.shipping_address ?? {}) as Record<string, string | null>; return [`ZK${o.order_number}`, d(o.created_at), o.status, o.customer_name, o.phone, o.email, [a["address1"], a["address2"], a["city"], a["state"], a["pincode"]].filter(Boolean).join(", "), o.order_items.map((i) => `${i.title} (${i.variant_title}) x ${i.quantity}`).join("; "), o.order_items.reduce((n, i) => n + i.quantity, 0), Number(o.subtotal), -Number(o.discount) || 0, Number(o.shipping), Number(o.total), o.payment_method, o.paid_at ? "Yes" : "No", o.awb_code, d(o.shipped_at), d(o.delivered_at), o.customer_note]; }) }]), "ZANKYO orders.xlsx", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    } catch (e) { toast.error(e instanceof Error ? e.message : "Couldn't make the file"); }
    setBusy("");
  };

  return (
    <div className={list.length ? "pb-28" : ""}>
      <PageHeader title="Orders" subtitle="Tap an order to open it, or tick several and do the same step for all." action={canEdit && <Link to="/admin/orders/new" className={btn}><Plus className="h-4 w-4" /> Create order</Link>} />
      <Tabs value={view} onChange={(v) => { setPage(0); void navigate({ search: { view: v === "all" ? undefined : v } }); }} options={VIEWS.map(([v, l]) => [v, l])} />
      <div className="mb-3 grid grid-cols-2 gap-2 lg:grid-cols-[minmax(0,1fr)_150px_170px_160px]">
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Order no., name, email or phone" aria-label="Search orders" className={`${inputCls} col-span-2 lg:col-span-1`} />
        <select aria-label="Payment" value={pay} onChange={(e) => first(setPay)(e.target.value as typeof pay)} className={inputCls}><option value="all">Any payment</option><option value="online">Paid online</option><option value="cod">Cash on delivery</option><option value="due">Cash to collect</option><option value="other">Gift card, by hand</option></select>
        <select aria-label="Time" value={period} onChange={(e) => first(setPeriod)(e.target.value as Period)} className={inputCls}>{PERIODS.map(([v, l]) => <option key={v} value={v}>{v === "all" ? "Any time" : l}</option>)}</select>
        <select aria-label="Sort" value={sort} onChange={(e) => first(setSort)(e.target.value as typeof sort)} className={`${inputCls} col-span-2 lg:col-span-1`}><option value="new">Newest first</option><option value="old">Oldest first</option><option value="high">Biggest first</option><option value="low">Smallest first</option></select>
        {period === "custom" && <><input type="date" aria-label="From" value={from} onChange={(e) => first(setFrom)(e.target.value)} className={inputCls} /><input type="date" aria-label="To" value={to} onChange={(e) => first(setTo)(e.target.value)} className={inputCls} /></>}
      </div>
      {res.isLoading ? <Spinner /> : res.isError ? <Empty>Couldn't load the orders. Please try again.</Empty> : !rows.length ? <Empty>No orders match.</Empty> : (
        <div className={`overflow-x-auto transition-opacity ${res.isPlaceholderData ? "opacity-50" : ""}`}><OrderTable rows={rows} {...(canEdit ? { picked: new Set(picked.keys()), onPick: pick } : {})} /></div>
      )}
      {res.data && res.data.count > 50 && (
        <div className="mt-3 flex items-center justify-between text-sm">
          <button disabled={page === 0} onClick={() => setPage(page - 1)} className="min-h-10 underline disabled:opacity-40">Previous</button>
          <span className="text-muted-foreground">Page {page + 1} of {Math.ceil(res.data.count / 50)}, {res.data.count} orders</span>
          <button disabled={(page + 1) * 50 >= res.data.count} onClick={() => setPage(page + 1)} className="min-h-10 underline disabled:opacity-40">Next</button>
        </div>
      )}
      <ManyBar n={list.length} what={list.length === 1 ? "order" : "orders"} onClear={() => setPicked(new Map())}>
        {busy ? <span className="flex min-h-10 items-center gap-2 px-2 text-sm"><Loader2 className="h-4 w-4 animate-spin" /> {busy}</span> : <>
          {at(0).length > 0 && <button type="button" className={manyBtn} onClick={() => void each(at(0), (o) => ({ action: "packed", id: o.id }), "packed")}>Pack {at(0).length}</button>}
          {at(0).length + at(1).length > 0 && <button type="button" className={manyBtn} onClick={() => setShip(true)}>Ship {at(0).length + at(1).length}</button>}
          {at(2).length > 0 && <button type="button" className={manyBtn} onClick={() => void each(at(2), (o) => ({ action: "out_for_delivery", id: o.id }), "out for delivery")}>Out for delivery {at(2).length}</button>}
          {at(2).length + at(3).length > 0 && <button type="button" className={manyBtn} onClick={() => { if (confirm(`Mark ${at(2).length + at(3).length} orders as delivered? Cash on delivery counts as collected.`)) void each([...at(2), ...at(3)], (o) => ({ action: "deliver", id: o.id }), "delivered"); }}>Delivered {at(2).length + at(3).length}</button>}
          <Link to="/admin/orders/print" search={{ ids: list.map((o) => o.id).join() }} className={manyBtn}><Printer className="h-4 w-4" /> Packing slips</Link>
          <button type="button" className={manyBtn} onClick={() => void excel()}><FileSpreadsheet className="h-4 w-4" /> Excel</button>
        </>}
      </ManyBar>
      {ship && <ShipMany orders={[...at(0), ...at(1)]} onClose={() => setShip(false)} onShip={(courier, awb) => { setShip(false); void each([...at(0), ...at(1)], (o) => ({ action: "fulfill", id: o.id, courier, awb: awb[o.id] ?? "", url: "" }), "shipped"); }} />}
    </div>
  );
}

/** Courier once, tracking number for each. Scanners type into the field and jump to the next one with Enter. */
function ShipMany({ orders, onClose, onShip }: { orders: OrderRow[]; onClose: () => void; onShip: (courier: string, awb: Record<string, string>) => void }) {
  const [courier, setCourier] = useState(COURIERS[0]!);
  const [awb, setAwb] = useState<Record<string, string>>({});
  return (
    <Dialog open onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="max-h-[85svh] overflow-y-auto">
        <DialogTitle className="text-xl font-extrabold">Ship {orders.length} order{orders.length === 1 ? "" : "s"}</DialogTitle>
        <DialogDescription>Every customer is told, with their tracking number.</DialogDescription>
        <CourierPick label="Courier for all" value={courier} onChange={setCourier} />
        <ul className="space-y-2">{orders.map((o) => <li key={o.id} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] items-center gap-3 text-sm"><span className="truncate"><b>ZK{o.order_number}</b> {o.customer_name}</span><input data-awb aria-label={`Tracking number of ZK${o.order_number}`} placeholder="Tracking number" value={awb[o.id] ?? ""} onChange={(e) => setAwb({ ...awb, [o.id]: e.target.value })} onKeyDown={(e) => { if (e.key !== "Enter") return; e.preventDefault(); const all = [...document.querySelectorAll<HTMLInputElement>("[data-awb]")]; all[all.indexOf(e.currentTarget) + 1]?.focus(); }} className={inputCls} /></li>)}</ul>
        <div className="flex gap-2"><button type="button" disabled={!courier.trim()} className={btn} onClick={() => onShip(courier.trim(), awb)}>Mark as shipped</button><button type="button" className={btnGhost} onClick={onClose}>Back</button></div>
      </DialogContent>
    </Dialog>
  );
}
