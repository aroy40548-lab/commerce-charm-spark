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
  mine: boolean; following: boolean; seen: boolean; items: StoryItem[];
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
