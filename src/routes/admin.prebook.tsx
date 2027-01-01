import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { FileSpreadsheet, Loader2, Plus } from "lucide-react";
import { adminAddPrebook, adminCheckPrebook, adminPrebooks, adminRefundPrebook, adminRestPrebook, adminStagePrebook } from "@/lib/prebook.functions";
import { CANCEL_DAYS, PREBOOK_SIZES, cancelUntil, prebookTerms, STAGES, STAGE_WORD, bookingNo, type Stage } from "@/lib/prebook";
import { useContent } from "@/components/zk/content";
import { Card, Empty, Field, PageHeader, ReadOnlyNote, Spinner, StatusBadge, btn, btnGhost, inputCls, inr, useAction, useCanEdit } from "@/components/admin/ui";

export const Route = createFileRoute("/admin/prebook")({ component: Prebooks });

const when = (d: string | null) => (d ? new Date(d).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" }) : "");
const WORD: Record<string, string> = { paid: "Paid", refunded: "Refunded", refunding: "Refund running", pending: "Not paid" };

function Prebooks() {
  const q = useQuery({ queryKey: ["admin-prebooks"], queryFn: () => adminPrebooks(), refetchInterval: 30_000 });
  const canEdit = useCanEdit("orders"), { busy, run } = useAction();
  const [view, setView] = useState<"paid" | "pending" | "refunded">("paid"), [find, setFind] = useState(""), [from, setFrom] = useState(""), [to, setTo] = useState(""), [step, setStep] = useState<Stage | "">("");
  const [ship, setShip] = useState<{ id: string; link: string } | null>(null);
  const left = (o: { price: number; amount: number; rest_paid_at: string | null }) => (o.rest_paid_at ? 0 : o.price - o.amount);
  const all = useMemo(() => q.data ?? [], [q.data]), paid = all.filter((o) => o.status === "paid");
  const day = (d: string | null) => (d ? new Date(Date.parse(d) + 330 * 60_000).toISOString().slice(0, 10) : "");
  const rows = all.filter((o) => (view === "refunded" ? o.status === "refunded" || o.status === "refunding" : o.status === view)
    && (view !== "paid" || !step || o.stage === step)
    && (!find.trim() || `${bookingNo(o.id)} ${o.name} ${o.phone} ${o.email} ${o.size}`.toLowerCase().includes(find.trim().toLowerCase()))
    && (!from || day(o.paid_at ?? o.created_at) >= from) && (!to || day(o.paid_at ?? o.created_at) <= to));

  const { data: content } = useContent(), t = prebookTerms(content), byPrice = [...new Set(paid.map((o) => o.price))].sort((a, b) => a - b);
  const blank = { price: "", size: "32", name: "", phone: "", email: "", paid: "1000", how: "" };
  const [form, setForm] = useState<typeof blank | null>(null);
  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form && await run("add", () => adminAddPrebook({ data: { ...form, size: form.size as "32", paid: Number(form.paid), price: form.price ? Number(form.price) : undefined } }), "Booking added", ["admin-prebooks"])) setForm(null);
  };

  const excel = () => run("excel", async () => {
    const [{ makeXlsx }, { save }] = await Promise.all([import("@/lib/export/xlsx"), import("@/lib/export/pdf")]);
    const d = (s: string | null) => (s ? new Date(s) : null);
    save(makeXlsx([{ name: "Pre-bookings", widths: [12, 8, 24, 18, 30, 12, 12, 14, 20, 20, 24, 20, 14, 20, 20, 20, 30], money: [5, 6, 7], head: ["Booking", "Waist", "Name", "Mobile", "Email", "Price", "Paid", "Left to pay", "Booked", "Paid on", "Razorpay payment", "Refunded on", "Step", "Rest received", "Shipped", "Delivered", "Tracking"],
      rows: rows.map((o) => [bookingNo(o.id), o.size, o.name, o.phone, o.email, o.price, o.status === "pending" ? 0 : o.amount, o.status === "paid" ? left(o) : 0, d(o.created_at), d(o.paid_at), o.razorpay_payment_id ?? "", d(o.refunded_at), STAGE_WORD[o.stage as Stage] ?? o.stage, d(o.rest_paid_at), d(o.shipped_at), d(o.delivered_at), o.track_url ?? ""]) }]),
      `zankyo-prebook-${view}${from || to ? `-${from || "start"}-${to || "today"}` : ""}.xlsx`, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    return true;
  }, "Excel file saved");

  if (q.isLoading) return <Spinner />;
  if (q.isError) return <Empty>{q.error instanceof Error ? q.error.message : "Couldn't load the bookings."}</Empty>;
  return (
    <div>
      <PageHeader title="Pre-bookings" subtitle="ZANKYO Black Raw Denim. Price, opening time and texts: Edit store, Pre-book page." action={<>{canEdit && !form && <button type="button" onClick={() => setForm(blank)} className={btnGhost}><Plus className="h-4 w-4" /> Add booking</button>}<button type="button" disabled={!rows.length || !!busy} onClick={() => void excel()} className={btn}>{busy === "excel" ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileSpreadsheet className="h-4 w-4" />} Excel</button></>} />
      <ReadOnlyNote section="orders" />
      {form && <Card className="mb-4" title="Booking from Instagram, WhatsApp or cash">
        {t.early && <p className="mb-3 text-sm text-muted-foreground">Each booking you add takes one of the first {t.early.pairs} pairs, and the website shows one less. A refund gives it back.</p>}
        <form onSubmit={(e) => void add(e)} className="grid gap-3 sm:grid-cols-3">
          <Field label="Name"><input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className={inputCls} /></Field>
          <Field label="Mobile number"><input required type="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className={inputCls} /></Field>
          <Field label="Email (optional)" hint="Their Google email, so the booking shows in their account"><input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className={inputCls} /></Field>
          <Field label="Waist"><select value={form.size} onChange={(e) => setForm({ ...form, size: e.target.value })} className={inputCls}>{PREBOOK_SIZES.map((s) => <option key={s}>{s}</option>)}</select></Field>
          <Field label="Price"><select value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} className={inputCls}><option value="">Price of the next pair</option>{t.early && <option value={t.early.price}>{inr(t.early.price)}</option>}<option value={t.price}>{inr(t.price)}</option></select></Field>
          <Field label="Paid (₹)"><input required type="number" min={1} value={form.paid} onChange={(e) => setForm({ ...form, paid: e.target.value })} className={inputCls} /></Field>
          <Field label="How they paid"><input required value={form.how} onChange={(e) => setForm({ ...form, how: e.target.value })} placeholder="UPI, cash, Instagram" className={inputCls} /></Field>
          <div className="flex gap-2"><button disabled={!!busy} className={btn}>{busy === "add" && <Loader2 className="h-4 w-4 animate-spin" />} Add</button><button type="button" onClick={() => setForm(null)} className={btnGhost}>Cancel</button></div>
        </form>
      </Card>}
      <div className="mb-4 grid gap-4 lg:grid-cols-[1fr_2fr]">
        <Card title="Paid bookings"><p className="text-3xl font-extrabold">{paid.length}</p><p className="mt-1 text-sm text-muted-foreground">{inr(paid.reduce((s, o) => s + o.price - left(o), 0))} received, {inr(paid.reduce((s, o) => s + left(o), 0))} still to come</p>{t.early && <p className="mt-2 font-semibold" data-left>{Math.max(0, t.early.pairs - all.filter((o) => o.status === "paid" || o.status === "refunding").length)} of {t.early.pairs} left at {inr(t.early.price)}</p>}{byPrice.length > 0 && <p className="text-sm text-muted-foreground">{byPrice.map((p) => `${paid.filter((o) => o.price === p).length} at ${inr(p)}`).join(", ")}</p>}</Card>
        <Card title="Pairs not shipped yet, by waist"><ul className="grid grid-cols-3 gap-2 sm:grid-cols-6">{PREBOOK_SIZES.map((s) => <li key={s} className="rounded-lg border border-border p-2 text-center"><span className="text-sm text-muted-foreground">{s}</span><b className="block text-xl" data-size={s}>{paid.filter((o) => o.size === s && (o.stage === "booked" || o.stage === "making")).length}</b></li>)}</ul></Card>
      </div>
      <div className="mb-3 flex flex-wrap items-end gap-2">
        {(["paid", "pending", "refunded"] as const).map((v) => <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)} className={view === v ? btn : btnGhost}>{WORD[v]}</button>)}
        {view === "paid" && <label className="text-sm">Step<select value={step} onChange={(e) => setStep(e.target.value as Stage | "")} className={inputCls}><option value="">All steps</option>{STAGES.map((s) => <option key={s} value={s}>{STAGE_WORD[s]}</option>)}</select></label>}
        <input value={find} onChange={(e) => setFind(e.target.value)} placeholder="Name, number, email or booking" aria-label="Search bookings" className={`${inputCls} sm:!w-64`} />
        <label className="text-sm">From<input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className={inputCls} /></label>
        <label className="text-sm">To<input type="date" value={to} onChange={(e) => setTo(e.target.value)} className={inputCls} /></label>
      </div>
      {!rows.length ? <Empty>{view === "paid" ? "No paid bookings here yet." : view === "pending" ? "Nobody left without paying." : "No refunds."}</Empty> : (
        <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-background">{rows.map((o) => (
          <li key={o.id} className="flex flex-wrap items-center gap-x-5 gap-y-1 px-4 py-3 text-sm">
            <b className="w-24">{bookingNo(o.id)}</b><b className="w-20">Waist {o.size}</b>
            <span className="min-w-0 flex-1 basis-56"><b className="block">{o.name}</b><span className="block truncate text-muted-foreground"><a href={`tel:${o.phone}`}>{o.phone}</a>{o.email && `, ${o.email}`}{o.note && `. ${o.note}`}</span></span>
            <span>{o.status === "pending" ? <>{inr(o.amount)} not paid</> : <><b>{inr(o.amount)}</b> of {inr(o.price)}</>}<span className="block text-muted-foreground">{when(o.refunded_at ?? o.paid_at ?? o.created_at)}</span>{o.status === "paid" && <span className="block text-muted-foreground">{cancelUntil(o.paid_at ?? o.created_at).getTime() > Date.now() ? `Refund until ${when(cancelUntil(o.paid_at ?? o.created_at).toISOString())}` : "Refund time over"}</span>}</span>
            <StatusBadge status={o.status === "paid" ? "active" : "archived"} label={WORD[o.status] ?? o.status} />
            {o.status === "paid" && (canEdit ? <>
              {o.price > o.amount && (o.rest_paid_at ? <span>{inr(o.price - o.amount)} received</span> : <button type="button" disabled={!!busy} className={btnGhost} onClick={() => { if (window.confirm(`Did ${o.name} pay the other ${inr(o.price - o.amount)}?`)) void run(o.id, () => adminRestPrebook({ data: { id: o.id, paid: true } }), `${inr(o.price - o.amount)} marked as received`, ["admin-prebooks"]); }}>{inr(o.price - o.amount)} received</button>)}
              <select aria-label={`Step of ${bookingNo(o.id)}, ${o.name}`} disabled={!!busy} value={ship?.id === o.id ? "shipped" : o.stage} className={`${inputCls} !w-36`} onChange={(e) => { const s = e.target.value as Stage; if (s === "shipped") setShip({ id: o.id, link: o.track_url ?? "" }); else { setShip(null); void run(o.id, () => adminStagePrebook({ data: { id: o.id, stage: s } }), `${STAGE_WORD[s]}. The customer sees it now.`, ["admin-prebooks"]); } }}>{STAGES.map((s) => <option key={s} value={s}>{STAGE_WORD[s]}</option>)}</select>
            </> : <b>{STAGE_WORD[o.stage as Stage]}</b>)}
            {canEdit && o.status === "pending" && <button type="button" disabled={!!busy} className={btnGhost} onClick={() => void run(o.id, () => adminCheckPrebook({ data: { id: o.id } }), "Payment found. Booked.", ["admin-prebooks"])}>{busy === o.id && <Loader2 className="h-4 w-4 animate-spin" />}Check payment</button>}
            {canEdit && o.status === "paid" && <button type="button" disabled={!!busy} className={btnGhost} onClick={() => { const late = cancelUntil(o.paid_at ?? o.created_at).getTime() < Date.now() ? `The ${CANCEL_DAYS} days to cancel are over, so you don't have to refund this. ` : ""; if (window.confirm(late + (o.razorpay_payment_id ? `Send ${inr(o.amount)} back to ${o.name}? This can't be undone.${o.rest_paid_at ? ` The other ${inr(o.price - o.amount)} you give back yourself.` : ""}` : `${o.name} paid by hand. Mark ${inr(o.amount)} as given back?`))) void run(o.id, () => adminRefundPrebook({ data: { id: o.id } }), "Refund sent", ["admin-prebooks"]); }}>{busy === o.id && <Loader2 className="h-4 w-4 animate-spin" />}Refund</button>}
            {ship?.id === o.id && <form className="flex basis-full flex-wrap items-end gap-2 pt-1" onSubmit={(e) => { e.preventDefault(); void run(o.id, () => adminStagePrebook({ data: { id: o.id, stage: "shipped", track: ship.link } }), "On the way. The customer sees it now.", ["admin-prebooks"]).then((ok) => { if (ok) setShip(null); }); }}>
              <label className="min-w-0 flex-1 basis-64">Tracking link (optional)<input type="url" value={ship.link} onChange={(e) => setShip({ id: o.id, link: e.target.value })} placeholder="https://" className={inputCls} /></label>
              <button disabled={!!busy} className={btn}>Mark as shipped</button><button type="button" className={btnGhost} onClick={() => setShip(null)}>Cancel</button>
            </form>}
          </li>
        ))}</ul>
      )}
    </div>
  );
}
