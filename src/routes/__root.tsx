import { QueryClient, QueryClientProvider, useQueryClient } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  useLocation,
  redirect,
  HeadContent,
  Scripts,
} from "@tanstack/react-router";
import { Suspense, lazy, useEffect, useState, type ReactNode } from "react";
import { Toaster } from "@/components/ui/sonner";
import { LivePresence } from "@/components/LivePresence";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { Navbar } from "@/components/Navbar";
import { BlockGate } from "@/components/BlockGate";
import { Footer } from "@/components/Footer";
import { BottomTabBar } from "@/components/BottomTabBar";
import { SocialDoor, SocialRail, SocialRealtime, SocialTabBar, SocialTopBar, isSocialPath, socialThemeClass, useSocialTheme } from "@/components/social/SocialChrome";
import { observeDecartLauncher } from "@/lib/decart";
import { useWishlistSync } from "@/hooks/useWishlistSync";
import { useWarmPages } from "@/hooks/useWarmPages";
import { captureReferral } from "@/lib/referral";
import { guardMedia } from "@/lib/guardMedia";
import { getAffiliateProgram } from "@/lib/affiliate.functions";
import { ProfileSetupGate } from "@/components/ProfileEditor";
import { FeaturePaused } from "@/components/FeaturePaused";
import { useFeatures } from "@/hooks/useFeatures";
import { getFeatures } from "@/lib/features.functions";
import { featureForPath, mergeFeatures } from "@/lib/features";
import { FirstPurchaseOffer } from "@/components/FirstPurchaseOffer";
import { StoreMotion } from "@/components/zk/StoreMotion";
import { Overlay } from "@/components/zk/Overlay";
import { EditBridge, TestBar } from "@/components/zk/EditBridge";
import { T, useContent, useLoadedContent } from "@/components/zk/content";
import { LAUNCH_OPEN, LaunchGate } from "@/components/zk/LaunchGate";
import { Tour } from "@/components/zk/Tour";
import { ClosedFrame } from "@/components/prebook/ClosedFrame";
import { PrebookPage } from "@/components/prebook/PrebookPage";
import { getStoreContent } from "@/lib/storeContent.functions";
import { valueOf } from "@/lib/storeContent";
import { HEAD_SCRIPT } from "@/components/zk/theme";
import { listCategories, listProducts } from "@/lib/catalog.functions";
import { useItems } from "@/components/zk/item";
import { useTryOnAccess } from "@/hooks/useMembership";
import { TryOnLockModal } from "@/components/club/TryOnLockModal";
import { useAnnouncement } from "@/hooks/useAnnouncement";
import { getAnnouncement } from "@/lib/announcement.functions";
import { getMembershipProgram } from "@/lib/membership.functions";

