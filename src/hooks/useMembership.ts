import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { getMembershipProgram, getMyMembership } from "@/lib/membership.functions";
import { headlineTier } from "@/lib/membership";

export const OPEN_CLUB_EVENT = "zk-open-club";
/** Opens the ZANKYO Club join sheet from anywhere (optionally pre-selecting a tier). */
export function openClub(tierId?: string) {
  window.dispatchEvent(new CustomEvent(OPEN_CLUB_EVENT, { detail: { tierId } }));
}

/** Club program (public) + the signed-in shopper's pass. */
export function useMembership() {
  const { user, loading } = useAuth();
  const program = useQuery({ queryKey: ["club-program"], queryFn: () => getMembershipProgram(), staleTime: 60_000, refetchOnWindowFocus: true });
  const mine = useQuery({ queryKey: ["club-mine", user?.id], enabled: !!user, queryFn: () => getMyMembership(), staleTime: 60_000 });
  const p = program.data;
  const member = mine.data ?? null;
  return {
    program: p,
    live: p?.status === "live",
    tiers: p?.tiers ?? [],
    headline: p ? headlineTier(p.tiers) : null,
    member,
    /** True once we know whether the shopper is a member (avoids flashing promos at members). */
    ready: !!p && !loading && (!user || mine.isFetched),
    signedIn: !!user,
  };
}
