import { Star } from "lucide-react";
import { MemberBadge } from "@/components/club/MemberBadge";
import { openClub, useMembership } from "@/hooks/useMembership";
import { formatMoney } from "@/lib/catalog";
import { memberPrice } from "@/lib/membership";

const PILL: Record<string, string> = { silver: "Silver member price", gold: "Gold member price", obsidian: "VIP member price" };

/**
 * Price line. Members see the base price struck through and their member price in metallic gold;
 * everyone else sees the normal price (with any compare-at price).
 */
export function ClubPriceTag({ amount, compareAt, size = "sm" }: { amount: number; compareAt?: number | null | undefined; size?: "sm" | "lg" }) {
  const { member } = useMembership();
  const big = size === "lg";
  if (member && member.tier.discountPerItem > 0) {
    const mp = memberPrice(amount, member.tier.discountPerItem);
    return (
      <span className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
        <span className={`line-through opacity-50 ${big ? "text-base" : "text-xs"}`}>{formatMoney(amount)}</span>
        <span className={`zk-club-price font-bold ${big ? "text-2xl" : "text-sm"}`}>{formatMoney(mp)}</span>
        {big && (
          <span className="zk-label zk-club-pill inline-flex items-center gap-1 rounded-[3px] px-2 py-0.5 text-[10px] shadow-[2px_2px_0_#7A5E0C]">
            <Star className="h-3 w-3 fill-current" aria-hidden="true" /> {PILL[member.tier.badge] ?? "Member price"}
          </span>
        )}
      </span>
    );
  }
  return (
    <span className="flex items-baseline gap-2">
      <span className={`font-mono font-bold tabular-nums ${big ? "text-2xl" : "text-sm"}`}>{formatMoney(amount)}</span>
      {compareAt != null && compareAt > amount && <span className={`text-muted-foreground line-through ${big ? "text-sm" : "text-xs"}`}>{formatMoney(compareAt)}</span>}
    </span>
  );
}

/** Product page anchor above "Add to cart": what this exact piece costs with a pass. */
export function ClubPriceBox({ amount }: { amount: number }) {
  const club = useMembership();
  if (!club.ready) return null;
  if (club.member) {
    const save = Math.min(club.member.tier.discountPerItem, amount);
    if (save <= 0) return null;
    return (
      <p className="zk-club-box mt-4 flex items-center gap-2 rounded-xl px-3 py-2 text-sm">
        <MemberBadge badge={club.member.tier.badge} className="h-4 w-4" />
        You save <b className="zk-club-gold">{formatMoney(save)}</b> on this piece — applied automatically at checkout.
      </p>
    );
  }
  const t = club.headline;
  if (!club.live || !t || t.discountPerItem <= 0) return null;
  const save = Math.min(t.discountPerItem, amount);
  const unlock = club.tiers.filter((x) => x.discountPerItem >= t.discountPerItem).sort((a, b) => a.price - b.price);
  const best = unlock[0] ?? t;
  const brand = /zankyo/i.test(best.name) ? best.name : `ZANKYO ${best.name}`;
  return (
    <div className="zk-club-box mt-5 rounded-2xl p-4">
      <p className="zk-label flex items-center gap-1.5 text-[11px] zk-club-gold"><Star className="h-3.5 w-3.5 fill-current" /> ZANKYO Club member pricing</p>
      <p className="mt-2 flex flex-wrap items-baseline gap-x-2">
        <span className="text-sm line-through opacity-50">{formatMoney(amount)}</span>
        <span className="zk-club-price text-xl font-bold">{formatMoney(memberPrice(amount, t.discountPerItem))}</span>
      </p>
      <p className="mt-2 text-sm">
        Save <b className="zk-club-gold">{formatMoney(save)}</b> on this piece right now with <b>{brand}</b>.
      </p>
      {unlock.length > 1 && (
        <p className="mt-1 text-xs text-muted-foreground">
          Unlock with {unlock.map((x, i) => (
            <span key={x.id}>{i > 0 && (i === unlock.length - 1 ? " or " : ", ")}<b className="text-foreground">{x.name}</b> ({formatMoney(x.price)})</span>
          ))}
        </p>
      )}
      <button
        type="button" onClick={() => openClub(best.id)}
        className="zk-label mt-3 flex min-h-11 w-full items-center justify-center rounded-full border border-[#D4AF37] text-[11px] transition-colors hover:bg-[#F3C74D]/15"
      >
        Get pass &amp; save now — {formatMoney(best.price)}
      </button>
    </div>
  );
}
