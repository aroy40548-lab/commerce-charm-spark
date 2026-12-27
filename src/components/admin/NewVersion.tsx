import { useEffect, useRef, useState } from "react";
import { useLocation } from "@tanstack/react-router";
import { btn } from "./ui";

/** The hosting's number of a publish (Lovable: "psr2.<id>.<time>.<signature>"), "" where there is none. */
const publishId = (r: Response) => r.headers.get("x-deployment-id")?.split(".")[1] ?? "";

/** The page the site gives to a new visitor: its scripts, and whether this browser is still held on an older publish. */
async function siteNow(): Promise<{ scripts: string[]; held: boolean }> {
  // Without cookies: the hosting keeps an open page on the version it started with, by a cookie.
  const r = await fetch("/admin", { cache: "no-store", credentials: "omit" });
  if (!r.ok) return { scripts: [], held: false };
  // A publish that only changed the server has the same scripts, so the numbers are compared too.
  const id = publishId(r), mine = id ? publishId(await fetch("/admin", { method: "HEAD", cache: "no-store" })) : "";
  return { scripts: (await r.text()).match(/\/assets\/[\w.-]+\.js/g) ?? [], held: !!mine && mine !== id };
}

/** The scripts this page itself was opened with. */
const opened = () => performance.getEntriesByType("navigation").length ? [...document.querySelectorAll<HTMLScriptElement | HTMLLinkElement>("script[src],link[rel=modulepreload]")].map((e) => new URL("src" in e ? e.src : e.href, location.href).pathname) : [];

/** An admin left open keeps working with the old version after a publish. This says so, and the next page change loads the new one. */
export function NewVersion() {
  const [ready, setReady] = useState(false), { pathname } = useLocation(), was = useRef(pathname);
  useEffect(() => {
    if (ready) return;
    let last = 0, on = true;
    const look = async () => {
      if (document.visibilityState !== "visible" || Date.now() - last < 45_000) return;
      last = Date.now();
      try {
        const now = await siteNow(), main = now.scripts.find((x) => /\/(index|main)-/.test(x));
        const mine = opened();
        if (on && (now.held || (main && mine.some((x) => /\/assets\/(index|main)-/.test(x)) && !mine.includes(main)))) setReady(true);
      } catch { /* offline: ask again later */ }
    };
    void look();
    const t = setInterval(() => void look(), 60_000);
    addEventListener("focus", look); document.addEventListener("visibilitychange", look);
    return () => { on = false; clearInterval(t); removeEventListener("focus", look); document.removeEventListener("visibilitychange", look); };
  }, [ready]);
  useEffect(() => { if (ready && was.current !== pathname) location.reload(); was.current = pathname; }, [ready, pathname]);
  if (!ready) return null;
  return (
    <div role="status" className="print:hidden fixed inset-x-3 bottom-20 z-50 mx-auto flex max-w-md items-center gap-3 rounded-xl border border-border bg-background p-3 pl-4 text-sm text-foreground shadow-xl lg:bottom-5">
      <span className="flex-1"><b className="block">The admin has been updated</b>Refresh to use the new version. Save what you are typing first.</span>
      <button type="button" onClick={() => location.reload()} className={btn}>Refresh</button>
    </div>
  );
}
