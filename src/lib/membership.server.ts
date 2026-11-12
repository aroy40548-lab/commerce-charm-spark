import { supabaseAdmin as db } from "@/integrations/supabase/client.server";
import { programStatus, type MemberBadge, type PublicTier } from "./membership";

type TierRow = {
  id: string; slug: string; name: string; badge: string; price: number; duration_days: number; discount_per_item: number;
  affiliate_rate: number | null; early_drop_hours: number; feed_boost: number; free_shipping: boolean; vault_access: boolean;
};
export const TIER_COLS = "id, slug, name, badge, price, duration_days, discount_per_item, affiliate_rate, early_drop_hours, feed_boost, free_shipping, vault_access";

export function toTier(t: TierRow): PublicTier {
  return {
    id: t.id, slug: t.slug, name: t.name, badge: t.badge as MemberBadge, price: Number(t.price), durationDays: t.duration_days,
    discountPerItem: Number(t.discount_per_item), affiliateRate: t.affiliate_rate == null ? null : Number(t.affiliate_rate),
    earlyDropHours: t.early_drop_hours, feedBoost: Number(t.feed_boost), freeShipping: t.free_shipping, vaultAccess: t.vault_access,
  };
}

/** Program switch, schedule and the tiers on sale. */
export async function loadProgram() {
  const [{ data: s }, { data: tiers }] = await Promise.all([
    db.from("store_settings").select("membership_enabled, membership_schedule_start, membership_schedule_end, tryon_members_only, tryon_free_until, tryon_lock_modal, membership_free_shipping, membership_early_access").eq("id", 1).single(),
    db.from("membership_tiers").select(TIER_COLS).eq("is_active", true).order("sort_order"),
  ]);
  const settings = {
    enabled: s?.membership_enabled ?? false,
    start: s?.membership_schedule_start ?? null,
    end: s?.membership_schedule_end ?? null,
  };
  return {
    status: programStatus(settings),
    startsAt: settings.start,
    endsAt: settings.end,
    // Raw switch + end date; the storefront applies tryOnMode() itself so the switch flips at the exact moment.
    tryonMembersOnly: !!s?.tryon_members_only,
    tryonFreeUntil: s?.tryon_free_until ?? null,
    tryonLockModal: s?.tryon_lock_modal ?? true,
    freeShipping: s?.membership_free_shipping ?? true,
    earlyAccess: s?.membership_early_access ?? true,
    tiers: (tiers ?? []).map(toTier),
  };
}

/** The shopper's best live pass with its perks, or null. Perks keep working for paying members even if sales are paused. */
export async function activeMembership(userId: string | null | undefined) {
  if (!userId) return null;
  const { data: m } = await db.rpc("active_membership", { _user: userId });
  if (!m?.id) return null;
  const { data: t } = await db.from("membership_tiers").select(TIER_COLS).eq("id", m.tier_id).single();
  if (!t) return null;
  return { id: m.id, expiresAt: m.expires_at!, startsAt: m.starts_at!, tier: toTier(t) };
}

/** Feed boost per badge, for weighting social posts and reels by members. */
export async function boostByBadge() {
  const { data } = await db.from("membership_tiers").select("badge, feed_boost").eq("is_active", true);
  const map = new Map<string, number>();
  for (const r of data ?? []) map.set(r.badge, Math.max(map.get(r.badge) ?? 1, Number(r.feed_boost)));
  return map;
}

export function badgeBoost(map: Map<string, number>, badge: string | null | undefined, until: string | null | undefined) {
  if (!badge || !until || Date.parse(until) <= Date.now()) return 1;
  return map.get(badge) ?? 1;
}
