import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useLocation } from "@tanstack/react-router";
import { useContent } from "@/components/zk/content";
import { useFeatures } from "@/hooks/useFeatures";
import { isSocialPath } from "@/components/social/SocialChrome";
import type { FeatureKey } from "@/lib/features";

type Step = { sel?: string[]; title: string; text: string; need?: FeatureKey };

/** Every step of the first-visit tour. Steps whose button is not on screen (phone vs laptop) are left out. */
const STEPS: Step[] = [
  { sel: ["#nav", ".mbtn"], title: "The menu", text: "Shop has every piece, Collections has themed edits and Drops shows what is coming next. Social, Reels and Affiliate are here too. On a phone, tap ☰ to open it." },
  { sel: ["#tabs"], title: "Quick tabs", text: "Home, Shop, Social, Earn and your Bag stay one tap away at the bottom of the screen." },
  { sel: [".hsrch"], title: "Search", text: "Type a name, colour or style to find a piece fast." },
  { sel: ["article.pc"], title: "A piece", text: "Tap any piece to see all its photos, pick your size and add it to the bag. The heart saves it for later." },
  { sel: ['header [aria-label="Saved"]'], title: "Saved", text: "Everything you hearted waits here, so you can come back to it." },
  { sel: ["header [data-bag]", "#tabs button"], title: "Your bag", text: "See what you picked, add a coupon and check out." },
  { sel: [".zk-acct"], title: "Your account", text: "Sign in to track orders, see your Club pass, your posts and your partner earnings." },
  { sel: ["#thm"], title: "Light or dark", text: "Switch the look of the store any time." },
  { sel: [".clubbar"], title: "ZANKYO Club", text: "A monthly pass gives you money off every piece plus member perks." },
  { need: "decart_tryon", title: "Try it on", text: "On shop and product pages the Try-On button shows a piece on you before you buy." },
  { need: "social", title: "ZANKYO Social", text: "Post your fits, watch stories and reels, follow people, chat, and tag the pieces you wear so others can shop them." },
  { need: "affiliates", title: "Earn with us", text: "Get your own link from Affiliate. When someone buys through it, you earn a commission." },
  { need: "drops", title: "Drops", text: "New releases land with a countdown on the Drops page, so you never miss one." },
];

const KEY_FIRST = "zk_tour_seen", KEY_DAY = "zk_tour_day", KEY_VISIT = "zk_tour";
const SKIP_PATH = /^\/(checkout|auth|order-success|admin|launch|main)(\/|$)/;

function due(mode: string): boolean {
  try {
    if (mode === "first") return !localStorage.getItem(KEY_FIRST);
    if (mode === "day") return Date.now() - (Number(localStorage.getItem(KEY_DAY)) || 0) >= 864e5;
    return !sessionStorage.getItem(KEY_VISIT);
  } catch { return false; }
}
function markSeen() {
  try { localStorage.setItem(KEY_FIRST, "1"); localStorage.setItem(KEY_DAY, String(Date.now())); sessionStorage.setItem(KEY_VISIT, "1"); } catch { /* private mode */ }
}
const visible = (el: Element | null): el is HTMLElement => {
  if (!el) return false;
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== "hidden";
};
const find = (s: Step) => (s.sel ?? []).map((q) => document.querySelector(q)).find(visible) ?? null;

