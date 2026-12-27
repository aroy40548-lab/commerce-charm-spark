import { piecesLabel } from "@/components/club/perks";
import { useEffect, useState } from "react";
import { Link, useLocation } from "@tanstack/react-router";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { OPEN_TRYON_LOCK_EVENT, openClub, useMembership } from "@/hooks/useMembership";
import { formatMoney } from "@/lib/catalog";

/**
 * Shown instead of the Decart widget when Live try-on is members only and the shopper isn't a member.
 * Always dark, whatever the site theme, so it reads as a "club door".
 */
export function TryOnLockModal() {
  const [open, setOpen] = useState(false);
  const club = useMembership();
  const { pathname } = useLocation();

  useEffect(() => {
    const on = () => setOpen(true);
    window.addEventListener(OPEN_TRYON_LOCK_EVENT, on);
    return () => window.removeEventListener(OPEN_TRYON_LOCK_EVENT, on);
  }, []);

  // Lead with the cheapest pass: lowest barrier to joining.
  const entry = [...club.tiers].sort((a, b) => a.price - b.price)[0] ?? null;
  const join = () => {
    setOpen(false);
    openClub(entry?.id);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="dark max-w-md gap-0 rounded-none border-2 border-[#F4F4F0] bg-[#080808] p-0 text-[#F4F4F0] sm:rounded-none [&>button]:text-[#F4F4F0]">
        <div className="border-b-2 border-[#F4F4F0] px-6 py-3">
          <p className="zk-label text-[11px] tracking-[0.2em]">
            <span lang="ja">残響</span> <span className="text-[#8E1B2B]">//</span> Club exclusive
          </p>
        </div>
        <div className="px-6 py-6">
          <DialogTitle className="zk-display text-3xl leading-[0.95] sm:text-4xl">
            3D Live AI Try-On is reserved for ZANKYO Club VIPs.
          </DialogTitle>
          <DialogDescription className="mt-4 text-sm text-[#F4F4F0]/75">
            {entry && entry.discountPerItem > 0
              ? <>Unlock unlimited 3D try-on + <span className="font-semibold text-[#F3C74D]">{formatMoney(entry.discountPerItem)} off</span> {piecesLabel(entry)}.</>
              : "Unlock unlimited 3D try-on plus member prices."}
          </DialogDescription>
        </div>
        <div className="grid border-t-2 border-[#F4F4F0] sm:grid-cols-2">
          {club.live && entry ? (
            <button
              type="button" onClick={join}
              className="zk-label min-h-14 bg-[#F4F4F0] px-4 text-xs text-[#080808] transition-opacity hover:opacity-90 active:opacity-80 sm:col-span-1"
            >
              Join club for {formatMoney(entry.price)}
            </button>
          ) : (
            <p className="zk-label grid min-h-14 place-items-center px-4 text-center text-[11px] text-[#F4F4F0]/70">Club passes open soon</p>
          )}
          {club.signedIn ? (
            <button type="button" onClick={() => setOpen(false)} className="zk-label min-h-14 border-t-2 border-[#F4F4F0] px-4 text-xs hover:bg-[#F4F4F0]/10 sm:border-t-0 sm:border-l-2">
              Maybe later
            </button>
          ) : (
            <Link
              to="/auth" search={{ next: pathname }} onClick={() => setOpen(false)}
              className="zk-label grid min-h-14 place-items-center border-t-2 border-[#F4F4F0] px-4 text-xs hover:bg-[#F4F4F0]/10 sm:border-t-0 sm:border-l-2"
            >
              Sign in
            </Link>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
