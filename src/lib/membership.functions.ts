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
    const { autopayOf, syncSub } = await import("./clubPay.server");
    const [found, pay] = await Promise.all([activeMembership(context.userId), autopayOf(context.userId)]);
    let m = found;
    if (!m && pay?.status === "active" && (await (await import("./turns.server")).takeTurn("club-sync", context.userId, 3, 600))) {
      // Autopay is on but the pass has ended: maybe Razorpay's message got lost.
      await syncSub(pay.subscription_id).catch((e) => console.error("club sync", e instanceof Error ? e.message : e));
      m = await activeMembership(context.userId);
    }
    if (!m) return null;
    return { ...m, renews: pay && pay.status !== "halted" && pay.current_end ? { at: pay.current_end, amount: Number(pay.amount) } : null, piecesLeft: await piecesLeft(context.userId, m), daysLeft: Math.max(0, Math.ceil((Date.parse(m.expiresAt) - Date.now()) / 86_400_000)) };
  });

/** Starts autopay for a pass. The pass only goes live after Razorpay says that the first month is paid. */
export const startClub = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ tierId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { activeMembership, loadProgram } = await import("./membership.server");
    const { razorpayKeyId, razorpayConfigured } = await import("./store.server");
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const program = await loadProgram();
    if (program.status !== "live") throw new Error("ZANKYO Club passes aren't on sale right now.");
    const tier = program.tiers.find((t) => t.id === data.tierId);
    if (!tier) throw new Error("That pass isn't available anymore.");
    const email = String((context.claims as { email?: string }).email ?? "");
    await (await import("./account.server")).assertCanOrder(db, context.userId, email);
    if (await activeMembership(context.userId)) throw new Error("You already have a ZANKYO Club pass.");

    if (tier.price <= 0) {
      const { data: row, error } = await db.from("user_memberships").insert({ user_id: context.userId, tier_id: tier.id, amount: 0, source: "purchase" }).select("id").single();
      if (error) throw new Error("Couldn't start your pass");
      await db.rpc("activate_membership", { _membership_id: row.id, _payment_id: null as unknown as string });
      return { kind: "done" as const };
    }
    if (!razorpayConfigured()) throw new Error("Online payment isn't switched on yet. Please try again later.");
    if (!(await (await import("./turns.server")).takeTurn("club-start", context.userId, 10, 3600))) throw new Error("Too many tries. Please try again in an hour.");
    const subscriptionId = await (await import("./clubPay.server")).startAutopay(context.userId, tier);
    return { kind: "autopay" as const, subscriptionId, keyId: razorpayKeyId(), email, tierName: tier.name };
  });

/** After the payment window: checks Razorpay's signature, then asks Razorpay itself whether the month is paid. */
export const confirmClub = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ razorpay_subscription_id: z.string().regex(/^sub_[A-Za-z0-9]{1,40}$/), razorpay_payment_id: z.string().max(100), razorpay_signature: z.string().max(200) }).parse(d))
  .handler(async ({ data, context }) => {
    const { verifySubscriptionSignature } = await import("./store.server");
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const { data: s } = await db.from("club_subscriptions").select("user_id, status").eq("subscription_id", data.razorpay_subscription_id).maybeSingle();
    if (!s || s.user_id !== context.userId) throw new Error("Pass not found");
    if (!verifySubscriptionSignature(data.razorpay_subscription_id, data.razorpay_payment_id, data.razorpay_signature)) throw new Error("Payment could not be verified");
    await db.from("club_subscriptions").update({ status: "active" }).eq("subscription_id", data.razorpay_subscription_id).eq("status", "created");
    const { syncSub } = await import("./clubPay.server");
    for (let i = 0; i < 4; i++) {
      if (i) await new Promise((r) => setTimeout(r, 1500));
      if (await syncSub(data.razorpay_subscription_id).catch((e) => { console.error("club sync", e instanceof Error ? e.message : e); return false; })) return { on: true };
    }
    // UPI can take a few minutes. Razorpay's own message then switches the pass on.
    return { on: false };
  });

export const stopClub = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { autopayOf, stopSub } = await import("./clubPay.server"), s = await autopayOf(context.userId);
    if (s) await stopSub(s.subscription_id);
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
