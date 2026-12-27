import type { SoundInfo } from "./reels";

/** Browser-safe rules for stories. */
export const STORY_HOURS = 24;
export const STORY_MAX_BYTES = 50 * 1024 * 1024;
export const STORY_MAX_SECONDS = 60;
export const STORY_PHOTO_SECONDS = 6;
export const STORY_CAPTION = 200;

export interface StoryItem {
  id: string; kind: "photo" | "video"; url: string; caption: string; duration: number; createdAt: string; seen: boolean; liked: boolean;
  /** Only filled for your own stories. */
  views: number | null; likes: number | null;
  products: Array<{ id: string; handle: string; title: string; price: number; image: string | null }>;
  sound: SoundInfo | null;
}
export interface StoryGroup {
  userId: string; username: string; avatarUrl: string | null; verified: boolean; member: "silver" | "gold" | "obsidian" | null; code: string | null;
  mine: boolean; following: boolean; seen: boolean; /** Shown in the row on the Social home. Everybody else's story still opens from their photo. */ rail: boolean; items: StoryItem[];
}

/**
 * Who stands in the row on the Social home: yourself, people you follow, people who follow you,
 * and a few others: the three most watched and liked right now, and two surprises that change every day.
 */
export function railPeople(people: Array<{ userId: string; mine: boolean; close: boolean; score: number }>, seed: string) {
  const near = people.filter((p) => p.mine || p.close), far = people.filter((p) => !p.mine && !p.close);
  const few = near.length ? [3, 2] as const : [8, 4] as const;
  const hash = (s: string) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
  const hot = far.filter((p) => p.score > 0).sort((a, b) => b.score - a.score || a.userId.localeCompare(b.userId)).slice(0, few[0]);
  const rest = far.filter((p) => !hot.includes(p)).sort((a, b) => hash(seed + a.userId) - hash(seed + b.userId)).slice(0, few[1]);
  return new Set([...near, ...hot, ...rest].map((p) => p.userId));
}

/** You first, then people with something new (followed first), then what you have already watched. */
export function orderStories(groups: StoryGroup[]) {
  const rank = (g: StoryGroup) => (g.mine ? 0 : g.seen ? 3 : g.following ? 1 : 2);
  const last = (g: StoryGroup) => g.items[g.items.length - 1]?.createdAt ?? "";
  return [...groups].sort((a, b) => rank(a) - rank(b) || last(b).localeCompare(last(a)));
}
/** Where a group opens: the first unseen story, or the start when all were watched. */
export function firstUnseen(g: StoryGroup) {
  const i = g.items.findIndex((x) => !x.seen);
  return i < 0 ? 0 : i;
}