// Only Social needs these, so shoppers never download them.
const StoryViewer = lazy(() => import("@/components/social/StoryViewer").then((m) => ({ default: m.StoryViewer })));
const CreateSheet = lazy(() => import("@/components/social/CreateSheet").then((m) => ({ default: m.CreateSheet })));
/** Loads its children after the page itself is up. */
function Later({ children }: { children: ReactNode }) {
  const [on, setOn] = useState(false);
  useEffect(() => setOn(true), []);
  return on ? <Suspense fallback={null}>{children}</Suspense> : null;
}

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="zk-display text-7xl">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground"><T k="nf.title" /></h2>
        <p className="mt-2 text-sm text-muted-foreground">
          <T k="nf.text" />
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="zk-label inline-flex items-center justify-center rounded-full bg-foreground px-6 py-3 text-xs text-background"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: { error: unknown; reset: () => void }) {
  const err = error instanceof Error ? error : new Error(String(error));
  console.error(err);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(err, { boundary: "tanstack_root_error_component" });
  }, [err]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">This page didn't load</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Something went wrong on our end. You can try refreshing or head back home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="zk-label inline-flex items-center justify-center rounded-full bg-foreground px-6 py-3 text-xs text-background"
          >
            Try again
          </button>
          <a
            href="/"
            className="zk-label inline-flex items-center justify-center rounded-full border border-border px-6 py-3 text-xs text-foreground"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({

  // admin.zankyo.in only serves the admin panel (it also stays reachable at /admin).
  beforeLoad: ({ location }) => {
    if (typeof window === "undefined" || !window.location.hostname.startsWith("admin.")) return;
    if (location.pathname !== "/admin" && !location.pathname.startsWith("/admin/")) throw redirect({ to: "/admin" });
  },
  // Feature switches and the top offer bar load with the page (also on the server), so nothing flashes.
  loader: async () => {
    // The catalogue comes with the first page, so products are there before any script runs (also good for Google).
    const first = typeof window === "undefined";
    const [features, announcement, content, products, categories, club] = await Promise.all([
      getFeatures().catch(() => mergeFeatures({})),
      getAnnouncement().catch(() => null),
      getStoreContent().catch(() => null),
      first ? listProducts().catch(() => null) : null,
      first ? listCategories().catch(() => null) : null,
      first ? getMembershipProgram().catch(() => null) : null,
    ]);
    return { features, announcement, content, products, categories, club };
  },
  // Moving between pages does not ask again; the hooks above keep these fresh.
  staleTime: 5 * 60_000,
  head: ({ loaderData }) => ({
    meta: [
      { charSet: "utf-8" },
      // Read by HEAD_SCRIPT before first paint: when the opening motion plays.
      // Read by HEAD_SCRIPT: the launch page is on for this browser, so the opening motion does not play.
      { name: "zk-launch", content: valueOf(loaderData?.content?.data ?? {}, "launch.on") === "1" && !loaderData?.content?.pass ? "1" : "0" },
      { name: "zk-intro", content: ["intro.mode", "intro.hours", "intro.chance"].map((k) => valueOf(loaderData?.content?.data ?? {}, k)).join("|") },
      ...(loaderData?.content?.version === "test" ? [{ name: "robots", content: "noindex, nofollow" }] : []),
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "ZANKYO — Gen Z Streetwear" },
      { name: "description", content: "ZANKYO streetwear: Y2K graphic tees, baggy denim and hoodies." },
      { property: "og:type", content: "website" },
      { property: "og:site_name", content: "ZANKYO" },
      { name: "google-site-verification", content: "vpNNwJQwqkJxgu2OF7QcfxJSgWxamHaHcCMN2Cw0AMo" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      // The store's own fonts come from this site, early, so text does not jump. Only the admin panel uses Google Fonts (see admin.tsx).
      { rel: "preload", as: "font", type: "font/woff2", href: "/fonts/anton.woff2", crossOrigin: "anonymous" },
      { rel: "preload", as: "font", type: "font/woff2", href: "/fonts/archivo.woff2", crossOrigin: "anonymous" },
      { rel: "icon", href: "/favicon.png", type: "image/png" },
    ],
    // Sets the saved light/night theme before the first paint, so the page never flashes.
    scripts: [{ children: HEAD_SCRIPT }],
  }),  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function AppShell() {
  const { pathname } = useLocation();
  const boot = Route.useLoaderData();
  const queryClient = useQueryClient();
  useState(() => {
    if (boot.products && !queryClient.getQueryData(["products"])) queryClient.setQueryData(["products"], boot.products);
    if (boot.categories && !queryClient.getQueryData(["categories"])) queryClient.setQueryData(["categories"], boot.categories);
    if (boot.club && !queryClient.getQueryData(["club-program"])) queryClient.setQueryData(["club-program"], boot.club);
  });
  const { items } = useItems();
  const features = useFeatures(boot.features);
  useAnnouncement(boot.announcement);
  const loaded = useLoadedContent(boot.content);
  const { on } = useContent();
  // Edit Store's preview frame (?edit=1 inside the admin panel) always sees the real store.
  const searchStr = useLocation({ select: (l) => l.searchStr });
  const [framed, setFramed] = useState(false);
  useEffect(() => { setFramed(window.self !== window.top && searchStr.includes("edit=1")); }, [searchStr]);
  // Launch page: on until switched off in Admin → Edit Store → Launch page. zankyo.in/main lets a browser in.
  const launch = pathname === "/launch" || (on("launch.on") && !loaded.pass && !framed && !LAUNCH_OPEN.test(pathname));
  // The pre-book page stands in for the launch page (Admin → Edit Store → Pre-book page). The rest of the store stays closed.
  const prebook = pathname === "/prebook" || (launch && pathname !== "/launch" && on("pre.front"));
  // Live try-on access (Admin → Membership → AI try-on access): free for all until the set date, then members only.
  // The Decart script loads only once we know this shopper is allowed, so locked shoppers never load it.
  const tryOn = useTryOnAccess();
  useEffect(() => observeDecartLauncher(), []);
  // Try-On only on the shop pages (home, collections, product); Decart badges elsewhere are hidden.
  // When admin switches Live try-on off, the widget is hidden and its script is never loaded.
  useEffect(() => {
    const ok = !launch && !prebook && features.decart_tryon && tryOn.allowed && (pathname === "/" || pathname.startsWith("/collections") || pathname.startsWith("/product/"));
    document.body.dataset["vton"] = ok ? "on" : "off";
    // Load the Decart widget only after hydration and only on shop pages.
    if (ok && !document.getElementById("zk-anywear")) {
      const s = document.createElement("script");
      s.id = "zk-anywear";
      s.async = true;
      s.src = "https://anywear.decart.ai/widget/latest/anywear.js?domain=zankyo.in";
      document.body.appendChild(s);
    }
  }, [pathname, launch, prebook, features.decart_tryon, tryOn.allowed]);
  useEffect(() => { getAffiliateProgram().then((p) => captureReferral(p.cookieDays || 365)).catch(() => captureReferral()); }, []);
  useWishlistSync();

  // The admin panel keeps its own colours and fonts (see styles.css).
  const inAdmin = pathname === "/admin" || pathname.startsWith("/admin/");
  useEffect(() => {
    if (inAdmin) document.documentElement.dataset["zk"] = "admin";
    else delete document.documentElement.dataset["zk"];
  }, [inAdmin]);

  useWarmPages(!inAdmin && !launch && !prebook);
  useEffect(() => (inAdmin ? undefined : guardMedia()), [inAdmin]);

  const { theme } = useSocialTheme();
  const isReels = pathname === "/reels" || (pathname.startsWith("/reels/") && pathname !== "/reels/studio");
  if (pathname === "/admin" || pathname.startsWith("/admin/")) {
    return (
      <>
        <Outlet />
        <Toaster position="bottom-center" mobileOffset={16} />
      </>
    );
  }

  if (prebook) return <><BlockGate><PrebookPage /></BlockGate><EditBridge /><LivePresence /><Toaster position="bottom-center" mobileOffset={16} /></>;
  if (launch) return <><LaunchGate /><EditBridge /></>;
  if (/^\/(main|test100)(\/|$)/.test(pathname)) return <><Outlet /><Toaster position="bottom-center" mobileOffset={16} /></>;
  // While the store is closed, About, Terms, Returns, Privacy and sign-in come without the store's menu, search, bag and footer.
  if (on("launch.on") && !loaded.pass && !framed) return <><ClosedFrame><BlockGate><Outlet /></BlockGate></ClosedFrame><LivePresence /><Toaster position="bottom-center" mobileOffset={16} /></>;

  // Direct links to a switched-off section (/reels, /social, /drops, /affiliate…) show a paused screen.
  const gated = featureForPath(pathname);
  const paused = gated && !features[gated] ? gated : null;
  const social = !paused && isSocialPath(pathname);
  const socialTheme = socialThemeClass(theme);
  return (
    <div className={`zk ${social ? `zk-social ${socialTheme} bg-background pb-[calc(3.5rem+env(safe-area-inset-bottom))] text-foreground lg:pb-0 lg:pl-[84px] xl:pl-[248px]` : ""}`}>
      {/* Social is an app of its own: no store menu, offers or footer. Sign-in, bag and products stay shared. */}
      <SocialDoor social={social} />
      {social ? <SocialRail /> : <Navbar />}
      {social && !isReels && <SocialTopBar />}
      <main>
        {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
        <BlockGate>{paused ? <FeaturePaused feature={paused} /> : <Outlet />}</BlockGate>
      </main>
      {!social && <Footer />}
      {social ? <SocialTabBar /> : !pathname.startsWith("/checkout") && <BottomTabBar />}
      <SocialRealtime />
      {social && <Later><StoryViewer /><CreateSheet /></Later>}
      <ProfileSetupGate />
      <Overlay />
      <EditBridge />
      <TestBar />
      <StoreMotion ready={items.length > 0} />
      {!social && <FirstPurchaseOffer />}
      <Tour />
      <TryOnLockModal />
      <LivePresence />
      <Toaster position="bottom-center" mobileOffset={72} />
    </div>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();

  return (
    <QueryClientProvider client={queryClient}>
      <AppShell />
    </QueryClientProvider>
  );
}
