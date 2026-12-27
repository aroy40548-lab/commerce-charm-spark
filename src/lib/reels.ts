// Shared, browser-safe reel rules.
export const MAX_REEL_SECONDS = 59;
export const MAX_REEL_BYTES = 50 * 1024 * 1024;
export const REEL_TYPES = ["video/mp4", "video/quicktime", "video/webm"] as const;

export function reelLengthOk(seconds: number) {
  return Number.isFinite(seconds) && seconds > 0 && seconds <= MAX_REEL_SECONDS + 0.5;
}

/** Public display name — never an email address. */
export function publicName(p: { first_name?: string | null; last_name?: string | null; username?: string | null }) {
  const first = p.first_name?.trim();
  if (first && !first.includes("@")) {
    const last = p.last_name?.trim();
    return last && !last.includes("@") ? `${first} ${last.charAt(0).toUpperCase()}.` : first;
  }
  const u = p.username?.trim();
  if (u && !u.includes("@")) return u;
  return "ZANKYO member";
}

/** Product link that credits an affiliate. */
export function productAffiliateLink(origin: string, handle: string, code: string) {
  return `${origin}/product/${encodeURIComponent(handle)}?ref=${encodeURIComponent(code)}`;
}

export function reelLink(origin: string, id: string, code: string | null) {
  return `${origin}/reels/${id}${code ? `?ref=${encodeURIComponent(code)}` : ""}`;
}

/** Read a local video file's length in seconds (browser only). */
export function readVideoDuration(file: File): Promise<number> {
  return new Promise((resolve, reject) => {
    const v = document.createElement("video");
    v.preload = "metadata";
    const url = URL.createObjectURL(file);
    v.onloadedmetadata = () => { URL.revokeObjectURL(url); resolve(v.duration); };
    v.onerror = () => { URL.revokeObjectURL(url); reject(new Error("Couldn't read this video")); };
    v.src = url;
  });
}

// ---------- Usernames & profiles ----------
export const USERNAME_RE = /^[a-z0-9._]{3,20}$/;
export function normalizeUsername(v: string) {
  return v.trim().toLowerCase().replace(/^@/, "");
}
export function usernameOk(v: string) {
  const u = normalizeUsername(v);
  return USERNAME_RE.test(u) && !u.startsWith(".") && !u.endsWith(".") && !u.includes("..");
}
export function profileComplete(p: { full_name?: string | null; username?: string | null } | null | undefined) {
  return !!p && !!p.full_name?.trim() && !!p.username && usernameOk(p.username);
}

// ---------- Feed mix ----------
/** Priority levels the admin can choose. 0 = hidden from feed. */
export const PRIORITIES = [
  { value: 0, label: "Hide from feed" },
  { value: 1, label: "Normal" },
  { value: 2, label: "Boost" },
  { value: 4, label: "Top" },
] as const;

/** How much more often a reel shows up in the shuffled feed. `memberBoost` = ZANKYO Club feed priority (1x / 1.5x / 2.5x). */
export function feedWeight(o: { followed: boolean; reelPriority: number; creatorPriority: number; ageHours: number; memberBoost?: number }) {
  const push = Math.max(o.reelPriority, o.creatorPriority);
  if (o.reelPriority === 0 || o.creatorPriority === 0) return 0;
  let w = push * Math.max(o.memberBoost ?? 1, 1);
  if (o.followed) w *= 3;
  if (o.ageHours < 48) w *= 1.5;
  return w;
}

// ---------- Sounds ----------
/** A sound is the audio of the reel it was first posted with. */
export interface SoundInfo {
  reelId: string; url: string;
  /** Where the clip sits inside the file. `end` is null when it runs to the end. */
  start: number; end: number | null;
  by: string; avatarUrl: string | null; caption: string; seconds: number; uses: number; saved: boolean;
}

/** What is sent when something is shared with a sound: which one, from where, and how much of it. */
export interface SoundPart { id: string; start: number; seconds: number }
export const SOUND_MIN = 1, SOUND_MAX = 60;

/** Keeps the chosen part inside the sound. An unknown length (0) allows the full minute. */
export function fitPart(length: number, start: number, seconds: number) {
  const all = Math.min(SOUND_MAX, length >= SOUND_MIN ? length : SOUND_MAX), round = (n: number) => Math.round(n * 10) / 10;
  const take = round(Math.min(all, Math.max(SOUND_MIN, Number.isFinite(seconds) ? seconds : all)));
  return { start: round(Math.min(Math.max(0, all - take), Math.max(0, Number.isFinite(start) ? start : 0))), seconds: take };
}

/** The sound with only its chosen part playing. */
export function cutSound<T extends Pick<SoundInfo, "start" | "end">>(s: T, part: { start: number; seconds: number }): T {
  const start = s.start + part.start, end = start + part.seconds;
  return { ...s, start, end: s.end == null ? end : Math.min(end, s.end) };
}

/** The small sound file sits next to its video. */
export const audioPathOf = (videoPath: string) => `${videoPath.replace(/\.[a-z0-9]+$/i, "")}.sound.mp4`;

/** Sounds people use most come first, then the most watched and the newest. */
export function rankSounds(rows: Array<{ id: string; sound_reel_id: string | null; views: number; created_at: string }>) {
  const score = new Map<string, { uses: number; views: number; at: number }>();
  for (const r of rows) {
    const id = r.sound_reel_id ?? r.id, x = score.get(id) ?? { uses: 0, views: 0, at: 0 };
    if (r.sound_reel_id) x.uses++;
    x.views += r.views; x.at = Math.max(x.at, Date.parse(r.created_at) || 0);
    score.set(id, x);
  }
  return [...score].sort(([, a], [, b]) => b.uses - a.uses || b.views - a.views || b.at - a.at).map(([id]) => id);
}

export function soundMatches(s: Pick<SoundInfo, "by" | "caption">, q: string) {
  const text = `${s.by} ${s.caption}`.toLowerCase();
  return q.toLowerCase().replace("@", "").split(/\s+/).filter(Boolean).every((w) => text.includes(w));
}
