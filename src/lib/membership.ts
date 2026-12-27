/** ZANKYO Club rules shared by the server and the storefront. All amounts are in rupees. */

export type MemberBadge = "silver" | "gold" | "obsidian";
export const BADGES: ReadonlyArray<{ value: MemberBadge; label: string }> = [
  { value: "silver", label: "Silver star" },
  { value: "gold", label: "Glowing gold star" },
  { value: "obsidian", label: "Obsidian crown" },
];

export interface PublicTier {
  id: string;
  slug: string;
  name: string;
  badge: MemberBadge;
  price: number;
  durationDays: number;
  discountPerItem: number;
  /** Pieces a month that get the discount. Null = no limit. */
  monthlyPieces: number | null;
  affiliateRate: number | null;
  earlyDropHours: number;
  feedBoost: number;
  freeShipping: boolean;
  vaultAccess: boolean;
}

export type ProgramStatus = "live" | "scheduled" | "paused" | "ended";

/** Master switch + optional IST schedule window. */
export function programStatus(
  s: { enabled: boolean; start: string | null; end: string | null },
  now = Date.now(),
): ProgramStatus {
  if (!s.enabled) return "paused";
  if (s.start && Date.parse(s.start) > now) return "scheduled";
  if (s.end && Date.parse(s.end) <= now) return "ended";
  return "live";
}

export type TryOnMode = "public" | "public_until" | "members" | "members_auto";

/**
 * Who may use Live try-on (Decart).
 * - membersOnly on → members only (admin set it by hand).
 * - freeUntil set and passed → members only automatically.
 * - otherwise free for everyone (with or without an end date).
 */
export function tryOnMode(s: { membersOnly: boolean; freeUntil: string | null }, now = Date.now()): TryOnMode {
  if (s.membersOnly) return "members";
  if (!s.freeUntil) return "public";
  return Date.parse(s.freeUntil) <= now ? "members_auto" : "public_until";
}

export const tryOnMembersOnly = (mode: TryOnMode) => mode === "members" || mode === "members_auto";

/** Whole days left until a moment (0 once it has passed). */
export function daysUntil(iso: string, now = Date.now()) {
  return Math.max(0, Math.ceil((Date.parse(iso) - now) / 86_400_000));
}

/** Flat ₹ off each piece, never taking a piece below ₹0, on at most `pieces` pieces: the ones that save the most. */
export function memberDiscount(items: ReadonlyArray<{ price: number; quantity: number }>, perItem: number, pieces: number | null = null) {
  if (perItem <= 0) return 0;
  let left = pieces ?? Infinity, sum = 0;
  for (const i of [...items].sort((a, b) => b.price - a.price)) {
    const n = Math.min(left, Math.max(0, Math.floor(i.quantity)));
    sum += Math.min(perItem, Math.max(i.price, 0)) * n; left -= n;
    if (left <= 0) break;
  }
  return sum;
}

/** What a member still saves on one more piece: nothing once this month's pieces are used. */
export const memberOff = (m: { tier: PublicTier; piecesLeft?: number | null }) => (m.piecesLeft === 0 ? 0 : m.tier.discountPerItem);

/** Start of the running month of a pass; every 30 days the count starts again. */
export function monthStart(startsAt: string, now = Date.now()) {
  const s = Date.parse(startsAt), month = 30 * 86_400_000;
  return new Date(s + Math.max(0, Math.floor((now - s) / month)) * month).toISOString();
}

/** Discounted pieces in past orders, read back from the discount each order got. */
export function piecesUsed(orders: ReadonlyArray<{ member_discount: number; member_tier: string | null }>, perItem: (slug: string | null) => number) {
  return orders.reduce((n, o) => { const p = perItem(o.member_tier); return n + (p > 0 ? Math.ceil(Number(o.member_discount) / p) : 0); }, 0);
}

/** Price of one item for a member. */
export function memberPrice(price: number, perItem: number) {
  return Math.max(price - Math.max(perItem, 0), 0);
}

/**
 * Checkout nudge: the pass that saves the shopper the most on this bag, after paying for it.
 * Only offered when it saves them real money.
 */
export function bestNudge(tiers: ReadonlyArray<PublicTier>, items: ReadonlyArray<{ price: number; quantity: number }>) {
  let best: { tier: PublicTier; saving: number; net: number } | null = null;
  for (const tier of tiers) {
    const saving = memberDiscount(items, tier.discountPerItem, tier.monthlyPieces);
    const net = saving - tier.price;
    if (net <= 0) continue;
    if (!best || net > best.net || (net === best.net && tier.price < best.tier.price)) best = { tier, saving, net };
  }
  return best;
}

/** The tier a product page should advertise: biggest per-item saving, cheapest first on ties. */
export function headlineTier(tiers: ReadonlyArray<PublicTier>) {
  return [...tiers].sort((a, b) => b.discountPerItem - a.discountPerItem || a.price - b.price)[0] ?? null;
}

/** When a member may shop a drop (early access moves it earlier). */
export function dropOpensAt(dropAt: string, earlyHours: number) {
  return new Date(Date.parse(dropAt) - Math.max(earlyHours, 0) * 3_600_000).toISOString();
}

/** A profile's cached badge, only while the pass is still running. */
export function liveBadge(badge: string | null | undefined, until: string | null | undefined, now = Date.now()): MemberBadge | null {
  if (!badge || !until || Date.parse(until) <= now) return null;
  return badge === "silver" || badge === "gold" || badge === "obsidian" ? badge : null;
}

export function durationLabel(days: number) {
  if (days % 365 === 0) return days === 365 ? "1 year" : `${days / 365} years`;
  if (days % 30 === 0) return days === 30 ? "1 month" : `${days / 30} months`;
  return `${days} days`;
}

/** "1 hour", "24 hours", "2 days" — how early a member can shop a drop. */
export function earlyLabel(hours: number) {
  if (hours === 24) return "24 hours";
  if (hours > 24 && hours % 24 === 0) return `${hours / 24} days`;
  return `${hours} hour${hours === 1 ? "" : "s"}`;
}
