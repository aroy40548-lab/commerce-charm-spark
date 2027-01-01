import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { methodName, type Txn } from "@/lib/payments";
import { bounds } from "@/lib/period";

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable();
const COLS = "id, order_number, created_at, paid_at, cancelled_at, updated_at, status, customer_name, phone, email, payment_method, razorpay_payment_id, refund_id, subtotal, discount, shipping, cod_fee, membership_fee, gift_card_amount, total, shipping_address, shipped_at, delivered_at, cancel_reason, courier_name, awb_code, order_items(title, variant_title, quantity)";
const address = (v: unknown) => { const a = (v && typeof v === "object" ? v : {}) as Record<string, string | null>; return [a["address1"], a["address2"], a["city"], a["state"], a["pincode"]].filter(Boolean).join(", "); };
const MOST = 20_000;

/** Every payment, cash still to collect, refund and cancelled order in a time span, newest first, with the customer and all dates. */
export const adminPayments = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ from: day, to: day }).parse(d))
  .handler(async ({ data, context }): Promise<{ rows: Txn[]; cut: boolean }> => {
    const g = await import("./guard.server");
    await g.requireStaff(context as never);
    const { start, end } = bounds(data), db = g.db;
    type Col = "paid_at" | "created_at" | "cancelled_at";
    const orders = async (col: Col, kind: "paid" | "due" | "refund" | "cancelled") => {
      const out = [];
      for (let i = 0; i < MOST; i += 1000) {
        let q = db.from("orders").select(COLS);
        if (kind === "paid") q = q.not("paid_at", "is", null);
        if (kind === "due") q = q.is("paid_at", null).eq("payment_method", "cod").in("status", ["confirmed", "shipped", "delivered"]);
        if (kind === "cancelled") q = q.eq("status", "cancelled").is("paid_at", null);
        if (kind === "refund") q = q.eq("status", "refunded");
        if (start) q = q.gte(col, start);
        if (end) q = q.lt(col, end);
        const { data: rows, error } = await q.order(col, { ascending: false }).range(i, i + 999);
        if (error) throw new Error(error.message);
        out.push(...(rows ?? []));
        if ((rows ?? []).length < 1000) break;
      }
      return out;
    };
    let c = db.from("user_memberships").select("id, user_id, amount, created_at, razorpay_payment_id, status").in("source", ["purchase", "autopay"]).not("razorpay_payment_id", "is", null).gt("amount", 0);
    if (start) c = c.gte("created_at", start);
    if (end) c = c.lt("created_at", end);
    let gq = db.from("gift_card_orders").select("id, user_id, amount, paid_at, razorpay_payment_id, to_email, to_name").eq("status", "paid");
    if (start) gq = gq.gte("paid_at", start);
    if (end) gq = gq.lt("paid_at", end);
    const [paid, due, back, gone, { data: clubs }, { data: gifts }] = await Promise.all([orders("paid_at", "paid"), orders("created_at", "due"), orders("cancelled_at", "refund"), orders("cancelled_at", "cancelled"), c.order("created_at", { ascending: false }).limit(5000), gq.order("paid_at", { ascending: false }).limit(5000)]);
    // Asked for on its own, so this page also works before the database update.
    const inSpan = (at: string | null) => !!at && (!start || at >= start) && (!end || at < end);
    const books = ((await db.from("prebook_orders").select("*").in("status", ["paid", "refunding", "refunded"]).limit(5000)).data ?? []).map((b) => ({ ...b, amount: Number(b.amount) }));
    const ids = [...new Set([...(clubs ?? []), ...(gifts ?? [])].map((x) => x.user_id))];
    const people = new Map<string, { full_name: string | null; email: string | null; phone: string | null }>();
    for (let i = 0; i < ids.length; i += 200) (await db.from("profiles").select("id, full_name, email, phone").in("id", ids.slice(i, i + 200))).data?.forEach((p) => people.set(p.id, p));

    // Asked for on its own, so this page also works before the database update.
    const meals = new Map<string, number>();
    const mealIds = [...paid, ...due, ...back].map((o) => o.id);
    for (let i = 0; i < mealIds.length; i += 200) (await db.from("orders").select("id, donation").in("id", mealIds.slice(i, i + 200)).gt("donation", 0)).data?.forEach((o) => meals.set(o.id, Number(o.donation)));

    type O = Awaited<ReturnType<typeof orders>>[number];
    const line = (o: O, type: Txn["type"], at: string, amount: number, ref: string): Txn => ({
      at, type, what: `ZK${o.order_number}`, orderId: o.id, customer: o.customer_name, phone: o.phone, email: o.email, method: methodName(o.payment_method), ref,
      goods: Number(o.subtotal), discount: Number(o.discount), shipping: Number(o.shipping), codFee: Number(o.cod_fee), club: Number(o.membership_fee), giftCard: Number(o.gift_card_amount), meal: meals.get(o.id) ?? 0, amount, status: o.status,
      address: address(o.shipping_address), items: o.order_items.map((i) => `${i.title}${i.variant_title ? ` (${i.variant_title})` : ""} x ${i.quantity}`).join("; "), pieces: o.order_items.reduce((n, i) => n + i.quantity, 0),
      orderedAt: o.created_at, paidAt: o.paid_at, shippedAt: o.shipped_at, deliveredAt: o.delivered_at, stoppedAt: o.cancelled_at, reason: o.cancel_reason ?? "", courier: o.courier_name ?? "", tracking: o.awb_code ?? "",
    });
    const rows = [
      ...paid.map((o) => line(o, "Received", o.paid_at!, Number(o.total), o.razorpay_payment_id ?? "")),
      ...due.map((o) => line(o, "To collect", o.created_at, Number(o.total), "")),
      // Money that never came in is not a refund.
      ...back.filter((o) => o.paid_at || o.refund_id).map((o) => line(o, "Refund", o.cancelled_at ?? o.updated_at, -Number(o.total), o.refund_id ?? "")),
      ...gone.map((o) => line(o, "Cancelled", o.cancelled_at ?? o.updated_at, 0, "")),
      ...(clubs ?? []).map((m): Txn => { const p = people.get(m.user_id); return { at: m.created_at, type: "Received", what: "Club pass", orderId: null, customer: p?.full_name ?? "", phone: p?.phone ?? "", email: p?.email ?? "", method: methodName("razorpay"), ref: m.razorpay_payment_id ?? "", goods: 0, discount: 0, shipping: 0, codFee: 0, club: Number(m.amount), giftCard: 0, amount: Number(m.amount), status: m.status, address: "", items: "ZANKYO Club pass", pieces: 1, orderedAt: m.created_at, paidAt: m.created_at, shippedAt: null, deliveredAt: null, stoppedAt: null, reason: "", courier: "", tracking: "" }; }),
      ...(gifts ?? []).map((m): Txn => { const p = people.get(m.user_id), at = m.paid_at!; return { at, type: "Received", what: "Gift card", orderId: null, customer: p?.full_name ?? "", phone: p?.phone ?? "", email: p?.email ?? "", method: methodName("razorpay"), ref: m.razorpay_payment_id ?? "", goods: Number(m.amount), discount: 0, shipping: 0, codFee: 0, club: 0, giftCard: 0, amount: Number(m.amount), status: "active", address: "", items: `Gift card for ${m.to_name || m.to_email}`, pieces: 1, orderedAt: at, paidAt: at, shippedAt: null, deliveredAt: null, stoppedAt: null, reason: "", courier: "", tracking: "" }; }),
      ...books.flatMap((b): Txn[] => {
        const one = (type: Txn["type"], at: string, amount: number, ref: string): Txn => ({ at, type, what: "Pre-booking", orderId: null, customer: b.name, phone: b.phone, email: b.email, method: methodName(b.razorpay_payment_id ? "razorpay" : "manual"), ref, goods: b.amount, discount: 0, shipping: 0, codFee: 0, club: 0, giftCard: 0, amount, status: type === "Refund" ? "refunded" : "active", address: "", items: `ZANKYO Black Raw Denim (waist ${b.size}), part of ₹${Number(b.price)}`, pieces: 1, orderedAt: b.created_at, paidAt: b.paid_at, shippedAt: b.shipped_at, deliveredAt: b.delivered_at, stoppedAt: b.refunded_at, reason: "", courier: "", tracking: "" });
        return [...(inSpan(b.paid_at) ? [one("Received", b.paid_at!, b.amount, b.razorpay_payment_id ?? "")] : []), ...(inSpan(b.rest_paid_at) && Number(b.price) > b.amount ? [{ ...one("Received", b.rest_paid_at!, Number(b.price) - b.amount, ""), method: methodName("manual"), goods: Number(b.price) - b.amount }] : []), ...(b.status === "refunded" && inSpan(b.refunded_at) ? [one("Refund", b.refunded_at!, -b.amount, b.refund_id ?? "")] : [])];
      }),
    ].sort((a, b) => b.at.localeCompare(a.at));
    return { rows, cut: paid.length >= MOST || due.length >= MOST };
  });
