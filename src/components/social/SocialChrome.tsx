import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link, useLocation } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, CircleHelp, Clapperboard, Crown, Moon, Sparkles, Store, Sun, Heart, Home, MessageCircle, Plus, Search, ShoppingBag, UserRound } from "lucide-react";
import { TourButton } from "@/components/zk/Tour";
import { BrandIcon } from "@/components/BrandLogo";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useMyProfile } from "@/components/ProfileEditor";
import { socialBadges } from "@/lib/social.functions";
import { useFeatures } from "@/hooks/useFeatures";
import { useStoryViewer } from "@/components/social/stories";
import { calm } from "@/components/zk/motion";
import { openPanel } from "@/components/zk/ui";
import { useCartStore } from "@/stores/cartStore";

// The server has no screen to lay out.
const useBeforePaint = typeof window === "undefined" ? useEffect : useLayoutEffect;

export function isSocialPath(p: string) {
  return p === "/social" || p.startsWith("/social/") || p === "/reels" || p.startsWith("/reels/") || p.startsWith("/u/") || p.startsWith("/p/") || p.startsWith("/tag/") || p === "/search";
}

export function useSocialBadges() {
  const { user } = useAuth();
  return useQuery({ queryKey: ["social-badges", user?.id], enabled: !!user, queryFn: () => socialBadges(), staleTime: 30_000 });
}

