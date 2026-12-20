/**
 * Who gets seen how often. Three rules:
 * 1. People who upload regularly are shown more.
 * 2. That only counts fully when viewers like it: likes, comments and saves compared with views. This rule is the same for everyone.
 * 3. New reels get a fair trial before rule 2 judges them, so newcomers are seen too, just less than loved regulars.
 */
export interface Reactions { views: number; likes: number; dislikes?: number; comments: number; saves: number }

/** 12 reaction points per 100 views is a normal, healthy reel. */
const HEALTHY = 0.12;
/** Until about this many views, a reel is mostly judged as "normal". */
const TRIAL_VIEWS = 40;

/** 0.3 (watched, but nobody cares) … 1 (normal or still new) … 3 (people love it). */
export function engagementBoost(e: Reactions | undefined): number {
  if (!e) return 1;
  const points = e.likes + 2 * e.comments + 2 * e.saves - (e.dislikes ?? 0);
  const rate = (Math.max(0, points) + HEALTHY * TRIAL_VIEWS) / (Math.max(0, e.views) + TRIAL_VIEWS);
  return Math.min(3, Math.max(0.3, rate / HEALTHY));
}

/** Different days with an upload in the last 3 weeks: 1 day = 1x, 10 or more days = 3.25x. Ten uploads on one day count as one. */
export function rhythmBoost(uploads: string[], now = Date.now()): number {
  const days = new Set(uploads.filter((d) => now - Date.parse(d) < 21 * 864e5).map((d) => d.slice(0, 10)));
  return 1 + Math.min(9, Math.max(0, days.size - 1)) * 0.25;
}

/** Both together: without reactions, uploading often barely helps. */
export function creatorWeight(rhythm: number, engagement: number): number {
  return (1 + (rhythm - 1) * Math.min(1, engagement)) * engagement;
}

/** Someone you follow reposted it: up to 3x, fading away over two weeks. */
export function repostBoost(at: number | undefined, now = Date.now()): number {
  return at ? 1 + 2 * Math.min(1, Math.max(0, 1 - (now - at) / (14 * 864e5))) : 1;
}

/** Weighted lottery for one page. One creator fills at most two places while others are waiting. */
export function drawPage<T extends { userId: string; w: number }>(rows: T[], size: number, random: () => number = Math.random): T[] {
  const ranked = rows.filter((r) => r.w > 0).map((r) => ({ r, k: Math.pow(random(), 1 / r.w) })).sort((a, b) => b.k - a.k).map((x) => x.r);
  const per = new Map<string, number>(), page: T[] = [], rest: T[] = [];
  for (const r of ranked) {
    const n = per.get(r.userId) ?? 0;
    if (page.length < size && n < 2) { page.push(r); per.set(r.userId, n + 1); } else rest.push(r);
  }
  return [...page, ...rest.slice(0, Math.max(0, size - page.length))];
}

/** Upload days per creator, from the newest posts and reels. */
export function uploadsByCreator(rows: Array<{ user_id: string; created_at: string }>): Map<string, string[]> {
  const m = new Map<string, string[]>();
  for (const r of rows) m.set(r.user_id, [...(m.get(r.user_id) ?? []), r.created_at]);
  return m;
}
