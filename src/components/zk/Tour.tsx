import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "@tanstack/react-router";
import { create } from "zustand";
import { useContent } from "@/components/zk/content";
import { useFeatures } from "@/hooks/useFeatures";
import { useAuth } from "@/hooks/useAuth";
import { useCartStore } from "@/stores/cartStore";
import { isSocialPath } from "@/components/social/SocialChrome";
import { useStoryViewer } from "@/components/social/stories";
import type { FeatureKey } from "@/lib/features";

type Step = {
  sel?: string[]; title: string; text: string; need?: FeatureKey;
  /** Page to open first. */ go?: string;
  /** Runs before the step shows (opens a sheet…). */ act?: () => void;
  /** The shopper taps the lit button themselves; the step moves on when `done` turns true. */ tap?: boolean; done?: () => boolean;
  /** Needs a signed-in shopper; otherwise only the text is shown. */ signed?: boolean;
};
export type TourId = "store" | "product" | "social" | "affiliate";
type Tour = { id: TourId; on: string; welcome?: { k: string; title: string; text: string }; steps: Step[]; where: (p: string) => boolean };

const bagCount = () => useCartStore.getState().items.reduce((n, i) => n + i.quantity, 0);
let bagAtStart = 0;
const STORE_PATH = (p: string) => !/^\/(checkout|auth|order-success|admin|launch|main)(\/|$)/.test(p) && !isSocialPath(p);

const TOURS: Record<TourId, Tour> = {
  store: {
    id: "store", on: "tour.on", where: STORE_PATH, steps: [
      { sel: ["#nav", ".mbtn"], title: "The menu", text: "Shop has every piece, Collections has themed edits and Drops shows what is coming next. Social, Reels and Affiliate are here too. On a phone, tap ☰ to open it." },
      { sel: ["#tabs"], title: "Quick tabs", text: "Home, Shop, Social, Earn and your Bag stay one tap away at the bottom of the screen." },
      { sel: [".hsrch"], title: "Search", text: "Type a name, colour or style. The red button filters by price, type and size." },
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
    ],
  },
  product: {
    id: "product", on: "tour.product", where: STORE_PATH, steps: [
      { sel: [".pd .sizes"], tap: true, done: () => !!document.querySelector(".pd .sz[aria-pressed=true]"), title: "1. Pick your size", text: "Tap your size. Not sure which one? Size guide shows the measurements of every size." },
      { sel: [".pd .buy .btn:not(.r)"], tap: true, act: () => { bagAtStart = bagCount(); }, done: () => bagCount() > bagAtStart, title: "2. Add to bag", text: "Now tap Add to bag. Buy now skips the bag and goes straight to checkout." },
      { sel: ["header [data-bag]", "#tabs button"], tap: true, done: () => !!document.querySelector("#ov.on"), title: "3. Open your bag", text: "Your piece is in the bag. Tap it to see everything, add a coupon and check out." },
    ],
  },
  social: {
    id: "social", on: "tour.social", where: (p) => isSocialPath(p),
    welcome: { k: "Tutorial", title: "ZANKYO Social", text: "See how to watch reels, upload posts, stories and reels, add hashtags, tag pieces and chat. It takes a minute." },
    steps: [
      { sel: ['[aria-label="Stories"]'], go: "/social", title: "Stories", text: "Tap a circle to watch someone's story. Tap to go to the next one; it only moves when you tap." },
      { need: "reels", sel: ['.zsa-rail a[href="/reels"]', 'nav[aria-label="Social tabs"] a[aria-label="Reels"]'], go: "/social", title: "Watch reels", text: "Open Reels. Swipe up for the next reel, tap to pause, and tap the pieces in a reel to shop them." },
      { sel: [".zsa-rail button[aria-haspopup=dialog]", 'nav[aria-label="Social tabs"] [aria-label="Create"]'], go: "/social", title: "Upload", text: "Tap Create to share something new." },
      { sel: [".zkc-choice"], act: () => useStoryViewer.setState({ create: true }), title: "Post, Story or Reel", text: "Post holds up to 10 photos, a Story is gone after 24 hours and a Reel is a video up to 59 seconds." },
      { signed: true, sel: ["main textarea"], act: () => useStoryViewer.setState({ create: false }), go: "/social/new", title: "Caption and hashtags", text: "Write your caption. Type # and the hashtags people already use show up; swipe the row to see more. Up to 5 per post or reel, none on stories." },
      { signed: true, sel: ['[aria-label="Tag products"]'], go: "/social/new", title: "Tag pieces", text: "Search and attach the pieces in your fit. People can shop them right from your post, and as a partner you earn when they buy." },
      { sel: ['.zsa-rail a[href="/social/inbox"]', 'nav[aria-label="Social tabs"] a[aria-label="Messages"]', 'a[aria-label="Messages"]'], act: () => useStoryViewer.setState({ create: false }), go: "/social", title: "Chat", text: "Messages is where you chat. Send pieces (search them right in the chat), photos, and reply to stories." },
      { sel: ['.zsa-rail a[href="/social/notifications"]', 'a[aria-label="Notifications"]'], go: "/social", title: "Notifications", text: "Likes, comments, follows and reposts show up here." },
    ],
  },
  affiliate: {
    id: "affiliate", on: "tour.affiliate", where: (p) => p === "/affiliate" || isSocialPath(p),
    welcome: { k: "Tutorial", title: "Earn with ZANKYO", text: "See how your code, your links and tagged pieces earn you money." },
    steps: [
      { sel: [".af-rate"], go: "/affiliate", title: "Your rate", text: "This is what you earn on every piece someone buys through you. Club members can earn more while their pass is active." },
      { sel: [".af-steps"], go: "/affiliate", title: "How it works", text: "Join, share your link, and earn when someone buys within the days shown." },
      { sel: ["#join", ".af-join"], go: "/affiliate", title: "Join", text: "Sign in and join to get your own code and links." },
      { sel: [".af-pass"], go: "/affiliate", title: "Your code", text: "Copy your code and share it anywhere. Shoppers who use it credit you." },
      { sel: [".af-links"], go: "/affiliate", title: "Product links", text: "Every piece has its own link. Copy it or share it on WhatsApp in one tap." },
      { sel: [".af-money"], go: "/affiliate", title: "Your earnings", text: "Waiting turns into Approved after delivery, then Paid out." },
      { need: "social", signed: true, sel: ['[aria-label="Tag products"]'], go: "/social/new", title: "Attach pieces to posts", text: "When you post on Social or make a reel, tag the pieces you wear here. Buyers from your post credit you too." },
    ],
  },
};

