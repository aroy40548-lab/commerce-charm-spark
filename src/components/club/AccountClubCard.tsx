import { Crown } from "lucide-react";
import { MemberBadge } from "@/components/club/MemberBadge";
import { piecesLabel, tierPerks } from "@/components/club/perks";
import { openClub, useMembership } from "@/hooks/useMembership";
import { formatMoney } from "@/lib/catalog";

/** Account page: the member's pass, or a way to join. */
export function AccountClubCard() {
  const club = useMembership();
  if (!club.ready) return null;
  const m = club.member;
  if (m) {
    const perks = tierPerks(m.tier, { freeShipping: club.program?.freeShipping ?? true, earlyAccess: club.program?.earlyAccess ?? true });
    return (
      <section className="zk-club-box mt-5 rounded-2xl px-4 py-4 text-sm" aria-label="Your ZANKYO Club pass">
        <p className="flex items-center gap-2 font-semibold"><MemberBadge badge={m.tier.badge} className="h-5 w-5" /> {m.tier.name}</p>
        <p className="mt-1 text-xs text-muted-foreground">
          Active until {new Date(m.expiresAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })} · {m.daysLeft} day{m.daysLeft === 1 ? "" : "s"} left
        </p>
        {m.piecesLeft != null && <p className="mt-1 text-sm" data-pieces-left>{m.piecesLeft} of {m.tier.monthlyPieces} member-price pieces left this month</p>}
        <ul className="mt-2 grid gap-1 text-xs sm:grid-cols-2">{perks.map((p) => <li key={p}>• {p}</li>)}</ul>
      </section>
    );
  }
  if (!club.live || !club.headline) return null;
  return (
    <button type="button" onClick={() => openClub(club.headline?.id)} className="zk-club-box mt-5 flex w-full items-center gap-3 rounded-2xl px-4 py-3 text-left text-sm active:opacity-80">
      <Crown className="h-5 w-5 shrink-0 text-[#B8941F]" />
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">Join ZANKYO Club</span>
        <span className="block text-xs text-muted-foreground">{formatMoney(club.headline.discountPerItem)} off {piecesLabel(club.headline)} + free shipping. Passes from {formatMoney(Math.min(...club.tiers.map((t) => t.price)))}.</span>
      </span>
    </button>
  );
}
