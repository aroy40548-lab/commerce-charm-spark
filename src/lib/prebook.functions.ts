import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { PREBOOK_MAX, PREBOOK_NAME, bookingNo, handBookingSchema, pairsTaken, prebookTerms, stageSchema, startSchema, STAGES, type Booking, type Stage } from "@/lib/prebook";

async function terms() {
  const [{ liveContent }, { remember }] = await Promise.all([import("./storeContent.server"), import("./remember.server")]);
  return prebookTerms(await remember("content:live", 15_000, () => liveContent()));
}

async function bookingRows() {
  const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
  const { data, error } = await db.from("prebook_orders").select("id, user_id, status, created_at").in("status", ["paid", "refunding", "pending"]).order("created_at", { ascending: false }).limit(5000);
  if (error) { console.error("prebook", error.message); throw new Error("Pre-booking isn't ready yet. Please try again later."); }
  return data;
}

/** The price of the next pair, and how many of the first pairs are left. */
export const prebookOffer = createServerFn({ method: "GET" }).handler(async (): Promise<{ price: number; first: boolean; left: number | null }> => {
  const t = await terms();
  if (!t.early) return { price: t.price, first: false, left: null };
  const taken = await (await import("./remember.server")).remember("prebook:taken", 5_000, async () => pairsTaken(await bookingRows(), null));
  const left = t.early.pairs - taken;
  return left > 0 ? { price: t.early.price, first: true, left } : { price: t.price, first: false, left: null };
});

/** How many different people really hold a paid booking. Null while there are fewer than the owner wants to show. */
export const prebookCount = createServerFn({ method: "GET" }).handler(async (): Promise<number | null> => {
  const { countFrom } = await terms();
  if (!countFrom) return null;
  const n = await (await import("./remember.server")).remember("prebook:count", 30_000, async () => {
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const { data } = await db.from("prebook_orders").select("phone").eq("status", "paid").limit(5000);
    return new Set((data ?? []).map((o) => o.phone)).size;
  });
  return n >= countFrom ? n : null;
});

/** Starts the payment of a booking. The amount always comes from the store, never from the browser. */
export const startPrebook = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => startSchema.parse(d))
  .handler(async ({ data, context }) => {
    const { razorpay, razorpayKeyId, razorpayConfigured } = await import("./store.server");
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const email = String((context.claims as { email?: string }).email ?? "").toLowerCase();
    await (await import("./account.server")).assertCanOrder(db, context.userId, email);
    const t = await terms();
    if (!t.taking) throw new Error("Pre-booking is closed right now.");
    if (Date.now() < t.opens) throw new Error("Pre-booking hasn't opened yet.");
    if (!razorpayConfigured()) throw new Error("Online payment isn't switched on yet. Please try again later.");
    if (!(await (await import("./turns.server")).takeTurn("prebook-start", context.userId, 15, 3600))) throw new Error("Too many tries. Please try again in an hour.");
    const { data: have, error: he } = await db.from("prebook_orders").select("id").eq("user_id", context.userId).eq("status", "paid");
    if (he) { console.error("prebook", he.message); throw new Error("Pre-booking isn't ready yet. Please try again later."); }
    if ((have?.length ?? 0) >= PREBOOK_MAX) throw new Error(`You already have ${PREBOOK_MAX} bookings. Write to help@zankyo.in if you need more.`);
    const first = !!t.early && pairsTaken(await bookingRows(), context.userId) < t.early.pairs, price = first && t.early ? t.early.price : t.price, now = Math.min(t.now, price);
    const gone = `The first ${t.early?.pairs ?? ""} pairs are taken. The price is ₹${t.price.toLocaleString("en-IN")} now. Press the button again if you still want your pair.`;
    if (data.seen && data.seen < price) throw new Error(gone);
    const { data: row, error } = await db.from("prebook_orders").insert({ user_id: context.userId, item: "black-raw-denim", size: data.size, name: data.name, phone: data.phone, email, price, amount: now }).select("id, created_at").single();
    if (error) { console.error("prebook", error.message); throw new Error("Pre-booking isn't ready yet. Please try again later."); }
    // Many people can press at the same moment: whoever came after the last of the first pairs is told before paying.
    if (first && t.early && pairsTaken(await bookingRows(), context.userId, Date.now(), row) >= t.early.pairs) {
      await db.from("prebook_orders").delete().eq("id", row.id).eq("status", "pending");
      throw new Error(gone);
    }
    let rzp: { id: string; amount: number };
    try { rzp = await razorpay("/orders", { amount: now * 100, currency: "INR", receipt: bookingNo(row.id), notes: { prebook: row.id, item: PREBOOK_NAME, size: data.size } }); }
    catch (e) { console.error("prebook", e instanceof Error ? e.message : e); throw new Error("The payment didn't start. Please try again."); }
    const { error: ue } = await db.from("prebook_orders").update({ razorpay_order_id: rzp.id }).eq("id", row.id);
    if (ue) throw new Error("The payment didn't start. Please try again.");
    return { razorpayOrderId: rzp.id, amount: rzp.amount, price, keyId: razorpayKeyId(), email, name: data.name, phone: data.phone };
  });

