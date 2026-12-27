import { supabaseAdmin as db } from "@/integrations/supabase/client.server";
import { planPeriod, type PublicTier } from "./membership";
import { razorpay, razorpayKeyId } from "./store.server";

const LIVE = ["created", "active", "pending", "halted"];
const day = (unix: number | null | undefined) => (unix ? new Date(unix * 1000).toISOString() : null);
const NOT_READY = "Autopay for the Club isn't switched on yet. Please try again later.";

/** One Razorpay plan for each pass and price, made the first time somebody joins. */
async function planFor(tier: PublicTier) {
  const p = planPeriod(tier.durationDays), key = [razorpayKeyId(), tier.id, tier.price, p.interval, p.period].join("|");
  const { data, error } = await db.from("club_plans").select("plan_id").eq("key", key).maybeSingle();
  if (error) { console.error("club plan", error.message); throw new Error(NOT_READY); }
  if (data) return data.plan_id;
  const plan = await razorpay("/plans", { ...p, item: { name: `ZANKYO ${tier.name}`, amount: Math.round(tier.price * 100), currency: "INR" } });
  await db.from("club_plans").upsert({ key, plan_id: plan.id as string });
  return plan.id as string;
}

export async function startAutopay(userId: string, tier: PublicTier) {
  const { data: old, error } = await db.from("club_subscriptions").select("subscription_id, status, current_end, created_at").eq("user_id", userId).in("status", LIVE);
  if (error) { console.error("club autopay", error.message); throw new Error(NOT_READY); }
  if (old.some((s) => s.status === "active" && (s.current_end ? Date.parse(s.current_end) > Date.now() : Date.parse(s.created_at) > Date.now() - 3600_000))) throw new Error("Your autopay is already set up. The pass starts as soon as the bank confirms the payment.");
  // An unfinished or failed one must not take money later on.
  for (const s of old) await stopSub(s.subscription_id);
  let sub: { id: string };
  try {
    const { period, interval } = planPeriod(tier.durationDays), years = period === "yearly" ? interval : period === "monthly" ? interval / 12 : interval / 365;
    sub = await razorpay("/subscriptions", { plan_id: await planFor(tier), total_count: Math.max(1, Math.floor(5 / years)), quantity: 1, customer_notify: true, expire_by: Math.floor(Date.now() / 1000) + 3600, notes: { club: tier.slug } });
  } catch (e) { console.error("club autopay", e instanceof Error ? e.message : e); throw new Error(NOT_READY); }
  const { error: ie } = await db.from("club_subscriptions").insert({ user_id: userId, tier_id: tier.id, subscription_id: sub.id, amount: tier.price });
  if (ie) throw new Error("Couldn't start your pass. Please try again.");
  return sub.id;
}

/** One payment gives one more month, however often Razorpay tells us about it. The database checks the amount. */
export async function saveCharge(subscriptionId: string, p: { id: string; amount: number; currency: string }, from: number | null | undefined, to: number | null | undefined) {
  if (p.currency !== "INR") return false;
  const { data, error } = await db.rpc("club_charge", { _sub: subscriptionId, _payment: p.id, _amount: p.amount / 100, _from: day(from) as string, _to: day(to) as string });
  if (error) throw new Error(error.message);
  return data === true;
}

/** Asks Razorpay which months are paid. Used right after joining, and when a message from Razorpay got lost. */
export async function syncSub(subscriptionId: string) {
  const list = ((await razorpay(`/invoices?subscription_id=${encodeURIComponent(subscriptionId)}`)).items ?? []) as Array<{ status?: string; payment_id?: string | null; subscription_id?: string; amount_paid?: number; currency?: string; billing_start?: number; billing_end?: number }>;
  let any = false;
  for (const i of list.filter((x) => x.status === "paid" && x.payment_id && x.subscription_id === subscriptionId).sort((a, b) => (a.billing_start ?? 0) - (b.billing_start ?? 0)).slice(-3)) {
    if (await saveCharge(subscriptionId, { id: i.payment_id!, amount: i.amount_paid ?? 0, currency: i.currency ?? "" }, i.billing_start, i.billing_end)) any = true;
  }
  return any;
}

/** Stops all future payments at once. The month that is already paid keeps running, because its end date is ours. */
export async function stopSub(subscriptionId: string) {
  try { await razorpay(`/subscriptions/${encodeURIComponent(subscriptionId)}/cancel`, { cancel_at_cycle_end: false }); }
  catch (e) {
    const now = await razorpay(`/subscriptions/${encodeURIComponent(subscriptionId)}`).catch(() => null);
    if (!["cancelled", "completed", "expired"].includes(now?.status)) { console.error("stop autopay", subscriptionId, e instanceof Error ? e.message : e); throw new Error("We couldn't stop the autopay just now. Please try again in a minute, or write to help@zankyo.in."); }
  }
  await db.from("club_subscriptions").update({ status: "cancelled" }).eq("subscription_id", subscriptionId);
}

export async function autopayOf(userId: string) {
  const { data } = await db.from("club_subscriptions").select("subscription_id, status, amount, current_end").eq("user_id", userId).in("status", LIVE.slice(1)).order("created_at", { ascending: false }).limit(1);
  return data?.[0] ?? null;
}

/** For bans and passes ended by staff: nobody pays for something they can't use. True when nothing is left running. */
export async function stopAllFor(userId: string) {
  const { data } = await db.from("club_subscriptions").select("subscription_id").eq("user_id", userId).in("status", LIVE);
  let ok = true;
  for (const s of data ?? []) await stopSub(s.subscription_id).catch(() => { ok = false; });
  return ok;
}
