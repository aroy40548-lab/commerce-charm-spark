import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ExternalLink, Loader2, MessageCircle } from "lucide-react";
import { OrderSteps } from "@/components/OrderSteps";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { getOrder, orderAction } from "@/lib/admin/orders.functions";
import { stepOf } from "@/lib/orderSteps";
import { Field, Spinner, btn, btnGhost, dateTime, inr, inputCls, useAction, useCanEdit } from "@/components/admin/ui";

const COURIERS = ["Delhivery", "Shiprocket", "Blue Dart", "DTDC", "Ekart", "XpressBees", "India Post", "Self delivery"];
const KEYS = ["admin-order", "admin-orders", "admin-dashboard", "admin-to-ship", "admin-payments"];

/** One order from the side: where it is, the one next step, what was bought and who gets it. */
export function OrderPeek({ id, onClose }: { id: string | null; onClose: () => void }) {
  return (
    <Sheet open={!!id} onOpenChange={(o) => { if (!o) onClose(); }}>
      <SheetContent side="right" className="w-full overflow-y-auto p-5 sm:max-w-[480px] sm:p-6">
        <SheetTitle className="sr-only">Order</SheetTitle>
        <SheetDescription className="sr-only">The order, its next step and the customer</SheetDescription>
        {id && <Peek key={id} id={id} />}
      </SheetContent>
    </Sheet>
  );
}

