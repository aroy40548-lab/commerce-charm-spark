import { useEffect, useState } from "react";
import { Link, useLocation } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Clapperboard, Moon, Sparkles, Sun, Heart, Home, MessageCircle, Plus, Search, UserRound } from "lucide-react";
import { BrandIcon } from "@/components/BrandLogo";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useMyProfile } from "@/components/ProfileEditor";
import { socialBadges } from "@/lib/social.functions";
import { useFeatures } from "@/hooks/useFeatures";
import { useStoryViewer } from "@/components/social/stories";

export function isSocialPath(p: string) {
  return p === "/social" || p.startsWith("/social/") || p === "/reels" || p.startsWith("/reels/") || p.startsWith("/u/") || p.startsWith("/p/") || p === "/search";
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
export function SocialThemeButton({ withLabel = false }: { withLabel?: boolean }) {
  const { theme, cycle } = useSocialTheme();
  const Icon = theme === "navy" ? Sparkles : theme === "black" ? Moon : Sun;
  return (
    <button type="button" onClick={cycle} aria-label={`Theme: ${THEME_LABEL[theme]}. Tap to change`} title="Change theme"
      className={withLabel ? "flex items-center gap-2 hover:text-accent" : "grid h-10 w-10 place-items-center rounded-full active:bg-muted"}>
      <Icon className={withLabel ? "h-4 w-4" : "h-5 w-5"} />{withLabel && THEME_LABEL[theme]}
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
      <Link to={home ? "/" : "/social"} aria-label={home ? "Back to shop" : "Back to feed"} className="grid h-10 w-10 place-items-center rounded-full active:bg-muted"><ArrowLeft className="h-5 w-5" /></Link>
      <Link to="/social" aria-label="ZANKYO Social home" className="zk-display flex min-h-10 items-center gap-2 text-2xl"><BrandIcon className="h-7 w-7" /> Social</Link>
      <div className="ml-auto flex items-center">
        <SocialThemeButton />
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
    <nav aria-label="Social tabs" className="fixed inset-x-0 bottom-0 z-50 border-t border-border/60 bg-background/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl">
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

/** Laptop header strip inside Social: notifications and messages. */
export function SocialDesktopBar() {
  const badges = useSocialBadges();
  return (
    <div className="hidden border-b border-border/60 lg:block">
      <div className="mx-auto flex h-12 max-w-5xl items-center gap-6 px-4">
        <Link to="/social" aria-label="ZANKYO Social home"><BrandIcon className="h-8 w-8" /></Link>
        <div className="ml-auto flex items-center gap-5 text-sm">
          <SocialThemeButton withLabel />
          <Link to="/search" className="flex items-center gap-2 hover:text-accent"><Search className="h-4 w-4" /> Search</Link>
          <Link to="/social/notifications" className="flex items-center gap-2 hover:text-accent"><span className="relative"><Heart className="h-4 w-4" /><Dot n={badges.data?.notifications} /></span> Notifications</Link>
          <Link to="/social/inbox" className="flex items-center gap-2 hover:text-accent"><span className="relative"><MessageCircle className="h-4 w-4" /><Dot n={badges.data?.chats} /></span> Messages</Link>
        </div>
      </div>
    </div>
  );
}
