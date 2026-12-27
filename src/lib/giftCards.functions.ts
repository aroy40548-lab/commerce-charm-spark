import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { GIFT_CODE, giftOrderSchema } from "@/lib/giftCards";

/** Starts the payment for a gift card. Nothing can be spent before the money has arrived. */
export const startGiftCard = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => giftOrderSchema.parse(d))
  .handler(async ({ data, context }) => {
    const { razorpay, razorpayKeyId, razorpayConfigured } = await import("./store.server");
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const own = String((context.claims as { email?: string }).email ?? "");
    await (await import("./account.server")).assertCanOrder(db, context.userId, own);
    const to = (data.forMe && own ? own : data.toEmail).toLowerCase();
    if (!to) throw new Error("Enter the email that gets the code.");
    if (!razorpayConfigured()) throw new Error("Online payment isn't switched on yet. Please try again later.");
    // Also keeps anybody from sending mails to strangers in bulk, although each one has to be paid first.
    if (!(await (await import("./turns.server")).takeTurn("gift-start", context.userId, 15, 3600))) throw new Error("Too many tries. Please try again in an hour.");
    const words = data.forMe ? { to_name: "", from_name: "", message: "" } : { to_name: data.toName, from_name: data.fromName, message: data.message };
    const { data: row, error } = await db.from("gift_card_orders").insert({ user_id: context.userId, amount: data.amount, finish: data.finish, to_email: to, ...words }).select("id").single();
    if (error) { console.error("gift card", error.message); throw new Error("Gift cards aren't on sale yet. Please try again later."); }
    let rzp: { id: string; amount: number };
    try { rzp = await razorpay("/orders", { amount: data.amount * 100, currency: "INR", receipt: `gift-${row.id.slice(0, 8)}`, notes: { gift_card: row.id } }); }
    catch (e) { throw new Error(/amount/i.test(e instanceof Error ? e.message : "") ? "The bank doesn't allow this amount in one payment. Please choose a smaller one, or buy two cards." : "The payment didn't start. Please try again."); }
    const { error: ue } = await db.from("gift_card_orders").update({ razorpay_order_id: rzp.id }).eq("id", row.id);
    if (ue) throw new Error("The payment didn't start. Please try again.");
    return { razorpayOrderId: rzp.id, amount: rzp.amount, keyId: razorpayKeyId(), email: own, sentTo: to };
  });

/** After the payment window. Gives the code when Razorpay itself says that the money has arrived. */
export const confirmGiftCard = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ razorpay_order_id: z.string().max(100), razorpay_payment_id: z.string().regex(/^pay_[A-Za-z0-9]{1,40}$/), razorpay_signature: z.string().max(200) }).parse(d))
  .handler(async ({ data, context }): Promise<{ code: string | null }> => {
    const { razorpay, verifyPaymentSignature } = await import("./store.server");
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const { data: o } = await db.from("gift_card_orders").select("user_id").eq("razorpay_order_id", data.razorpay_order_id).maybeSingle();
    if (!o || o.user_id !== context.userId) throw new Error("Gift card not found");
    if (!verifyPaymentSignature(data.razorpay_order_id, data.razorpay_payment_id, data.razorpay_signature)) throw new Error("Payment could not be verified");
    const { issueGift } = await import("./giftCards.server");
    for (let i = 0; i < 4; i++) {
      if (i) await new Promise((r) => setTimeout(r, 1500));
      try {
        const done = await issueGift(data.razorpay_order_id, await razorpay(`/payments/${data.razorpay_payment_id}`));
        if (done) return done;
      } catch (e) { console.error("gift card", data.razorpay_order_id, e instanceof Error ? e.message : e); }
    }
    // Razorpay's own message makes the card as soon as the bank is done.
    return { code: null };
  });

/** The cards this person bought. */
export const myGiftCards = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const { data } = await db.from("gift_card_orders").select("id, amount, finish, to_email, to_name, from_name, message, paid_at, gift_cards(code, balance, active)").eq("user_id", context.userId).eq("status", "paid").order("paid_at", { ascending: false }).limit(50);
    return (data ?? []).map((o) => ({ id: o.id, amount: Number(o.amount), to: o.to_name || o.to_email, face: { amount: Number(o.amount), finish: o.finish as "steel" | "bone" | "red", to: o.to_name, from: o.from_name, message: o.message }, code: o.gift_cards?.code ?? "", left: o.gift_cards?.active ? Number(o.gift_cards.balance) : 0 }));
  });

/** Shows a card to whoever has its code. Codes are far too long to guess, and guessing is slowed down too. */
export const peekGiftCard = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ code: z.string().max(60) }).parse(d))
  .handler(async ({ data }) => {
    const code = data.code.trim().toUpperCase();
    if (!GIFT_CODE.test(code)) return null;
    const who = await (await import("./clientHash.server")).clientHash("gift");
    if (!(await (await import("./turns.server")).takeTurn("gift-peek", who, 40, 600))) throw new Error("Too many tries. Please try again in ten minutes.");
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const { data: g } = await db.from("gift_cards").select("code, initial_value, balance, active, expires_at, gift_card_orders(finish, to_name, from_name, message)").eq("code", code).maybeSingle();
    if (!g || !g.active || (g.expires_at && Date.parse(g.expires_at) < Date.now())) return null;
    const o = [g.gift_card_orders].flat()[0];
    return { code: g.code, value: Number(g.initial_value), left: Number(g.balance), finish: (o?.finish ?? "steel") as "steel" | "bone" | "red", to: o?.to_name ?? "", from: o?.from_name ?? "", message: o?.message ?? "" };
  });
