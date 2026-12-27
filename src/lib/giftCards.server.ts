import { supabaseAdmin as db } from "@/integrations/supabase/client.server";
import { paymentMatches } from "./store.server";

type Payment = { id: string; order_id?: string; amount?: number; currency?: string; status?: string };

/**
 * Turns a paid gift card order into a card, exactly once, however often Razorpay or the browser asks.
 * A gift card is as good as money, so only a payment that has really arrived ("captured") counts.
 */
export async function issueGift(razorpayOrderId: string, p: Payment): Promise<{ code: string } | null> {
  const { data: o } = await db.from("gift_card_orders").select("id, amount, to_email").eq("razorpay_order_id", razorpayOrderId).maybeSingle();
  if (!o || p.status !== "captured" || !paymentMatches(p, razorpayOrderId, Number(o.amount))) return null;
  const fresh = `ZKGIFT-${crypto.randomUUID().replace(/-/g, "").slice(0, 24)}`.toUpperCase();
  const { data: code, error } = await db.rpc("gift_card_paid", { _order: o.id, _payment: p.id, _code: fresh });
  if (error || !code) throw new Error(error?.message ?? "The gift card was not made");
  if (code === fresh) await mailGift(o.id, code);
  return { code };
}

async function mailGift(orderId: string, code: string) {
  const { data: o } = await db.from("gift_card_orders").select("*").eq("id", orderId).single();
  if (!o) return;
  const { sendGiftCardEmail } = await import("./email.server");
  const sent = await sendGiftCardEmail({ to: o.to_email, code, value: Number(o.amount), expires: null, open: true, toName: o.to_name, fromName: o.from_name, message: o.message });
  await db.from("gift_card_orders").update({ mail: sent }).eq("id", orderId);
}