const SEEN = (id: TourId) => `zk_tour_${id}_seen`;
const KEY_DAY = "zk_tour_day", KEY_VISIT = "zk_tour";
function due(id: TourId, mode: string): boolean {
  try {
    if (id !== "store") return !localStorage.getItem(SEEN(id));
    if (mode === "first") return !localStorage.getItem("zk_tour_seen");
    if (mode === "day") return Date.now() - (Number(localStorage.getItem(KEY_DAY)) || 0) >= 864e5;
    return !sessionStorage.getItem(KEY_VISIT);
  } catch { return false; }
}
function markSeen(id: TourId) {
  try {
    if (id !== "store") { localStorage.setItem(SEEN(id), "1"); return; }
    localStorage.setItem("zk_tour_seen", "1"); localStorage.setItem(KEY_DAY, String(Date.now())); sessionStorage.setItem(KEY_VISIT, "1");
  } catch { /* private mode */ }
}
const visible = (el: Element | null): el is HTMLElement => {
  if (!el) return false;
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== "hidden";
};
const find = (s: Step) => (s.sel ?? []).map((q) => document.querySelector(q)).find(visible) ?? null;
const busy = () => document.documentElement.classList.contains("zk-intro") || !!document.getElementById("zki");

const useTourState = create<{ id: TourId | null; manual: boolean }>()(() => ({ id: null, manual: false }));
/** Starts a tutorial from a button. */
export const startTour = (id: TourId) => useTourState.setState({ id, manual: true });

/** "Tutorial" button: shows only while that tutorial is switched on in Admin → Edit Store → Shopper tour. */
export function TourButton({ id, className, children }: { id: TourId; className?: string; children: React.ReactNode }) {
  const { on } = useContent();
  if (!on(TOURS[id].on)) return null;
  return <button type="button" className={className} onClick={() => startTour(id)} aria-label="Tutorial">{children}</button>;
}

