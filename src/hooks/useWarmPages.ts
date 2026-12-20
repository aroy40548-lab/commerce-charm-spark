import { useEffect } from "react";
import { useRouter } from "@tanstack/react-router";

/** The pages shoppers open most, in the order they usually open them. */
const PAGES = ["/shop", "/social", "/collections", "/product/$handle", "/drops", "/unboxing", "/affiliate", "/about", "/", "/account", "/auth", "/social/new", "/reels", "/u/$username", "/checkout"] as const;

/** Once the first page is quiet, downloads the code of the other pages one by one, so they open without waiting. */
export function useWarmPages(on: boolean) {
  const router = useRouter();
  useEffect(() => {
    const net = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
    if (!on || net?.saveData || /2g/.test(net?.effectiveType ?? "")) return;
    let stop = false;
    const byPath = router.routesByPath as unknown as Record<string, Parameters<typeof router.loadRouteChunk>[0] | undefined>;
    const run = async () => {
      for (const p of PAGES) {
        const route = byPath[p] ?? byPath[`${p}/`];
        if (stop) return;
        if (route) await Promise.resolve(router.loadRouteChunk(route)).catch(() => undefined);
      }
    };
    // Safari has no requestIdleCallback.
    const hasIdle = typeof window.requestIdleCallback === "function";
    const id = hasIdle ? window.requestIdleCallback(() => void run(), { timeout: 2500 }) : window.setTimeout(() => void run(), 1200);
    return () => { stop = true; if (hasIdle) window.cancelIdleCallback(id); else window.clearTimeout(id); };
  }, [on, router]);
}
