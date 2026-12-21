import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { useMembership } from "@/hooks/useMembership";
import { getAffiliateProgram, getMyAffiliate } from "@/lib/affiliate.functions";

/**
 * The partner commission this shopper earns, shown the same way everywhere.
 * Same rule as the database when it pays (commit_order): the person's own rate set in Admin, or else the store's rate,
 * and a ZANKYO Club pass with a higher rate (Obsidian VIP 4%) wins while it is active.
 */
export function usePartnerRate() {
  const { user } = useAuth();
  const club = useMembership();
  const program = useQuery({ queryKey: ["affiliate-program"], queryFn: () => getAffiliateProgram() });
  const me = useQuery({ queryKey: ["my-affiliate"], enabled: !!user, queryFn: () => getMyAffiliate() });
  const base = program.data?.rate ?? 2;
  const custom = me.data?.affiliate.commission_rate;
  const own = custom != null ? Number(custom) : base;
  const member = club.member?.tier.affiliateRate ?? me.data?.memberRate ?? null;
  const fromClub = member != null && member > own;
  return { rate: fromClub ? member : own, base, perk: fromClub ? club.member?.tier.name ?? me.data?.memberTierName ?? null : null, program: program.data };
}
