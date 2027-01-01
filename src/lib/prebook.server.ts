import { supabaseAdmin as db } from "@/integrations/supabase/client.server";
import type { PrebookMailKind } from "./mailLook";
import { paymentMatches } from "./store.server";

type Payment = { id: string; order_id?: string; amount?: number; currency?: string; status?: string };

/** Marks a booking as paid exactly once, however often Razorpay or the browser asks. Only money that has arrived ("captured") counts. */
export async function prebookPaid(razorpayOrderId: string, p: Payment): Promise<string | null> {
  const { data: o } = await db.from("prebook_orders").select("id, amount, status").eq("razorpay_order_id", razorpayOrderId).maybeSingle();
  if (!o || p.status !== "captured" || !paymentMatches(p, razorpayOrderId, Number(o.amount))) return null;
  if (o.status !== "pending") return o.id;
  const { data: fresh, error } = await db.from("prebook_orders").update({ status: "paid", paid_at: new Date().toISOString(), razorpay_payment_id: p.id }).eq("id", o.id).eq("status", "pending").select("id").maybeSingle();
  if (error) throw new Error(error.message);
  if (fresh) await mailPrebook(o.id, "paid");
  return o.id;
}

/** Best effort: a mail problem never touches the booking. */
export async function mailPrebook(id: string, kind: PrebookMailKind) {
  try {
    const { data: o } = await db.from("prebook_orders").select("*").eq("id", id).single();
    if (!o?.email) return;
    const [{ prebookMail }, { mailOut }] = await Promise.all([import("./mailLook"), import("./mailOut.server")]);
    const sent = await mailOut({ to: o.email, ...prebookMail({ id: o.id, name: o.name, size: o.size, price: Number(o.price), paid: Number(o.amount), track: o.track_url }, kind), id: `prebook-${o.id}-${kind}` });
    await db.from("prebook_orders").update({ mail: sent ? "sent" : "not set up" }).eq("id", id);
  } catch (e) { console.error("prebook mail", id, e instanceof Error ? e.message : e); }
}
