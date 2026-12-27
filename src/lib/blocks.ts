/** The parts of the website a person can be shut out of, one by one. */
export const AREAS = [
  { key: "social", label: "ZANKYO Social", hint: "Social and Reels show only the ban page. No posts, likes, comments, chats or stories." },
  { key: "store", label: "Store", hint: "Shop, products, drops and checkout show only the ban page. No orders, Club pass or reviews." },
  { key: "affiliate", label: "Affiliate Partner", hint: "The partner page shows only the ban page, and new orders through their link earn nothing." },
] as const;
export type Area = (typeof AREAS)[number]["key"];
export type Block = { area: Area | "device"; reason: string; until: string | null };

export const isActive = (b: { until: string | null } | null | undefined, now = Date.now()) => !!b && (!b.until || Date.parse(b.until) > now);

const when = (iso: string) => new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "long", year: "numeric", hour: "numeric", minute: "2-digit" }).format(new Date(iso));

export const banUntil = when;

export const areaName = (k: Area) => ({ social: "ZANKYO Social", store: "the ZANKYO Store", affiliate: "ZANKYO Affiliate" })[k];

/** The sentence a blocked person reads: on the account page, in the notification and when they try something. */
export function blockText(b: Block) {
  if (b.area === "device") return `This account and device were banned by the ZANKYO system${b.until ? ` until ${when(b.until)}` : " permanently"}. Reason: ${b.reason.replace(/[.\s]+$/, "")}. Questions: help@zankyo.in`;
  return `You are banned from ${areaName(b.area)}${b.until ? ` until ${when(b.until)}` : " permanently"}. Reason: ${b.reason.replace(/[.\s]+$/, "")}. Questions: help@zankyo.in`;
}

/** The part of the website a page belongs to. A blocked part shows its own ban page; the rest stays open. */
export function areaOf(path: string): Area | null {
  const on = (p: string) => path === p || path.startsWith(`${p}/`);
  if (["/social", "/reels", "/u", "/p", "/tag", "/search"].some(on)) return "social";
  if (["/shop", "/product", "/collections", "/drops", "/checkout", "/club"].some(on)) return "store";
  return on("/affiliate") ? "affiliate" : null;
}
