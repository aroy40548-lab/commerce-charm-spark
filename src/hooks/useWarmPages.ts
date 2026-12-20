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
    const run = async () => {
      for (const p of PAGES) {
        const route = byPath[p] ?? byPath[`${p}/`];
        if (stop) return;
        if (route) await Promise.resolve(router.loadRouteChunk(route)).catch(() => undefined);
      }
    };
    // Safari has no requestIdleCallback.
    const hasIdle = typeof window.requestIdleCallback === "function";
    let timer = 0, idle = 0;
    const wait = () => {
      if (document.readyState !== "complete" || document.documentElement.classList.contains("zk-intro")) { timer = window.setTimeout(wait, 250); return; }
      if (hasIdle) idle = window.requestIdleCallback(() => void run(), { timeout: 2500 }); else timer = window.setTimeout(() => void run(), 600);
    };
    wait();
    return () => { stop = true; window.clearTimeout(timer); if (hasIdle) window.cancelIdleCallback(idle); };
  }, [on, router]);
}
