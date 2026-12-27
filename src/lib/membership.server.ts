import { supabaseAdmin as db } from "@/integrations/supabase/client.server";
import { monthStart, piecesUsed, programStatus, type MemberBadge, type PublicTier } from "./membership";

type TierRow = {
  id: string; slug: string; name: string; badge: string; price: number; duration_days: number; discount_per_item: number;
  affiliate_rate: number | null; early_drop_hours: number; feed_boost: number; free_shipping: boolean; vault_access: boolean;
  monthly_pieces?: number | null;
};
/** Everything, so the Club also works in the moment before a new column is added to the database. */
export const TIER_COLS = "*";
/** The agreed monthly pieces, used until the database has its own number. */
const AGREED: Record<string, number> = { silver: 3, gold: 5, obsidian: 10 };

export function toTier(t: TierRow): PublicTier {
  return {
    id: t.id, slug: t.slug, name: t.name, badge: t.badge as MemberBadge, price: Number(t.price), durationDays: t.duration_days,
    discountPerItem: Number(t.discount_per_item), monthlyPieces: t.monthly_pieces === undefined ? AGREED[t.badge] ?? null : t.monthly_pieces, affiliateRate: t.affiliate_rate == null ? null : Number(t.affiliate_rate),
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
  return { id: m.id, expiresAt: m.expires_at!, startsAt: m.starts_at!, orderId: m.order_id ?? null, autopay: m.source === "autopay", tier: toTier(t) };
}

/** How many pieces still get the member discount this month. Null = no limit. Cancelled and refunded orders give theirs back. */
export async function piecesLeft(userId: string, m: { startsAt: string; orderId: string | null; autopay?: boolean; tier: PublicTier }) {
  if (m.tier.monthlyPieces === null) return null;
  // Every autopay payment starts a new pass and with it a new month; a calendar month can be 31 days long.
  const from = m.autopay ? new Date(m.startsAt).toISOString() : monthStart(m.startsAt), COUNT = ["paid", "confirmed", "shipped", "delivered"], COLS = "id, member_discount, member_tier";
  const [{ data: rows, error }, { data: tiers }, first] = await Promise.all([
    db.from("orders").select(COLS).eq("user_id", userId).in("status", COUNT).gt("member_discount", 0).gte("created_at", from),
    db.from("membership_tiers").select("slug, discount_per_item"),
    // A pass bought together with an order starts a moment after that order was made.
    m.orderId && from === new Date(m.startsAt).toISOString() ? db.from("orders").select(COLS).eq("id", m.orderId).in("status", COUNT).gt("member_discount", 0) : Promise.resolve({ data: [] }),
  ]);
  if (error) throw new Error("Couldn't check your Club pass. Please try again.");
  const all = new Map([...(rows ?? []), ...(first.data ?? [])].map((o) => [o.id, o])), per = new Map((tiers ?? []).map((t) => [t.slug, Number(t.discount_per_item)]));
  return Math.max(0, m.tier.monthlyPieces - piecesUsed([...all.values()], (slug) => per.get(slug ?? "") ?? m.tier.discountPerItem));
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
