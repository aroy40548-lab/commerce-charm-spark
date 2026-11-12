import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { getMembershipProgram, getMyMembership } from "@/lib/membership.functions";
import { headlineTier, tryOnMembersOnly, tryOnMode } from "@/lib/membership";

export const OPEN_CLUB_EVENT = "zk-open-club";
export const OPEN_TRYON_LOCK_EVENT = "zk-open-tryon-lock";
/** Opens the "Club exclusive" try-on popup (shown to non-members once try-on is members only). */
export function openTryOnLock() {
  window.dispatchEvent(new Event(OPEN_TRYON_LOCK_EVENT));
}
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

/**
 * Live try-on (Decart) access for this shopper.
 * - ready: we know the program + whether they're a member (never load the widget before this).
 * - allowed: open the Decart widget.
 * - locked: show the Club popup instead (or nothing, when admin turned the popup off → hidden).
 * Re-checks itself the moment the free period ends, so an open tab switches too.
 */
export function useTryOnAccess() {
  const club = useMembership();
  const [, tick] = useState(0);
  const freeUntil = club.program?.tryonFreeUntil ?? null;
  useEffect(() => {
    if (!freeUntil) return;
    const ms = Date.parse(freeUntil) - Date.now();
    // setTimeout can't wait longer than ~24 days; a tab open that long refetches on focus anyway.
    if (ms <= 0 || ms > 2_000_000_000) return;
    const t = window.setTimeout(() => tick((n) => n + 1), ms + 500);
    return () => window.clearTimeout(t);
  }, [freeUntil]);
  const p = club.program;
  const membersOnly = !!p && tryOnMembersOnly(tryOnMode({ membersOnly: p.tryonMembersOnly, freeUntil: p.tryonFreeUntil }));
  const locked = membersOnly && !club.member;
  return {
    ready: club.ready,
    allowed: club.ready && !locked,
    locked: club.ready && locked,
    hidden: club.ready && locked && !(p?.tryonLockModal ?? true),
  };
}