/** Guided tour for new shoppers: Admin → Edit Store → Shopper tour decides if, how often and until when it shows. */
export function Tour() {
  const { pathname } = useLocation();
  const { text, on } = useContent();
  const features = useFeatures();
  const [steps, setSteps] = useState<Step[] | null>(null);
  const [i, setI] = useState(-1); // -1 = welcome card
  const [box, setBox] = useState<DOMRect | null>(null);
  const card = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);

  const mode = text("tour.mode"), until = text("tour.until");
  const enabled = on("tour.on") && mode !== "off" && (!Number.isFinite(Date.parse(`${until}:00+05:30`)) || Date.now() < Date.parse(`${until}:00+05:30`));

  // Decide once per page load; wait for the opening motion to finish first.
  useEffect(() => {
    if (steps || !enabled || SKIP_PATH.test(pathname) || isSocialPath(pathname) || window.self !== window.top || location.search.includes("edit=1") || !due(mode)) return;
    const d = document.documentElement;
    d.dataset["tour"] = "wait";
    let stop = false;
    const go = () => {
      if (stop) return;
      if (d.classList.contains("zk-intro") || document.getElementById("zki")) { window.setTimeout(go, 300); return; }
      window.setTimeout(() => {
        if (stop) return;
        setSteps(STEPS.filter((s) => !s.need || features[s.need]));
        markSeen();
        d.dataset["tour"] = "on";
      }, 700);
    };
    go();
    return () => { stop = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled]);

  const close = useCallback(() => { setSteps(null); setI(-1); delete document.documentElement.dataset["tour"]; }, []);
  // Leaving to a page where the tour does not belong (checkout, Social) ends it.
  useEffect(() => { if (steps && (SKIP_PATH.test(pathname) || isSocialPath(pathname))) close(); }, [pathname, steps, close]);

  const step = steps && i >= 0 && i < steps.length ? steps[i] : null;
  const target = useRef<HTMLElement | null>(null);

  // Move to the next step that can be shown (buttons differ between phone and laptop).
  const move = useCallback((dir: 1 | -1) => {
    if (!steps) return;
    let n = i + dir;
    while (n >= 0 && n < steps.length && steps[n]!.sel && !find(steps[n]!)) n += dir;
    if (n < -1) n = -1;
    setI(n);
  }, [steps, i]);

  useEffect(() => {
    if (!step) { target.current = null; setBox(null); return; }
    const el = step.sel ? find(step) : null;
    target.current = el;
    if (!el) { setBox(null); return; }
    const r = el.getBoundingClientRect();
    if (r.top < 60 || r.bottom > window.innerHeight - 80) el.scrollIntoView({ block: "center", behavior: "smooth" });
    let raf = 0;
    const tick = () => { if (target.current) setBox(target.current.getBoundingClientRect()); };
    const onMove = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(tick); };
    tick();
    const t = window.setTimeout(tick, 450);
    window.addEventListener("scroll", onMove, { passive: true });
    window.addEventListener("resize", onMove);
    return () => { cancelAnimationFrame(raf); window.clearTimeout(t); window.removeEventListener("scroll", onMove); window.removeEventListener("resize", onMove); };
  }, [step]);

  // Card sits below the highlighted button, or above it when there is no room.
  useLayoutEffect(() => {
    const c = card.current;
    if (!c || !box) { setPos(null); return; }
    const w = c.offsetWidth, h = c.offsetHeight, m = 12;
    const left = Math.min(Math.max(m, box.left + box.width / 2 - w / 2), window.innerWidth - w - m);
    const below = box.bottom + 14;
    const top = below + h < window.innerHeight - m ? below : Math.max(m, box.top - h - 14);
    setPos({ top, left });
  }, [box, i]);

  useEffect(() => {
    if (!steps) return;
    const k = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
      else if (e.key === "ArrowRight") { if (steps && i >= steps.length) close(); else move(1); }
      else if (e.key === "ArrowLeft" && i > -1) move(-1);
    };
    document.addEventListener("keydown", k);
    return () => document.removeEventListener("keydown", k);
  }, [steps, i, move, close]);

  useEffect(() => { card.current?.querySelector<HTMLButtonElement>(".zt-go")?.focus({ preventScroll: true }); }, [i, steps]);

  if (!steps) return null;
  const total = steps.length;
  const last = i >= total;
  const pad = 8;
  return (
    <div className="zk-tour" role="dialog" aria-modal="true" aria-label="Store tour">
      {box ? (
        <div className="zt-spot" style={{ top: box.top - pad, left: box.left - pad, width: box.width + pad * 2, height: box.height + pad * 2 }} />
      ) : (
        <div className="zt-dim" />
      )}
      <div ref={card} className={`zt-card${box ? "" : " mid"}${i < 0 || last ? " big" : ""}`} style={box && pos ? { top: pos.top, left: pos.left } : undefined} key={i}>
        {i < 0 ? (
          <>
            <p className="zt-k">{text("tour.kicker")}</p>
            <h2>{text("tour.title")}</h2>
            <p>{text("tour.text")}</p>
            <div className="zt-row">
              <button type="button" className="zt-skip" onClick={close}>Skip tour</button>
              <button type="button" className="zt-go" onClick={() => move(1)}>Start the tour →</button>
            </div>
          </>
        ) : last ? (
          <>
            <p className="zt-k">Done</p>
            <h2>You're all set</h2>
            <p>That's everything. Happy shopping, and welcome to ZANKYO.</p>
            <div className="zt-row">
              <button type="button" className="zt-skip" onClick={() => move(-1)}>Back</button>
              <button type="button" className="zt-go" onClick={close}>Start shopping</button>
            </div>
          </>
        ) : step && (
          <>
            <p className="zt-k">{i + 1} / {total}</p>
            <h2>{step.title}</h2>
            <p>{step.text}</p>
            <div className="zt-bar"><i style={{ width: `${((i + 1) / total) * 100}%` }} /></div>
            <div className="zt-row">
              <button type="button" className="zt-skip" onClick={close}>Skip</button>
              <span>
                {i > 0 && <button type="button" className="zt-back" onClick={() => move(-1)}>Back</button>}
                <button type="button" className="zt-go" onClick={() => move(1)}>{i === total - 1 ? "Finish" : "Next"}</button>
              </span>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
