import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Crown, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { MemberBadge } from "@/components/club/MemberBadge";
import { piecesLabel, tierPerks } from "@/components/club/perks";
import { openClub, useMembership } from "@/hooks/useMembership";
import { formatMoney } from "@/lib/catalog";
import { stopClub } from "@/lib/membership.functions";

/** Account page: the member's pass, or a way to join. */
export function AccountClubCard() {
  const club = useMembership(), qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  if (!club.ready) return null;
  const m = club.member;
  if (m) {
    const day = (s: string) => new Date(s).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
    const stop = async () => {
      if (!confirm(`Stop the autopay? No more money is taken. ${m.tier.name} stays yours until ${day(m.expiresAt)}.`)) return;
      setBusy(true);
      try { await stopClub(); await qc.invalidateQueries({ queryKey: ["club-mine"] }); toast.success("Autopay stopped"); }
      catch (e) { toast.error(e instanceof Error ? e.message : "Couldn't stop the autopay"); }
      setBusy(false);
    };
    const perks = tierPerks(m.tier, { freeShipping: club.program?.freeShipping ?? true, earlyAccess: club.program?.earlyAccess ?? true });
    return (
      <section className="zk-club-box mt-5 rounded-2xl px-4 py-4 text-sm" aria-label="Your ZANKYO Club pass">
        <p className="flex items-center gap-2 font-semibold"><MemberBadge badge={m.tier.badge} className="h-5 w-5" /> {m.tier.name}</p>
        {m.renews
          ? <div className="mt-1 flex flex-wrap items-center gap-x-4" data-renews><p>Autopay is on. {formatMoney(m.renews.amount)} is taken next on {day(m.renews.at)}.</p><button type="button" disabled={busy} onClick={() => void stop()} className="flex min-h-11 items-center gap-2 underline underline-offset-4">{busy && <Loader2 className="h-4 w-4 animate-spin" />} Stop autopay</button></div>
          : <p className="mt-1 text-xs text-muted-foreground">Active until {day(m.expiresAt)}, {m.daysLeft} day{m.daysLeft === 1 ? "" : "s"} left. It does not renew by itself.</p>}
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
