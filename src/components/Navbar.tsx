import { piecesLabel } from "@/components/club/perks";
import { useEffect, useState } from "react";
import { Link, useLocation } from "@tanstack/react-router";
import { T, useContent } from "@/components/zk/content";
import { useCartStore } from "@/stores/cartStore";
import { useWishlistStore } from "@/stores/wishlistStore";
import { useAnnouncement } from "@/hooks/useAnnouncement";
import { useFeatures } from "@/hooks/useFeatures";
import { useMembership } from "@/hooks/useMembership";
import { MemberBadge } from "@/components/club/MemberBadge";
import { announcementStatus } from "@/lib/announcement";
import type { Features } from "@/lib/features";
import { money } from "@/components/zk/item";
import { openPanel } from "@/components/zk/ui";
import { switchTheme } from "@/components/zk/theme";
import { BagIcon, HeartIcon, MenuIcon, MoonIcon, SearchIcon, SunIcon, UserIcon } from "@/components/zk/Icons";

/** Store pages in menu order. A section switched off in Admin → Settings → Features disappears from every menu. */
export const MENU: ReadonlyArray<{ to: string; k: string; label: string; long?: string; feature?: keyof Features }> = [
  { to: "/", k: "nav.home", label: "Home" },
  { to: "/shop", k: "nav.shop", label: "Shop" },
  { to: "/collections", k: "nav.collections", label: "Collections" },
  { to: "/drops", k: "nav.drops", label: "Drops", feature: "drops" },
  { to: "/social", k: "nav.social", label: "Social", feature: "social" },
  { to: "/reels", k: "nav.reels", label: "Reels", feature: "reels" },
  { to: "/affiliate", k: "nav.affiliate", label: "Affiliate", long: "Affiliate Partner", feature: "affiliates" },
  { to: "/unboxing", k: "nav.unboxing", label: "Unboxing", long: "Unboxing // 001" },
  { to: "/about", k: "nav.about", label: "About" },
];
export function useMenu() {
  const f = useFeatures();
  const { text } = useContent();
  // The phone menu shows the longer name until the owner renames that page.
  return MENU.filter((m) => (!m.feature || f[m.feature]) && !(m.to === "/reels" && f.social)).map((m) => { const label = text(m.k); return { ...m, label, long: label === m.label ? m.long : undefined }; });
}
const isOn = (path: string, to: string) => (to === "/" ? path === "/" : path === to || path.startsWith(`${to}/`));

/** Moving line at the very top. The offer part follows Admin → Settings → Store details. */
function Ticker() {
  const offer = useAnnouncement();
  const live = offer && announcementStatus(offer) === "live";
  const { text } = useContent();
  const parts = [text("ticker.1"), text("ticker.2"), ...(live ? [`${offer.text} ${text("ticker.3")}`.trim(), ...(offer.code ? [`Use ${offer.code}`] : [])] : [])].filter(Boolean);
  const line = `${parts.join(" // ").toUpperCase()} ✦ `;
  return <div className="tick mono" aria-hidden="true" data-edit="ticker.1"><div id="mq">{Array.from({ length: 8 }, (_, i) => <span key={i}>{line}</span>)}</div></div>;
}

function ClubBar() {
  const club = useMembership();
  if (club.member) {
    return <div className="clubbar mono" id="clubbar"><span className="inline-flex items-center gap-1.5"><MemberBadge badge={club.member.tier.badge} className="h-4 w-4" /> {club.member.tier.name}</span><span>{club.member.piecesLeft != null ? `${money(club.member.tier.discountPerItem)} off, ${club.member.piecesLeft} of ${club.member.tier.monthlyPieces} pieces left` : `${money(club.member.tier.discountPerItem)} off every piece`}</span><button type="button" onClick={() => openPanel({ kind: "club", tierId: null })}>Manage</button></div>;
  }
  if (!club.live || !club.headline) return null;
  return (
    <div className="clubbar mono" id="clubbar">
      <span>★ <b>ZANKYO Club</b> — {money(club.headline.discountPerItem)} off {piecesLabel(club.headline)}, passes from {money(Math.min(...club.tiers.map((t) => t.price)))}</span>
      <button type="button" onClick={() => openPanel({ kind: "club", tierId: club.headline?.id ?? null })}>Join</button>
    </div>
  );
}

function ThemeToggle() {
  const [dark, setDark] = useState(false);
  useEffect(() => setDark(document.documentElement.dataset["theme"] === "dark"), []);
  return (
    <button type="button" className="ib" id="thm" aria-label="Switch light or dark theme" onClick={(e) => { const next = document.documentElement.dataset["theme"] !== "dark"; switchTheme(next, e.currentTarget); setDark(next); }}>
      {dark ? <SunIcon /> : <MoonIcon />}
    </button>
  );
}

export function Navbar() {
  const { pathname } = useLocation();
  const menu = useMenu();
  const { photo } = useContent();
  const bag = useCartStore((s) => s.items.reduce((n, i) => n + i.quantity, 0));
  const saved = useWishlistStore((s) => s.items.length);
  // The bag and saved list live in the browser, so their numbers appear after hydration.
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  return (
    <>
      <Ticker />
      <ClubBar />
      <header className="z"><div className="wrap">
        <Link className="logo" to="/" aria-label="ZANKYO home"><img data-asset="word_dark" {...photo("logo.dark")} alt="ZANKYO" /></Link>
        <nav className="z" id="nav">{menu.map((m) => <Link key={m.to} to={m.to} activeProps={{}} aria-current={isOn(pathname, m.to) ? "page" : undefined}><T k={m.k} /></Link>)}</nav>
        <div className="hr">
          <button type="button" className="ib hsrch" onClick={() => openPanel({ kind: "search" })} aria-label="Search"><SearchIcon /><span className="mono">Search</span></button>
          <Link className="ib zk-acct" to="/account" aria-label="My account"><UserIcon /></Link>
          <button type="button" className="ib" onClick={() => openPanel({ kind: "wish" })} aria-label="Saved"><HeartIcon /><b id="wn" hidden={!ready || !saved}>{ready ? saved : 0}</b></button>
          <button type="button" className="ib" data-bag="" onClick={() => openPanel({ kind: "bag" })} aria-label="Bag"><BagIcon /><b id="bn" hidden={!ready || !bag}>{ready ? bag : 0}</b></button>
          <ThemeToggle />
          <button type="button" className="ib mbtn" onClick={() => openPanel({ kind: "menu" })} aria-label="Menu"><MenuIcon /></button>
        </div>
      </div></header>
    </>
  );
}