/** Step-by-step tutorials. Admin → Edit Store → Shopper tour switches each one and sets how often the store tour shows. */
export function Tour() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { text, on } = useContent();
  const features = useFeatures();
  const { user } = useAuth();
  const { id, manual } = useTourState();
  const [steps, setSteps] = useState<Step[] | null>(null);
  const [i, setI] = useState(-1); // -1 = welcome card
  const [box, setBox] = useState<DOMRect | null>(null);
  const card = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);
  const tour = id ? TOURS[id] : null;

  const mode = text("tour.mode"), until = Date.parse(`${text("tour.until")}:00+05:30`);
  const live = !Number.isFinite(until) || Date.now() < until;
  const allowed = (t: TourId) => on(TOURS[t].on) && live && (t !== "store" || mode !== "off");
  const framed = typeof window !== "undefined" && (window.self !== window.top || location.search.includes("edit=1"));

  // Automatic starts: the store tour on opening, the others the first time their page or the size picker shows up.
  useEffect(() => {
    if (id || framed || document.documentElement.dataset["launch"]) return;
    const pick = (): TourId | null => {
      if (busy()) return null;
      if (TOURS.product.where(pathname) && document.querySelector(".pd .sizes") && allowed("product") && due("product", mode)) return "product";
      if (isSocialPath(pathname) && features.social && allowed("social") && due("social", mode)) return "social";
      if (pathname === "/affiliate" && features.affiliates && allowed("affiliate") && due("affiliate", mode)) return "affiliate";
      if (STORE_PATH(pathname) && allowed("store") && due("store", mode)) return "store";
      return null;
    };
    if (STORE_PATH(pathname) && allowed("store") && due("store", mode)) document.documentElement.dataset["tour"] = "wait";
    const t = window.setInterval(() => { const n = pick(); if (n) { window.clearInterval(t); useTourState.setState({ id: n, manual: false }); } }, 700);
    return () => { window.clearInterval(t); if (document.documentElement.dataset["tour"] === "wait") delete document.documentElement.dataset["tour"]; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, pathname, mode, live, features.social, features.affiliates]);

  // A tour starts: build its steps.
  useEffect(() => {
    if (!tour) return;
    if (!manual && !allowed(tour.id)) { useTourState.setState({ id: null }); return; }
    markSeen(tour.id);
    setSteps(tour.steps.filter((s) => !s.need || features[s.need]).map((s) => (s.signed && !user ? (({ sel: _s, go: _g, ...rest }) => ({ ...rest, text: `${s.text} Sign in first to try it.` }))(s) : s)));
    setI(tour.welcome || tour.id === "store" ? -1 : 0);
    document.documentElement.dataset["tour"] = "on";
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tour]);

  const close = useCallback(() => {
    setSteps(null); setI(-1); setBox(null);
    useTourState.setState({ id: null, manual: false });
    delete document.documentElement.dataset["tour"];
  }, []);
  // Leaving to a page where the tutorial does not belong ends it.
  useEffect(() => { if (tour && steps && !tour.where(pathname)) close(); }, [pathname, tour, steps, close]);

  const step = steps && i >= 0 && i < steps.length ? steps[i] : null;
  const target = useRef<HTMLElement | null>(null);
  const [ready, setReady] = useState(true);

  const dir = useRef<1 | -1>(1);
  const move = useCallback((d: 1 | -1) => { dir.current = d; setI((n) => Math.max(-1, n + d)); }, []);

  // Show a step: open its page, run its action, find its button (skipping it when that button is not there).
  useEffect(() => {
    target.current = null; setBox(null);
    if (!step) return;
    let stop = false, tries = 0;
    setReady(!step.sel);
    step.act?.();
    const away = !!step.go && pathname !== step.go;
    if (away) void navigate({ to: step.go! });
    if (!step.sel) return;
    const look = () => {
      if (stop) return;
      const el = find(step);
      if (!el) { if (++tries < (away ? 14 : 1)) { window.setTimeout(look, 250); return; } setI((n) => Math.max(-1, n + dir.current)); return; }
      target.current = el;
      const r = el.getBoundingClientRect();
      if (r.top < 70 || r.bottom > window.innerHeight - 90) el.scrollIntoView({ block: "center", behavior: "smooth" });
      setBox(el.getBoundingClientRect()); setReady(true);
    };
    look();
    return () => { stop = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);

  // Keep the highlight on its button while the page scrolls; move on by itself once the shopper did the step.
  useEffect(() => {
    if (!step) return;
    let raf = 0;
    const tick = () => { if (target.current) setBox(target.current.getBoundingClientRect()); };
    const onMove = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(tick); };
    const t = window.setInterval(() => { tick(); if (step.done?.()) move(1); }, 400);
    window.addEventListener("scroll", onMove, { passive: true });
    window.addEventListener("resize", onMove);
    return () => { cancelAnimationFrame(raf); window.clearInterval(t); window.removeEventListener("scroll", onMove); window.removeEventListener("resize", onMove); };
  }, [step, move]);

  useLayoutEffect(() => {
    const c = card.current;
    if (!c || !box) { setPos(null); return; }
    const w = c.offsetWidth, h = c.offsetHeight, m = 12;
    const left = Math.min(Math.max(m, box.left + box.width / 2 - w / 2), window.innerWidth - w - m);
    const below = box.bottom + 16;
    const top = below + h < window.innerHeight - m ? below : Math.max(m, box.top - h - 16);
    setPos({ top, left });
  }, [box, i]);

  useEffect(() => {
    if (!steps) return;
    const k = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
      else if (e.key === "ArrowRight") { if (i >= steps.length) close(); else move(1); }
      else if (e.key === "ArrowLeft" && i > -1) move(-1);
    };
    document.addEventListener("keydown", k);
    return () => document.removeEventListener("keydown", k);
  }, [steps, i, move, close]);

  useEffect(() => { card.current?.querySelector<HTMLButtonElement>(".zt-go")?.focus({ preventScroll: true }); }, [i, steps]);

  if (!steps || !tour) return null;
  const total = steps.length;
  const last = i >= total;
  if (last && tour.id === "product") { queueMicrotask(close); return null; }
  const pad = 8;
  const welcome = tour.welcome ?? { k: text("tour.kicker"), title: text("tour.title"), text: text("tour.text") };
  return (
    <div className={`zk-tour${step?.tap ? " tap" : ""}`} role="dialog" aria-modal={!step?.tap} aria-label="Tutorial">
      {box ? (
        <>
          <div className="zt-spot" style={{ top: box.top - pad, left: box.left - pad, width: box.width + pad * 2, height: box.height + pad * 2 }} />
          {step?.tap && <span className="zt-hand" aria-hidden style={{ top: box.top + box.height / 2, left: box.left + Math.min(box.width / 2, 60) }} />}
        </>
      ) : (
        <div className="zt-dim" />
      )}
      {ready && (
        <div ref={card} className={`zt-card${box ? "" : " mid"}${i < 0 || last ? " big" : ""}`} style={box && pos ? { top: pos.top, left: pos.left } : undefined} key={`${tour.id}${i}`}>
          {i < 0 ? (
            <>
              <p className="zt-k">{welcome.k}</p>
              <h2>{welcome.title}</h2>
              <p>{welcome.text}</p>
              <div className="zt-row">
                <button type="button" className="zt-skip" onClick={close}>Skip</button>
                <button type="button" className="zt-go" onClick={() => move(1)}>Start →</button>
              </div>
            </>
          ) : last ? (
            <>
              <p className="zt-k">Done</p>
              <h2>You're all set</h2>
              <p>{tour.id === "store" ? "That's everything. Happy shopping, and welcome to ZANKYO." : "That's it. You can open this tutorial again any time from its ? button."}</p>
              <div className="zt-row">
                <button type="button" className="zt-skip" onClick={() => move(-1)}>Back</button>
                <button type="button" className="zt-go" onClick={close}>{tour.id === "store" ? "Start shopping" : "Got it"}</button>
              </div>
            </>
          ) : step && (
            <>
              <p className="zt-k">{i + 1} / {total}{step.tap ? " · your turn" : ""}</p>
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
      )}
    </div>
  );
}