function Peek({ id }: { id: string }) {
  const q = useQuery({ queryKey: ["admin-order", id], queryFn: () => getOrder({ data: { id } }) });
  const canEdit = useCanEdit("orders");
  const { busy, run } = useAction();
  const [ship, setShip] = useState(false);
  const [courier, setCourier] = useState("Delhivery");
  const [awb, setAwb] = useState("");
  const [url, setUrl] = useState("");
  const o = q.data;
  if (q.isError) return <p role="alert" className="mt-8 text-sm">Couldn't open this order. Close it and try again.</p>;
  if (!o) return <Spinner />;
  const a = (o.shipping_address ?? {}) as Record<string, string | null>, at = stepOf(o), first = (o.customer_name || "The customer").split(" ")[0];
  const act = (data: NonNullable<Parameters<typeof orderAction>[0]>["data"], msg: string) => run("go", () => orderAction({ data }), msg, KEYS);
  const wide = `${btn} w-full !min-h-12 text-base`, load = busy && <Loader2 className="h-4 w-4 animate-spin" />;
  const wa = (o.phone ?? "").replace(/\D/g, "").replace(/^(\d{10})$/, "91$1");
  return (
    <div className="text-[15px]">
      <h2 className="pr-12 text-3xl font-extrabold tracking-tight">ZK{o.order_number}</h2>
      <p className="text-muted-foreground">{dateTime(o.created_at)}, {o.payment_method === "cod" ? (o.paid_at ? "cash collected" : "cash on delivery") : o.payment_method === "razorpay" ? (o.paid_at ? "paid online" : "not paid yet") : o.payment_method.replace(/_/g, " ")}</p>
      {at < 0 ? <p className={`mt-5 font-bold ${o.status === "pending" ? "" : "text-destructive"}`}>{o.status === "pending" ? "Waiting for the payment. Nothing to pack yet." : `${o.status === "refunded" ? "Refunded" : "Cancelled"}${o.cancel_reason ? `. Reason: ${o.cancel_reason}` : ""}`}</p> : <OrderSteps order={o} />}
      {o.tracking_status && o.status === "shipped" && <p className="mt-3 text-sm text-muted-foreground">Courier says: {o.tracking_status}{o.awb_code ? `, tracking no. ${o.awb_code}` : ""}</p>}
      {canEdit && at >= 0 && at < 4 && (
        <div className="mt-5">
          {at === 0 && !ship && <button type="button" disabled={!!busy} className={wide} onClick={() => void act({ action: "packed", id }, `${first} was told: packed`)}>{load} Mark as packed</button>}
          {at === 1 && !ship && <button type="button" className={wide} onClick={() => setShip(true)}>Add tracking and ship</button>}
          {at === 0 && !ship && <button type="button" className="mt-2 min-h-10 text-sm underline underline-offset-4" onClick={() => setShip(true)}>Already with the courier? Ship it now</button>}
          {ship && at < 2 && (
            <form className="space-y-3 rounded-lg bg-muted/60 p-4" onSubmit={async (e) => { e.preventDefault(); if (await act({ action: "fulfill", id, courier, awb, url }, `${first} was told: shipped`)) setShip(false); }}>
              <Field label="Courier"><input list="peek-couriers" required value={courier} onChange={(e) => setCourier(e.target.value)} className={inputCls} /></Field>
              <datalist id="peek-couriers">{COURIERS.map((c) => <option key={c} value={c} />)}</datalist>
              <Field label="Tracking link" hint="Paste it from Shiprocket. The customer gets it by email."><input type="url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://" className={inputCls} /></Field>
              <Field label="Tracking number (optional)" hint="Taken from the link by itself"><input value={awb} onChange={(e) => setAwb(e.target.value)} className={inputCls} /></Field>
              <div className="flex gap-2"><button disabled={!!busy} className={btn}>{load} Mark as shipped</button><button type="button" className={btnGhost} onClick={() => setShip(false)}>Back</button></div>
            </form>
          )}
          {at === 2 && <button type="button" disabled={!!busy} className={wide} onClick={() => void act({ action: "out_for_delivery", id }, `${first} was told: out for delivery`)}>{load} Out for delivery</button>}
          {at === 3 && <button type="button" disabled={!!busy} className={wide} onClick={() => void act({ action: "deliver", id }, `${first} was told: delivered`)}>{load} Mark as delivered</button>}
          <p className="mt-2 text-sm text-muted-foreground">{first} is told about each step.</p>
        </div>
      )}
      <h3 className="mt-7 font-extrabold">Pieces</h3>
      <ul>{o.order_items.map((i) => (
        <li key={i.id} className="flex items-center gap-3 py-2">
          {i.image_url ? <img src={i.image_url} alt="" className="h-16 w-[52px] rounded-md bg-card object-contain" /> : <span className="h-16 w-[52px] rounded-md bg-muted" />}
          <span className="min-w-0 flex-1">{i.title}<span className="block text-sm text-muted-foreground">{i.variant_title}{i.quantity > 1 ? `, ${i.quantity} pieces` : ""}</span></span>
          <b className="tabular-nums">{inr(Number(i.price) * i.quantity)}</b>
        </li>
      ))}</ul>
      <dl className="mt-1 space-y-1">
        {Number(o.discount) > 0 && <Line k="Discount" v={`-${inr(o.discount)}`} />}
        <Line k="Shipping" v={Number(o.shipping) ? inr(o.shipping) : "Free"} />
        {Number(o.cod_fee) > 0 && <Line k="COD fee" v={inr(o.cod_fee)} />}
        {Number(o.donation) > 0 && <Line k="Meal for someone" v={inr(o.donation)} />}
        {Number(o.membership_fee) > 0 && <Line k="ZANKYO Club pass" v={inr(o.membership_fee)} />}
        {Number(o.gift_card_amount) > 0 && <Line k="Gift card" v={`-${inr(o.gift_card_amount)}`} />}
        <div className="flex justify-between border-t-2 border-foreground pt-2 text-base font-extrabold"><dt>Total</dt><dd className="tabular-nums">{inr(o.total)}</dd></div>
      </dl>
      <h3 className="mt-7 font-extrabold">Customer</h3>
      <p className="mt-1 leading-6">{o.customer_name}<br />{[a["address1"], a["address2"], a["city"], a["state"], a["pincode"]].filter(Boolean).join(", ")}<br />{o.phone}{o.email && <><br /><span className="break-all">{o.email}</span></>}</p>
      {o.customer_note && <p className="mt-2 rounded-lg bg-muted/60 p-3 text-sm">Note: {o.customer_note}</p>}
      <div className="mt-4 flex flex-wrap gap-2">
        {wa && <a href={`https://wa.me/${wa}`} target="_blank" rel="noreferrer" className={btnGhost}><MessageCircle className="h-4 w-4" /> WhatsApp</a>}
        <Link to="/admin/orders/$id" params={{ id }} className={btnGhost}><ExternalLink className="h-4 w-4" /> Full order</Link>
      </div>
      <p className="mt-2 text-sm text-muted-foreground">Cancel, refund, print and notes are in the full order.</p>
    </div>
  );
}

const Line = ({ k, v }: { k: string; v: string }) => <div className="flex justify-between text-muted-foreground"><dt>{k}</dt><dd className="tabular-nums">{v}</dd></div>;
