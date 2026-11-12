import { useEffect, useState } from "react";
import { useLocation } from "@tanstack/react-router";
import { X } from "lucide-react";
import { MemberBadge } from "@/components/club/MemberBadge";
import { openClub, useMembership } from "@/hooks/useMembership";
import { formatMoney } from "@/lib/catalog";

const HIDE_KEY = "zk-club-banner-hidden";

function left(ms: number) {
  const h = Math.floor(ms / 3_600_000);
  const m = Math.floor((ms / 60_000) % 60);
  if (h >= 48) return `${Math.floor(h / 24)}d : ${String(h % 24).padStart(2, "0")}h`;
  return `${String(h).padStart(2, "0")}h : ${String(m).padStart(2, "0")}m`;
}

/** Slim Club bar + floating tab (after scrolling) on the home and product pages. Members never see them. */
export function ClubBanner() {
  const { pathname } = useLocation();
  const club = useMembership();
  const [hidden, setHidden] = useState(true);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    try { setHidden(sessionStorage.getItem(HIDE_KEY) === "1"); } catch { setHidden(false); }
  }, []);
  const endsAt = club.program?.endsAt ? Date.parse(club.program.endsAt) : null;
  useEffect(() => {
    if (!endsAt) return;
    const t = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(t);
  }, [endsAt]);
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 400);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);

  const onPage = pathname === "/" || pathname.startsWith("/product/");
  const t = club.headline;
  if (!onPage || hidden || !club.ready || !club.live || club.member || !t) return null;
  const cheapest = Math.min(...club.tiers.map((x) => x.price));

  const closing = endsAt && endsAt > now ? left(endsAt - now) : null;
  return (
    <>
    {scrolled && (
      <button
        type="button" onClick={() => openClub(t.id)} aria-label="Join ZANKYO Club"
        className="zk-club-box fixed bottom-20 right-3 z-40 flex min-h-11 items-center gap-1.5 rounded-full px-4 text-[12px] font-semibold shadow-lg sm:bottom-6 sm:right-6"
      >
        <MemberBadge badge={t.badge} className="h-4 w-4" />
        <span className="zk-club-gold">Save {formatMoney(t.discountPerItem)}/piece</span>
        {closing && <span className="tabular-nums text-muted-foreground">· {closing}</span>}
      </button>
    )}
    <div className="zk-club-box flex items-center gap-2 border-x-0 border-t-0 px-3 py-1.5 sm:px-6" role="region" aria-label="ZANKYO Club offer">
      <button type="button" onClick={() => openClub(t.id)} className="flex min-h-9 min-w-0 flex-1 items-center justify-center gap-2 text-center text-[12px] sm:text-[13px]">
        <MemberBadge badge={t.badge} className="h-3.5 w-3.5" />
        <span className="truncate">
          <b className="zk-club-gold">ZANKYO Club</b> — {formatMoney(t.discountPerItem)} off every piece, passes from {formatMoney(cheapest)}
          {closing && <span className="ml-2 tabular-nums text-muted-foreground">Flash pass closes in {closing}</span>}
        </span>
        <span className="zk-label hidden shrink-0 underline underline-offset-4 sm:inline text-[10px]">Join</span>
      </button>
      <button
        type="button" aria-label="Hide Club offer"
        onClick={() => { setHidden(true); try { sessionStorage.setItem(HIDE_KEY, "1"); } catch { /* private mode */ } }}
        className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-muted"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
    </>
  );
}