/** After the payment window. The booking counts when Razorpay itself says that the money has arrived. */
export const confirmPrebook = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ razorpay_order_id: z.string().max(100), razorpay_payment_id: z.string().regex(/^pay_[A-Za-z0-9]{1,40}$/), razorpay_signature: z.string().max(200) }).parse(d))
  .handler(async ({ data, context }): Promise<{ id: string | null }> => {
    const { razorpay, verifyPaymentSignature } = await import("./store.server");
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const { data: o } = await db.from("prebook_orders").select("user_id").eq("razorpay_order_id", data.razorpay_order_id).maybeSingle();
    if (!o || o.user_id !== context.userId) throw new Error("Booking not found");
    if (!verifyPaymentSignature(data.razorpay_order_id, data.razorpay_payment_id, data.razorpay_signature)) throw new Error("Payment could not be verified");
    const { prebookPaid } = await import("./prebook.server");
    for (let i = 0; i < 4; i++) {
      if (i) await new Promise((r) => setTimeout(r, 1500));
      try {
        const id = await prebookPaid(data.razorpay_order_id, await razorpay(`/payments/${data.razorpay_payment_id}`));
        if (id) return { id };
      } catch (e) { console.error("prebook", data.razorpay_order_id, e instanceof Error ? e.message : e); }
    }
    // Razorpay's own message finishes the booking as soon as the bank is done.
    return { id: null };
  });

/** The bookings of this person. */
export const myPrebooks = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<Booking[]> => {
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    // A booking the owner added by hand joins the account that signs in with the same email.
    const email = String((context.claims as { email?: string }).email ?? "").toLowerCase();
    if (email) await db.from("prebook_orders").update({ user_id: context.userId }).eq("email", email).is("user_id", null);
    const { data } = await db.from("prebook_orders").select("id, size, price, amount, status, paid_at, stage, track_url, rest_paid_at").eq("user_id", context.userId).in("status", ["paid", "refunded"]).order("paid_at", { ascending: false }).limit(20);
    return (data ?? []).map((o) => ({ id: o.id, size: o.size, price: Number(o.price), paid: Number(o.amount), left: o.rest_paid_at ? 0 : Number(o.price) - Number(o.amount), status: o.status as Booking["status"], at: o.paid_at ?? "", stage: o.stage as Stage, track: o.track_url }));
  });

/** Admin → Pre-bookings. */
export const adminPrebooks = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const g = await import("./admin/guard.server");
    await g.requireStaff(context as never);
    const { data, error } = await g.db.from("prebook_orders").select("*").order("created_at", { ascending: false }).limit(5000);
    if (error) throw new Error(/prebook_orders/.test(error.message) ? "Run the pre-book database file first." : error.message);
    return data.map((o) => ({ ...o, price: Number(o.price), amount: Number(o.amount) }));
  });

/** Adds a booking that was paid outside the website. */
export const adminAddPrebook = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => handBookingSchema.parse(d))
  .handler(async ({ data, context }) => {
    const g = await import("./admin/guard.server");
    const me = await g.requireStaff(context as never, "orders");
    const t = await terms(), price = data.price ?? (t.early && pairsTaken(await bookingRows(), null) < t.early.pairs ? t.early.price : t.price);
    if (price !== t.price && price !== t.early?.price) throw new Error("Choose one of the two prices.");
    if (data.paid > price) throw new Error(`The price is ₹${price}. They can't have paid more.`);
    const { data: row, error } = await g.db.from("prebook_orders").insert({ user_id: null, size: data.size, name: data.name, phone: data.phone, email: data.email, price, amount: data.paid, status: "paid", paid_at: new Date().toISOString(), note: `Added by ${me.email}: ${data.how}` }).select("id").single();
    if (error) throw new Error(error.message);
    await (await import("./prebook.server")).mailPrebook(row.id, "paid");
    return { id: row.id };
  });

