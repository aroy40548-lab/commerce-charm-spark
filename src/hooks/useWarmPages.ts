import { useEffect } from "react";
import { useRouter } from "@tanstack/react-router";

/** The pages shoppers open most, in the order they usually open them. */
const PAGES = ["/shop", "/social", "/collections", "/product/$handle", "/drops", "/unboxing", "/affiliate", "/about", "/", "/account", "/auth", "/social/new", "/reels", "/u/$username", "/checkout"] as const;

/** Once the first page is completely there and its opening motion is over, downloads the code of the other pages one by one, so they open without waiting. */
export function useWarmPages(on: boolean) {
  const router = useRouter();
  useEffect(() => {
    const net = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
    if (!on || net?.saveData || /2g/.test(net?.effectiveType ?? "")) return;
    let stop = false;
    const byPath = router.routesByPath as unknown as Record<string, Parameters<typeof router.loadRouteChunk>[0] | undefined>;
    // The four pages people open first come as soon as this page has loaded; the rest wait until the opening motion is over.
    const run = async (from: number, to: number) => {
      for (const p of PAGES.slice(from, to)) {
        const route = byPath[p] ?? byPath[`${p}/`];
        if (stop) return;
        if (route) await Promise.resolve(router.loadRouteChunk(route)).catch(() => undefined);
      }
    };
    // Safari has no requestIdleCallback.
    const hasIdle = typeof window.requestIdleCallback === "function";
    let timer = 0, idle = 0, first = false;
    const later = (f: () => void) => { if (hasIdle) idle = window.requestIdleCallback(f, { timeout: 1500 }); else timer = window.setTimeout(f, 300); };
    const wait = () => {
      if (document.readyState !== "complete") { timer = window.setTimeout(wait, 200); return; }
      if (!first) { first = true; later(() => void run(0, 4)); }
      if (document.documentElement.classList.contains("zk-intro")) { timer = window.setTimeout(wait, 250); return; }
      later(() => void run(4, PAGES.length));
    };
    wait();
    return () => { stop = true; window.clearTimeout(timer); if (hasIdle) window.cancelIdleCallback(idle); };
  }, [on, router]);
}
