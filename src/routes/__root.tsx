import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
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
import { useEffect, type ReactNode } from "react";
import { Toaster } from "@/components/ui/sonner";
import { LivePresence } from "@/components/LivePresence";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { BottomTabBar } from "@/components/BottomTabBar";
import { SocialDesktopBar, SocialRealtime, SocialTabBar, SocialTopBar, isSocialPath, socialThemeClass, useSocialTheme } from "@/components/social/SocialChrome";
import { observeDecartLauncher } from "@/lib/decart";
import { useWishlistSync } from "@/hooks/useWishlistSync";
import { captureReferral } from "@/lib/referral";
import { getAffiliateProgram } from "@/lib/affiliate.functions";
import { ProfileSetupGate } from "@/components/ProfileEditor";
import { FeaturePaused } from "@/components/FeaturePaused";
import { useFeatures } from "@/hooks/useFeatures";
import { getFeatures } from "@/lib/features.functions";
import { featureForPath, mergeFeatures } from "@/lib/features";
import { JoinClubModal } from "@/components/club/JoinClubModal";
import { useTryOnAccess } from "@/hooks/useMembership";
import { TryOnLockModal } from "@/components/club/TryOnLockModal";
import { useAnnouncement } from "@/hooks/useAnnouncement";
import { getAnnouncement } from "@/lib/announcement.functions";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="zk-display text-7xl">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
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
  head: () => ({
    meta: [
      { charSet: "utf-8" },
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
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Archivo:ital,wght@0,400..900;1,400..900&family=Inter+Tight:wght@400;500;600;700&display=swap",
      },
      { rel: "icon", href: "/favicon.png", type: "image/png" },
    ],
  }),
  // admin.zankyo.in only serves the admin panel (it also stays reachable at /admin).
  beforeLoad: ({ location }) => {
    if (typeof window === "undefined" || !window.location.hostname.startsWith("admin.")) return;
    if (location.pathname !== "/admin" && !location.pathname.startsWith("/admin/")) throw redirect({ to: "/admin" });
  },
  // Feature switches and the top offer bar load with the page (also on the server), so nothing flashes.
  loader: async () => {
    const [features, announcement] = await Promise.all([
      getFeatures().catch(() => mergeFeatures({})),
      getAnnouncement().catch(() => null),
    ]);
    return { features, announcement };
  },
  staleTime: 30_000,
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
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
  const features = useFeatures(boot.features);
  useAnnouncement(boot.announcement);
  // Live try-on access (Admin → Membership → AI try-on access): free for all until the set date, then members only.
  // The Decart script loads only once we know this shopper is allowed, so locked shoppers never load it.
  const tryOn = useTryOnAccess();
  useEffect(() => observeDecartLauncher(), []);
  // Try-On only on the shop pages (home, collections, product); Decart badges elsewhere are hidden.
  // When admin switches Live try-on off, the widget is hidden and its script is never loaded.
  useEffect(() => {
    const ok = features.decart_tryon && tryOn.allowed && (pathname === "/" || pathname.startsWith("/collections") || pathname.startsWith("/product/"));
    document.body.dataset["vton"] = ok ? "on" : "off";
    // Load the Decart widget only after hydration and only on shop pages.
    if (ok && !document.getElementById("zk-anywear")) {
      const s = document.createElement("script");
      s.id = "zk-anywear";
      s.async = true;
      s.src = "https://anywear.decart.ai/widget/latest/anywear.js?domain=zankyo.in";
      document.body.appendChild(s);
    }
  }, [pathname, features.decart_tryon, tryOn.allowed]);
  useEffect(() => { getAffiliateProgram().then((p) => captureReferral(p.cookieDays || 365)).catch(() => captureReferral()); }, []);
  useWishlistSync();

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

  // Direct links to a switched-off section (/reels, /social, /drops, /affiliate…) show a paused screen.
  const gated = featureForPath(pathname);
  const paused = gated && !features[gated] ? gated : null;
  const social = !paused && isSocialPath(pathname);
  const socialTheme = socialThemeClass(theme);
  return (
    <div className={`flex min-h-screen flex-col bg-background text-foreground pb-[calc(3.5rem+env(safe-area-inset-bottom))] ${social ? `zk-social ${socialTheme}` : "lg:pb-0"}`}>
      {/* Inside Social the store menu only shows on laptops; phones get the Social top bar. */}
      <div className={social ? "sticky top-0 z-50 hidden lg:block" : "contents"}>
        <Navbar />
      </div>
      {social && !isReels && <SocialTopBar />}
      {social && !isReels && <SocialDesktopBar />}
      <main className="flex-1">
        {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
        {paused ? <FeaturePaused feature={paused} /> : <Outlet />}
      </main>
      {!social && <Footer />}
      {social ? <SocialTabBar /> : !pathname.startsWith("/checkout") && <BottomTabBar />}
      <SocialRealtime />
      <ProfileSetupGate />
      <JoinClubModal />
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
