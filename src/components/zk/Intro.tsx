import { useEffect, useRef, useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { T, useContent } from "@/components/zk/content";
import { PLAY_INTRO_EVENT } from "@/components/zk/EditBridge";
import { calm, onPhone } from "@/components/zk/motion";

const LAST_USER = "zk_intro_user";
/** Until when (ms) someone who pressed Skip does not see the opening again: 24 hours, then it shows once more. */
export const SKIP_KEY = "zk_intro_skip";
const skipped = () => { try { return Date.now() < (Number(localStorage.getItem(SKIP_KEY)) || 0); } catch { return false; } };

/** Red ZANKYO opening. When it plays on opening the store is decided before first paint (theme.ts); signing in can replay it. */
export function Intro({ onEnd }: { onEnd: (fast: boolean) => void }) {
  // 0 = the run that started with the page; 1, 2, 3… = replays.
  const [run, setRun] = useState(0);
  const [gone, setGone] = useState(false);
  const [state, setState] = useState("");
  const { photo, on } = useContent();
  const num = useRef<HTMLElement>(null), bar = useRef<HTMLElement>(null);
  const skip = useRef<() => void>(() => undefined);
  const end = useRef(onEnd);
  const { user, loading } = useAuth();
  const afterLogin = on("intro.login");

  useEffect(() => {
    let wait = 0;
    const play = () => {
      window.clearTimeout(wait);
      if (calm() || skipped()) return;
      // The page may still be fading in; start right after that.
      if (document.documentElement.classList.contains("zk-intro")) { wait = window.setTimeout(play, 120); return; }
      setState(""); setGone(false); setRun((n) => n + 1);
    };
    window.addEventListener(PLAY_INTRO_EVENT, play);
    return () => { window.clearTimeout(wait); window.removeEventListener(PLAY_INTRO_EVENT, play); };
  }, []);

  // A fresh sign-in (not just coming back signed in) plays it again, but never in the middle of checkout.
  useEffect(() => {
    if (loading) return;
    try {
      const last = localStorage.getItem(LAST_USER);
      if (!user) { if (last) localStorage.removeItem(LAST_USER); return; }
      if (last === user.id) return;
      localStorage.setItem(LAST_USER, user.id);
    } catch { return; }
    const d = document.documentElement;
    const justPlayed = d.dataset["intro"] === "full" && performance.now() < 12_000;
    if (afterLogin && !justPlayed && !/^\/(checkout|order-success)/.test(window.location.pathname)) window.dispatchEvent(new Event(PLAY_INTRO_EVENT));
  }, [user, loading, afterLogin]);

  useEffect(() => {
    const d = document.documentElement;
    if (run > 0) d.classList.add("zk-intro");
    else if (!d.classList.contains("zk-intro")) { setGone(true); return; }
    const timers: number[] = [];
    let done = false;
    const speed = onPhone() ? 0.72 : 1;
    // On a slow phone the cover was already up while the page was starting. That wait counts as part of the opening.
    const shown = performance.getEntriesByName("first-contentful-paint")[0]?.startTime ?? performance.now();
    const lead = run === 0 ? Math.min(1150 * speed, Math.max(0, performance.now() - shown)) : 0;
    const t0 = performance.now() - lead;
    const count = (t: number) => {
      const k = Math.min(1, (t - t0) / (1150 * speed)), v = Math.round((1 - Math.pow(1 - k, 3)) * 100);
      if (num.current) num.current.textContent = String(v).padStart(3, "0");
      if (bar.current) bar.current.style.width = `${v}%`;
      if (k < 1 && !done) requestAnimationFrame(count);
    };
    requestAnimationFrame(count);
    const finish = (fast: boolean) => {
      if (done) return;
      done = true;
      timers.forEach(window.clearTimeout);
      d.classList.add("zk-go");
      end.current(fast);
      window.setTimeout(() => { d.classList.remove("zk-intro"); setGone(true); window.setTimeout(() => d.classList.remove("zk-go"), 1800); }, fast ? 320 : 980);
    };
    skip.current = () => { if (!done) { setState("fast"); finish(true); } };
    if (run === 0 && d.dataset["intro"] === "fast") { setState("fast"); finish(true); return; }
    timers.push(
      window.setTimeout(() => setState("s1"), 1250 * speed - lead),
      window.setTimeout(() => setState("s2"), 1900 * speed - lead),
      window.setTimeout(() => { setState("s2 out"); finish(false); }, 3250 * speed - lead),
    );
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") skip.current(); };
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, [run]);

  if (gone) return null;
  return (
    <div id="zki" className={state}>
      <div className="zl2" aria-hidden="true"><img {...photo("logo.dark")} alt="" /><b className="zn" ref={num}>000</b><span className="zb"><u ref={bar as React.RefObject<HTMLElement>} /></span></div>
      <div className="zc2" aria-hidden="true"><div className="zw"><T k="intro.word" /></div><span className="zt2 a"><T k="intro.line" /></span><span className="zt2 b"><T k="intro.kanji" /></span></div>
      <button className="zs2" type="button" title="The site opens straight away for the next 24 hours" onClick={() => { try { localStorage.setItem(SKIP_KEY, String(Date.now() + 864e5)); } catch { /* private mode */ } skip.current(); }}>Skip intro</button>
    </div>
  );
}
