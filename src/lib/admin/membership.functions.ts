import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { exactly } from "@/lib/exact";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

// Membership edits need the Marketing section (passes are a marketing program).
async function guard(context: unknown, edit = false) {
  const g = await import("./guard.server");
  const me = await g.requireStaff(context as never, edit ? "marketing" : undefined);
  return { me, db: g.db };
}

const COUNTED = ["paid", "confirmed", "shipped", "delivered"];

export const adminGetMembership = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { db } = await guard(context);
    const { programStatus } = await import("../membership");
    const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString();
    const nowIso = new Date().toISOString();
    const [{ data: s }, { data: tiers }, { data: live }, { data: paidMonth }, { data: savings }] = await Promise.all([
      db.from("store_settings").select("membership_enabled, membership_schedule_start, membership_schedule_end, tryon_members_only, tryon_free_until, tryon_lock_modal, membership_free_shipping, membership_early_access").eq("id", 1).single(),
      db.from("membership_tiers").select("*").order("sort_order"),
      db.from("user_memberships").select("user_id, tier_id").eq("status", "active").lte("starts_at", nowIso).gt("expires_at", nowIso).limit(50000),
      db.from("user_memberships").select("amount").eq("status", "active").neq("source", "grant").gte("created_at", monthStart).limit(50000),
      db.from("orders").select("member_discount").in("status", COUNTED).gt("member_discount", 0).limit(50000),
    ]);
    const perTier = new Map<string, Set<string>>();
    for (const m of live ?? []) { const set = perTier.get(m.tier_id) ?? new Set(); set.add(m.user_id); perTier.set(m.tier_id, set); }
    return {
      settings: {
        enabled: s?.membership_enabled ?? true,
        start: s?.membership_schedule_start ?? null,
        end: s?.membership_schedule_end ?? null,
        tryonMembersOnly: !!s?.tryon_members_only,
        tryonFreeUntil: s?.tryon_free_until ?? null,
        tryonLockModal: s?.tryon_lock_modal ?? true,
        freeShipping: s?.membership_free_shipping ?? true,
        earlyAccess: s?.membership_early_access ?? true,
      },
      status: programStatus({ enabled: s?.membership_enabled ?? true, start: s?.membership_schedule_start ?? null, end: s?.membership_schedule_end ?? null }),
      tiers: (tiers ?? []).map((t) => ({ ...t, price: Number(t.price), discount_per_item: Number(t.discount_per_item), affiliate_rate: t.affiliate_rate == null ? null : Number(t.affiliate_rate), feed_boost: Number(t.feed_boost), members: perTier.get(t.id)?.size ?? 0 })),
      stats: {
        activeMembers: new Set((live ?? []).map((m) => m.user_id)).size,
        revenueThisMonth: (paidMonth ?? []).reduce((n, r) => n + Number(r.amount), 0),
        totalSavings: (savings ?? []).reduce((n, r) => n + Number(r.member_discount), 0),
      },
    };
  });

export const adminUpdateMembershipSettings = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({
    enabled: z.boolean(),
    start: z.string().datetime({ offset: true }).nullable(),
    end: z.string().datetime({ offset: true }).nullable(),
    tryonMembersOnly: z.boolean(),
    tryonFreeUntil: z.string().datetime({ offset: true }).nullable(),
    tryonLockModal: z.boolean(),
    freeShipping: z.boolean(),
    earlyAccess: z.boolean(),
  }).refine((d) => !d.start || !d.end || Date.parse(d.end) > Date.parse(d.start), "End time must be after the start time").parse(d))
  .handler(async ({ data, context }) => {
    const { db } = await guard(context, true);
    const { error } = await db.from("store_settings").update({
      membership_enabled: data.enabled, membership_schedule_start: data.start, membership_schedule_end: data.end,
      tryon_members_only: data.tryonMembersOnly, tryon_free_until: data.tryonFreeUntil, tryon_lock_modal: data.tryonLockModal,
      membership_free_shipping: data.freeShipping, membership_early_access: data.earlyAccess,
      updated_at: new Date().toISOString(),
    }).eq("id", 1);
    if (error) throw new Error("Couldn't save membership settings");
    (await import("@/lib/remember.server")).forget("club:");
    return { ok: true };
  });

const tierInput = z.object({
  id: z.string().uuid().optional(),
  slug: z.string().trim().toLowerCase().regex(/^[a-z0-9-]{2,40}$/, "Short id: letters, numbers, dashes"),
  name: z.string().trim().min(2).max(40),
  badge: z.enum(["silver", "gold", "obsidian"]),
  price: z.number().min(0).max(100000),
  duration_days: z.number().int().min(1).max(3650),
  discount_per_item: z.number().min(0).max(100000),
  monthly_pieces: z.number().int().min(1).max(1000).nullish(),
  affiliate_rate: z.number().min(0).max(50).nullable(),
  early_drop_hours: z.number().int().min(0).max(720),
  feed_boost: z.number().min(1).max(10),
  free_shipping: z.boolean(),
  vault_access: z.boolean(),
  is_active: z.boolean(),
  sort_order: z.number().int().min(0).max(100),
});

