import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/** Public: is the Club on sale, which tiers, and the countdown end. */
export const getMembershipProgram = createServerFn({ method: "GET" }).handler(async () => {
  const { loadProgram } = await import("./membership.server");
  // For showing the passes. Buying one reads the program again.
  return (await import("./remember.server")).remember("club:program", 15_000, loadProgram);
});

/** Signed-in shopper's live pass (null if none). */
export const getMyMembership = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { activeMembership, piecesLeft } = await import("./membership.server");
    const m = await activeMembership(context.userId);
    if (!m) return null;
    return { ...m, piecesLeft: await piecesLeft(context.userId, m), daysLeft: Math.max(0, Math.ceil((Date.parse(m.expiresAt) - Date.now()) / 86_400_000)) };
  });

/** Starts a Razorpay payment for a pass. The pass only goes live after the payment is verified. */
export const createMembershipOrder = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ tierId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { loadProgram } = await import("./membership.server");
    const { razorpay, razorpayKeyId, razorpayConfigured } = await import("./store.server");
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const program = await loadProgram();
    if (program.status !== "live") throw new Error("ZANKYO Club passes aren't on sale right now.");
    const tier = program.tiers.find((t) => t.id === data.tierId);
    if (!tier) throw new Error("That pass isn't available anymore.");
    const email = String((context.claims as { email?: string }).email ?? "");

    await (await import("./account.server")).assertCanOrder(db, context.userId, email);

    if (tier.price <= 0) {
      const { data: row, error } = await db.from("user_memberships").insert({ user_id: context.userId, tier_id: tier.id, amount: 0, source: "purchase" }).select("id").single();
      if (error) throw new Error("Couldn't start your pass");
      await db.rpc("activate_membership", { _membership_id: row.id, _payment_id: null as unknown as string });
      return { kind: "done" as const };
    }
    if (!razorpayConfigured()) throw new Error("Online payment isn't switched on yet. Please try again later.");

    const { data: row, error } = await db.from("user_memberships")
      .insert({ user_id: context.userId, tier_id: tier.id, amount: tier.price, source: "purchase" }).select("id").single();
    if (error) throw new Error("Couldn't start your pass");
    const rzp = await razorpay("/orders", {
      amount: Math.round(tier.price * 100), currency: "INR", receipt: `club-${row.id.slice(0, 8)}`,
      notes: { membership_id: row.id, tier: tier.slug },
    });
    await db.from("user_memberships").update({ razorpay_order_id: rzp.id }).eq("id", row.id);
    return {
      kind: "razorpay" as const, membershipId: row.id, razorpayOrderId: rzp.id as string, amount: rzp.amount as number,
      keyId: razorpayKeyId(), email, tierName: tier.name,
    };
  });

export const verifyMembershipPayment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({
    membershipId: z.string().uuid(), razorpay_order_id: z.string().max(100), razorpay_payment_id: z.string().max(100), razorpay_signature: z.string().max(200),
  }).parse(d))
  .handler(async ({ data, context }) => {
    const { checkPayment, verifyPaymentSignature } = await import("./store.server");
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const { data: m } = await db.from("user_memberships").select("id, user_id, razorpay_order_id, amount").eq("id", data.membershipId).maybeSingle();
    if (!m || m.user_id !== context.userId || m.razorpay_order_id !== data.razorpay_order_id) throw new Error("Pass not found");
    if (!verifyPaymentSignature(data.razorpay_order_id, data.razorpay_payment_id, data.razorpay_signature)) throw new Error("Payment could not be verified");
    await checkPayment(data.razorpay_payment_id, data.razorpay_order_id, Number(m.amount));
    const { data: ok } = await db.rpc("activate_membership", { _membership_id: m.id, _payment_id: data.razorpay_payment_id });
    if (!ok) throw new Error("We couldn't switch on your pass. If money was taken, contact help@zankyo.in.");
    return { ok: true };
  });

/** Drops the shopper can see early or in the Vault, based on their pass. */
export const getMyDropAccess = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { activeMembership, loadProgram } = await import("./membership.server");
    const [m, program] = await Promise.all([activeMembership(context.userId), loadProgram()]);
    if (!m) return { earlyHours: 0, vault: [] as VaultDrop[] };
    const earlyHours = program.earlyAccess ? m.tier.earlyDropHours : 0;
    let vault: VaultDrop[] = [];
    if (m.tier.vaultAccess) {
      const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
      const since = new Date(Date.now() - 14 * 864e5).toISOString();
      const { data } = await db.from("drops").select("id, title, description, image_url, product_handle, drop_at, whatsapp_url, active, vip_only")
        .eq("active", true).eq("vip_only", true).gte("drop_at", since).order("drop_at");
      vault = data ?? [];
    }
    return { earlyHours, vault };
  });

type VaultDrop = { id: string; title: string; description: string; image_url: string | null; product_handle: string | null; drop_at: string; whatsapp_url: string | null; active: boolean; vip_only: boolean };