/** One live connection per signed-in visitor: new notifications and messages refresh the right screens. */
export function SocialRealtime() {
  const { user } = useAuth();
  const qc = useQueryClient();
  useEffect(() => {
    if (!user) return;
    const ch = supabase
      .channel(`social-${user.id}-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "notifications", filter: `user_id=eq.${user.id}` }, () => {
        qc.invalidateQueries({ queryKey: ["social-badges"] });
        qc.invalidateQueries({ queryKey: ["notifications"] });
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "messages" }, (p) => {
        const conv = (p.new as { conversation_id?: string } | null)?.conversation_id;
        qc.invalidateQueries({ queryKey: ["social-badges"] });
        qc.invalidateQueries({ queryKey: ["chats"] });
        if (conv) qc.invalidateQueries({ queryKey: ["chat", conv] });
      })
      .subscribe();
    return () => { void supabase.removeChannel(ch); };
  }, [user?.id, qc]);
  return null;
}

const Dot = ({ n }: { n: number | undefined }) =>
  n ? <span className="absolute -right-2 -top-1.5 grid h-4 min-w-4 place-items-center zks-dot rounded-full bg-accent px-1 text-[9px] font-bold text-accent-foreground">{n > 9 ? "9+" : n}</span> : null;

export type SocialTheme = "navy" | "black" | "white";
const THEME_KEY = "zk-social-theme";
const ORDER: SocialTheme[] = ["navy", "black", "white"];
const THEME_EVENT = "zk-social-theme";

/** Social look for this device (Navy by default); read after hydration. */
export function useSocialTheme() {
  const [theme, setTheme] = useState<SocialTheme>("navy");
  useEffect(() => {
    const read = () => { try { const v = localStorage.getItem(THEME_KEY) as SocialTheme | null; setTheme(v && ORDER.includes(v) ? v : "navy"); } catch { /* private mode */ } };
    read();
    window.addEventListener(THEME_EVENT, read);
    return () => window.removeEventListener(THEME_EVENT, read);
  }, []);
  const cycle = () => {
    const next = ORDER[(ORDER.indexOf(theme) + 1) % ORDER.length] ?? "navy";
    try { localStorage.setItem(THEME_KEY, next); } catch { /* private mode */ }
    setTheme(next);
    window.dispatchEvent(new Event(THEME_EVENT));
  };
  return { theme, cycle };
}

export function socialThemeClass(t: SocialTheme) {
  return t === "navy" ? "dark social-navy" : t === "black" ? "dark" : "zk-light";
}

const THEME_LABEL: Record<SocialTheme, string> = { navy: "Navy", black: "Black", white: "White" };
export function SocialThemeButton({ rowClass, wordClass = "" }: { /** Set in the laptop menu, where the button has a word next to it. */ rowClass?: string; wordClass?: string }) {
  const { theme, cycle } = useSocialTheme();
  const Icon = theme === "navy" ? Sparkles : theme === "black" ? Moon : Sun;
  return (
    <button type="button" onClick={cycle} aria-label={`Theme: ${THEME_LABEL[theme]}. Tap to change`} title="Change theme"
      className={rowClass ?? "grid h-10 w-10 place-items-center rounded-full active:bg-muted"}>
      <Icon className={rowClass ? "h-6 w-6 shrink-0" : "h-5 w-5"} />{rowClass && <span className={wordClass}>{THEME_LABEL[theme]} theme</span>}
    </button>
  );
}

/** Phone top bar inside Social (hidden on the full-screen reel viewer). */
export function SocialTopBar() {
  const badges = useSocialBadges();
  const { pathname } = useLocation();
  const home = pathname === "/social";
  return (
    <header className="sticky top-0 z-40 flex h-14 items-center gap-2 border-b border-border/60 bg-background/90 px-2 backdrop-blur-xl lg:hidden">
      <Link to={home ? "/" : "/social"} aria-label={home ? "Open ZANKYO Store" : "Back to feed"} className="grid h-10 w-10 place-items-center rounded-full active:bg-muted">{home ? <Store className="h-5 w-5" /> : <ArrowLeft className="h-5 w-5" />}</Link>
      <Link to="/social" aria-label="ZANKYO Social home" className="zk-display flex min-h-10 items-center gap-2 text-2xl"><BrandIcon className="h-7 w-7" /> Social</Link>
      <div className="ml-auto flex items-center">
        <SocialThemeButton />
        <TourButton id="social" className="grid h-10 w-10 place-items-center rounded-full active:bg-muted"><CircleHelp className="h-5 w-5" /></TourButton>
        <Link to="/search" aria-label="Search people" className="grid h-10 w-10 place-items-center rounded-full active:bg-muted"><Search className="h-5 w-5" /></Link>
        <Link to="/social/notifications" aria-label="Notifications" className="grid h-10 w-10 place-items-center rounded-full active:bg-muted"><span className="relative"><Heart className="h-5 w-5" /><Dot n={badges.data?.notifications} /></span></Link>
        <Link to="/social/inbox" aria-label="Messages" className="grid h-10 w-10 place-items-center rounded-full active:bg-muted"><span className="relative"><MessageCircle className="h-5 w-5" /><Dot n={badges.data?.chats} /></span></Link>
      </div>
    </header>
  );
}

export function SocialTabBar() {
  const { pathname } = useLocation();
  const { user } = useAuth();
  const me = useMyProfile();
  const badges = useSocialBadges();
  const features = useFeatures();
  const username = me.data?.username;
  const item = "relative flex h-full flex-1 flex-col items-center justify-center active:scale-90 transition-transform";
  const tab = (on: boolean) => `${item} ${on ? "text-foreground" : "text-muted-foreground"}`;
  const mark = (on: boolean) => on ? <span className="absolute bottom-1.5 h-1 w-1 rounded-full bg-accent zks-dot" /> : null;
  const feedOn = pathname === "/social";
  const reelsOn = pathname.startsWith("/reels") && pathname !== "/reels/studio";
  const inboxOn = pathname.startsWith("/social/inbox");
  const profileOn = !!username && pathname === `/u/${username}`;
  return (
    <nav aria-label="Social tabs" className="lg:hidden fixed inset-x-0 bottom-0 z-50 border-t border-border/60 bg-background/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl">
      <div className="mx-auto flex h-14 max-w-xl">
        <Link to="/social" aria-label="Feed" className={tab(feedOn)}><Home className="h-6 w-6" strokeWidth={feedOn ? 2.4 : 1.7} />{mark(feedOn)}</Link>
        {features.reels && <Link to="/reels" aria-label="Reels" className={tab(reelsOn)}><Clapperboard className="h-6 w-6" strokeWidth={reelsOn ? 2.4 : 1.7} />{mark(reelsOn)}</Link>}
        <button type="button" onClick={() => useStoryViewer.setState({ create: true })} aria-label="Create" aria-haspopup="dialog" className={item}>
          <span className="zks-plus grid h-10 w-12 place-items-center rounded-xl bg-accent text-accent-foreground shadow-[0_6px_20px_-6px_var(--accent)]"><Plus className="h-6 w-6" strokeWidth={2.6} /></span>
        </button>
        <Link to="/social/inbox" aria-label="Messages" className={tab(inboxOn)}><span className="relative"><MessageCircle className="h-6 w-6" strokeWidth={inboxOn ? 2.4 : 1.7} /><Dot n={badges.data?.chats} /></span>{mark(inboxOn)}</Link>
        {user && username ? (
          <Link to="/u/$username" params={{ username }} aria-label="Profile" className={tab(profileOn)}>
            {me.data?.avatarUrl ? <img src={me.data.avatarUrl} alt="" className={`h-7 w-7 rounded-full object-cover ${profileOn ? "ring-2 ring-foreground ring-offset-2 ring-offset-background" : ""}`} /> : <UserRound className="h-6 w-6" />}
            {mark(profileOn)}
          </Link>
        ) : (
          <Link to="/auth" aria-label="Sign in" className={tab(false)}><UserRound className="h-6 w-6" /></Link>
        )}
      </div>
    </nav>
  );
}

/** Laptop menu of the Social app. Icons only on small laptops, with words on larger ones. */
export function SocialRail() {
  const { pathname } = useLocation();
  const { user } = useAuth();
  const me = useMyProfile();
  const badges = useSocialBadges();
  const features = useFeatures();
  const bag = useCartStore((s) => s.items.reduce((n, i) => n + i.quantity, 0));
  // The bag lives in the browser, so its number appears after hydration.
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  const username = me.data?.username;
  const row = (on: boolean) => `group flex min-h-12 w-full items-center gap-4 rounded-2xl px-3 text-left text-[15px] transition-colors max-xl:justify-center ${on ? "bg-foreground/10 font-bold" : "font-medium text-foreground/80 hover:bg-foreground/5 hover:text-foreground"}`;
  const word = "max-xl:sr-only";
  const icon = "h-6 w-6 shrink-0 transition-transform duration-200 group-hover:scale-110";
  const at = (on: boolean) => (on ? ("page" as const) : undefined);
  const is = (p: string) => pathname === p || pathname.startsWith(`${p}/`);
  return (
    <header className="zsa-rail fixed inset-y-0 left-0 z-40 hidden w-[84px] flex-col border-r border-border/60 bg-background px-3 py-5 lg:flex xl:w-[248px]">
      <Link to="/social" aria-label="ZANKYO Social home" className="mb-6 flex items-center gap-3 px-1.5 max-xl:justify-center">
        <BrandIcon className="h-10 w-10" />
        <span className="leading-none max-xl:hidden"><small className="zk-label block text-[9px] text-muted-foreground">ZANKYO</small><b className="zk-display mt-1 block text-3xl leading-none">Social</b></span>
      </Link>
      <nav aria-label="Social" className="flex flex-col gap-1 overflow-y-auto [scrollbar-width:none]">
        <Link to="/social" activeProps={{}} aria-current={at(pathname === "/social")} className={row(pathname === "/social")}><Home className={icon} /><span className={word}>Home</span></Link>
        <Link to="/search" activeProps={{}} aria-current={at(is("/search"))} className={row(is("/search"))}><Search className={icon} /><span className={word}>Search</span></Link>
        {features.reels && <Link to="/reels" activeProps={{}} aria-current={at(is("/reels") && pathname !== "/reels/studio")} className={row(is("/reels") && pathname !== "/reels/studio")}><Clapperboard className={icon} /><span className={word}>Reels</span></Link>}
        <Link to="/social/fit-of-the-week" activeProps={{}} aria-current={at(is("/social/fit-of-the-week"))} className={row(is("/social/fit-of-the-week"))}><Crown className={icon} /><span className={word}>Fit of the week</span></Link>
        <Link to="/social/inbox" activeProps={{}} aria-current={at(is("/social/inbox"))} className={row(is("/social/inbox"))}><span className="relative"><MessageCircle className={icon} /><Dot n={badges.data?.chats} /></span><span className={word}>Messages</span></Link>
        <Link to="/social/notifications" activeProps={{}} aria-current={at(is("/social/notifications"))} className={row(is("/social/notifications"))}><span className="relative"><Heart className={icon} /><Dot n={badges.data?.notifications} /></span><span className={word}>Notifications</span></Link>
        {user && username
          ? <Link to="/u/$username" params={{ username }} activeProps={{}} aria-current={at(pathname === `/u/${username}`)} className={row(pathname === `/u/${username}`)}>{me.data?.avatarUrl ? <img src={me.data.avatarUrl} alt="" className="h-6 w-6 rounded-full object-cover" /> : <UserRound className={icon} />}<span className={word}>Profile</span></Link>
          : <Link to="/auth" search={{ next: "/social" }} className={row(false)}><UserRound className={icon} /><span className={word}>Sign in</span></Link>}
        <button type="button" onClick={() => useStoryViewer.setState({ create: true })} aria-haspopup="dialog" className="zk-label mt-3 flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-accent text-xs text-accent-foreground transition-transform hover:scale-[1.02] active:scale-95"><Plus className="h-5 w-5" strokeWidth={2.6} /><span className={word}>Create</span></button>
      </nav>
      <div className="mt-auto flex flex-col gap-1 border-t border-border/60 pt-3">
        <TourButton id="social" className={row(false)}><CircleHelp className={icon} /><span className={word}>Tutorial</span></TourButton>
        <SocialThemeButton rowClass={row(false)} wordClass={word} />
        <button type="button" data-bag="" onClick={() => openPanel({ kind: "bag" })} className={row(false)}><span className="relative"><ShoppingBag className={icon} /><Dot n={ready ? bag : 0} /></span><span className={word}>Bag</span></button>
        <Link to="/" className={row(false)}><Store className={icon} /><span className={word}>ZANKYO Store</span></Link>
      </div>
    </header>
  );
}

/** The opening of the Social app. Plays when someone comes over from the store; it never blocks a tap. */
export function SocialDoor({ social }: { social: boolean }) {
  const before = useRef<boolean | null>(null);
  const [run, setRun] = useState(0);
  useBeforePaint(() => {
    if (before.current === false && social && !calm()) setRun((n) => n + 1);
    before.current = social;
  }, [social]);
  useEffect(() => { if (!run) return; const t = window.setTimeout(() => setRun(0), 950); return () => window.clearTimeout(t); }, [run]);
  if (!run || !social) return null;
  return <div key={run} className="zsa-door" aria-hidden="true"><i /><i /><b><small>ZANKYO</small><span>Social</span></b></div>;
}