export const adminSaveTier = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => tierInput.parse(d))
  .handler(async ({ data, context }) => {
    const { db } = await guard(context, true);
    const { id, monthly_pieces, ...rest } = data;
    const row = { ...rest, ...(monthly_pieces !== undefined ? { monthly_pieces } : {}) };
    const { error } = id ? await db.from("membership_tiers").update(row).eq("id", id) : await db.from("membership_tiers").insert(row);
    if (error) throw new Error(/monthly_pieces/.test(error.message) ? "Database update pending. Run safety.sql first." : error.code === "23505" ? "Another tier already uses that short id." : "Couldn't save tier");
    (await import("@/lib/remember.server")).forget("club:");
    await (await import("./guard.server")).logStaff(context as never, "Changed a Club pass", `${data.name}: ₹${data.price}, ₹${data.discount_per_item} off`);
    return { ok: true };
  });

export const adminListMembers = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ q: z.string().trim().max(100).optional(), show: z.enum(["active", "all"]).default("active") }).parse(d))
  .handler(async ({ data, context }) => {
    const { db } = await guard(context);
    let query = db.from("user_memberships")
      .select("id, user_id, status, source, amount, starts_at, expires_at, created_at, granted_by, membership_tiers(name, badge)")
      .neq("status", "pending").order("created_at", { ascending: false }).limit(1000);
    if (data.show === "active") query = query.eq("status", "active").gt("expires_at", new Date().toISOString());
    const { data: rows } = await query;
    const ids = [...new Set((rows ?? []).map((r) => r.user_id))];
    const [{ data: profiles }, { data: saved }] = await Promise.all([
      ids.length ? db.from("profiles").select("id, email, username, full_name, phone").in("id", ids) : Promise.resolve({ data: [] as Array<{ id: string; email: string | null; username: string | null; full_name: string | null; phone: string | null }> }),
      ids.length ? db.from("orders").select("user_id, member_discount").in("user_id", ids).in("status", COUNTED).gt("member_discount", 0) : Promise.resolve({ data: [] as Array<{ user_id: string | null; member_discount: number }> }),
    ]);
    const who = new Map((profiles ?? []).map((p) => [p.id, p]));
    const savings = new Map<string, number>();
    for (const o of saved ?? []) if (o.user_id) savings.set(o.user_id, (savings.get(o.user_id) ?? 0) + Number(o.member_discount));
    const needle = data.q?.toLowerCase().replace(/^@/, "");
    return (rows ?? []).map((r) => {
      const p = who.get(r.user_id);
      return {
        id: r.id, userId: r.user_id, tier: r.membership_tiers?.name ?? "", badge: r.membership_tiers?.badge ?? "silver",
        status: r.status, source: r.source, amount: Number(r.amount), startsAt: r.starts_at, expiresAt: r.expires_at, createdAt: r.created_at, grantedBy: r.granted_by,
        email: p?.email ?? "", username: p?.username ?? null, name: p?.full_name ?? "", phone: p?.phone ?? null, saved: savings.get(r.user_id) ?? 0,
      };
    }).filter((m) => !needle || `${m.email} ${m.username ?? ""} ${m.name} ${m.phone ?? ""}`.toLowerCase().includes(needle));
  });

/** Give (or extend) a pass by hand — for influencers, ambassadors and support fixes. */
export const adminGrantMembership = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({
    who: z.string().trim().min(2).max(120),
    tierId: z.string().uuid(),
    days: z.number().int().min(1).max(3650).nullable(),
    note: z.string().trim().max(200).optional(),
  }).parse(d))
  .handler(async ({ data, context }) => {
    const { me, db } = await guard(context, true);
    const w = data.who.replace(/^@/, "");
    const byEmail = w.includes("@");
    const { data: p } = byEmail
      ? await db.from("profiles").select("id").eq("email", w.toLowerCase()).maybeSingle()
      : await db.from("profiles").select("id").ilike("username", exactly(w)).maybeSingle();
    if (!p) throw new Error(byEmail ? "No customer with that email has signed in yet." : "No customer with that username.");
    const { data: row, error } = await db.from("user_memberships").insert({
      user_id: p.id, tier_id: data.tierId, source: "grant", amount: 0, days: data.days, granted_by: me.email, note: data.note || null,
    }).select("id").single();
    if (error) throw new Error("Couldn't grant the pass");
    const { data: ok } = await db.rpc("activate_membership", { _membership_id: row.id, _payment_id: null as unknown as string });
    if (!ok) throw new Error("Couldn't switch on the pass");
    (await import("@/lib/remember.server")).forget("club:");
    await (await import("./guard.server")).logStaff(context as never, "Gave a Club pass", data.who);
    return { ok: true };
  });

export const adminCancelMembership = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { me, db } = await guard(context, true);
    const { data: m } = await db.from("user_memberships").update({ status: "cancelled", note: `Cancelled by ${me.email}` }).eq("id", data.id).select("user_id").single();
    if (m) await db.rpc("refresh_member_badge", { _user: m.user_id });
    if (m && !(await (await import("@/lib/clubPay.server")).stopAllFor(m.user_id))) throw new Error("The pass has ended, but its autopay is still on. Stop it in Razorpay → Subscriptions.");
    (await import("@/lib/remember.server")).forget("club:");
    await (await import("./guard.server")).logStaff(context as never, "Ended a Club pass", "");
    return { ok: true };
  });