/** Moves a booking on. The customer sees it in the account at once and gets one mail per step. */
export const adminStagePrebook = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => stageSchema.parse(d))
  .handler(async ({ data, context }) => {
    const g = await import("./admin/guard.server");
    await g.requireStaff(context as never, "orders");
    const { data: o } = await g.db.from("prebook_orders").select("*").eq("id", data.id).eq("status", "paid").maybeSingle();
    if (!o) throw new Error("Only a paid booking can move on.");
    const on = STAGES.indexOf(data.stage), was = STAGES.indexOf(o.stage as Stage);
    if (on >= 2 && !o.rest_paid_at && Number(o.price) > Number(o.amount)) throw new Error(`First mark the other ₹${Number(o.price) - Number(o.amount)} as received.`);
    const now = new Date().toISOString();
    const { error } = await g.db.from("prebook_orders").update({
      stage: data.stage, ...(data.track !== undefined ? { track_url: data.track || null } : {}),
      shipped_at: on >= 2 ? o.shipped_at ?? now : null, delivered_at: on === 3 ? o.delivered_at ?? now : null,
    }).eq("id", o.id).eq("status", "paid");
    if (error) throw new Error(error.message);
    await g.logStaff(context as never, "prebook", `${bookingNo(o.id)}: ${data.stage}`);
    if (on > was && data.stage !== "booked") await (await import("./prebook.server")).mailPrebook(o.id, data.stage);
    return { ok: true };
  });

/** Notes that the rest of the price has arrived (UPI, cash or a payment link), or takes that note back. */
export const adminRestPrebook = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid(), paid: z.boolean() }).parse(d))
  .handler(async ({ data, context }) => {
    const g = await import("./admin/guard.server");
    await g.requireStaff(context as never, "orders");
    const { data: o, error } = await g.db.from("prebook_orders").update({ rest_paid_at: data.paid ? new Date().toISOString() : null }).eq("id", data.id).eq("status", "paid").in("stage", ["booked", "making"]).select("id").maybeSingle();
    if (error) throw new Error(error.message);
    if (!o) throw new Error("This booking is already shipped or not paid.");
    await g.logStaff(context as never, "prebook", `${bookingNo(o.id)}: rest ${data.paid ? "received" : "not received"}`);
    return { ok: true };
  });

/** For a booking that still says "Not paid" although the customer paid: asks Razorpay itself and books it if the money is there. */
export const adminCheckPrebook = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const g = await import("./admin/guard.server");
    await g.requireStaff(context as never, "orders");
    const { data: o } = await g.db.from("prebook_orders").select("status, razorpay_order_id").eq("id", data.id).maybeSingle();
    if (!o) throw new Error("Booking not found.");
    if (o.status !== "pending") return { ok: true };
    if (!o.razorpay_order_id) throw new Error("This person never reached the payment window.");
    const [{ razorpay }, { prebookPaid }] = await Promise.all([import("./store.server"), import("./prebook.server")]);
    const list = (await razorpay(`/orders/${o.razorpay_order_id}/payments`)) as { items?: Array<{ id: string; order_id?: string; amount?: number; currency?: string; status?: string }> };
    for (const p of list.items ?? []) if (await prebookPaid(o.razorpay_order_id, p)) return { ok: true };
    throw new Error("Razorpay has no finished payment for this booking.");
  });

/** Gives the whole booking amount back, once: through Razorpay, or only noted when it was paid by hand. */
export const adminRefundPrebook = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const g = await import("./admin/guard.server");
    await g.requireStaff(context as never, "orders");
    const { razorpay } = await import("./store.server");
    // Taken off "paid" first, so two people pressing at once can't send the money twice.
    const { data: o } = await g.db.from("prebook_orders").update({ status: "refunding" }).eq("id", data.id).eq("status", "paid").select("id, amount, razorpay_payment_id").maybeSingle();
    if (!o) throw new Error("This booking is not paid, or it was already refunded.");
    let refund: { id: string } = { id: "by hand" };
    if (o.razorpay_payment_id) try { refund = await razorpay(`/payments/${o.razorpay_payment_id}/refund`, { amount: Math.round(Number(o.amount) * 100) }); }
    catch (e) { await g.db.from("prebook_orders").update({ status: "paid" }).eq("id", o.id); throw new Error(`Razorpay didn't send the refund: ${e instanceof Error ? e.message : "please try again"}`); }
    await g.db.from("prebook_orders").update({ status: "refunded", refund_id: refund.id, refunded_at: new Date().toISOString() }).eq("id", o.id);
    await (await import("./prebook.server")).mailPrebook(o.id, "refunded");
    return { ok: true };
  });
