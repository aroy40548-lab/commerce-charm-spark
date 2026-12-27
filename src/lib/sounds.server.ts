import type { supabaseAdmin } from "@/integrations/supabase/client.server";
import { hiddenCreators } from "./account.server";
import { audioPathOf, cutSound, fitPart, type SoundInfo, type SoundPart } from "./reels";
import { people } from "./social.server";
import { publicMediaUrls } from "./publicMedia";
type Db = typeof supabaseAdmin;

/** Sounds by the reel they come from. Only live reels of active creators; anything else is left out. */
export async function soundInfo(sb: Db, reelIds: string[], me: string | null): Promise<Map<string, SoundInfo>> {
  const map = new Map<string, SoundInfo>();
  const ids = [...new Set(reelIds)].slice(0, 200);
  if (!ids.length) return map;
  const [{ data: found }, hidden, { data: used }, { data: usedOn }, { data: kept }] = await Promise.all([
    sb.from("reels").select("id, user_id, video_path, caption, duration, trim_start, trim_end").in("id", ids).eq("status", "live"),
    hiddenCreators(sb),
    sb.from("reels").select("sound_reel_id").in("sound_reel_id", ids),
    sb.from("item_sounds").select("sound_reel_id").in("sound_reel_id", ids).in("kind", ["post", "story"]),
    me ? sb.from("saves").select("item_id").eq("user_id", me).eq("kind", "sound").in("item_id", ids) : Promise.resolve({ data: [] as Array<{ item_id: string }> }),
  ]);
  const rows = (found ?? []).filter((r) => !hidden.has(r.user_id));
  const [who, urls] = await Promise.all([
    people(sb, rows.map((r) => r.user_id)),
    Promise.resolve(publicMediaUrls("reels", rows.flatMap((r) => [r.video_path, audioPathOf(r.video_path)]))),
  ]);
  const uses = new Map<string, number>();
  for (const u of [...(used ?? []), ...(usedOn ?? [])]) if (u.sound_reel_id) uses.set(u.sound_reel_id, (uses.get(u.sound_reel_id) ?? 0) + 1);
  const saved = new Set((kept ?? []).map((x) => x.item_id));
  for (const r of rows) {
    // The small sound file holds only the clip. Older reels have none, so their video is used from the cut on.
    const own = urls.get(audioPathOf(r.video_path));
    const p = who.get(r.user_id);
    map.set(r.id, {
      reelId: r.id, url: own || urls.get(r.video_path) || "",
      start: own ? 0 : Number(r.trim_start ?? 0), end: own || r.trim_end == null ? null : Number(r.trim_end),
      by: p?.username ?? "ZANKYO member", avatarUrl: p?.avatarUrl ?? null, caption: r.caption, seconds: Number(r.duration ?? 0),
      uses: uses.get(r.id) ?? 0, saved: saved.has(r.id),
    });
  }
  return map;
}

/** The reel a sound first came from. */
export async function soundRoot(sb: Db, id: string) {
  const { data } = await sb.from("reels").select("id, sound_reel_id").eq("id", id).eq("status", "live").maybeSingle();
  return data ? data.sound_reel_id ?? data.id : null;
}

export type SoundOn = "post" | "story" | "reel";

/** Puts a sound on something that was just shared. False = shared without it (sound gone, or the table is not there yet). */
export async function putSound(sb: Db, kind: SoundOn, itemId: string, part: SoundPart) {
  const root = await soundRoot(sb, part.id);
  if (!root) return false;
  const { data: r } = await sb.from("reels").select("duration").eq("id", root).maybeSingle();
  const fit = fitPart(Number(r?.duration ?? 0), part.start, part.seconds);
  const { error } = await sb.from("item_sounds").insert({ kind, item_id: itemId, sound_reel_id: root, start_at: fit.start, seconds: fit.seconds });
  return !error;
}

/** The sounds on these posts, stories or reels, cut to the chosen part. */
export async function soundsOn(sb: Db, kind: SoundOn, itemIds: string[], me: string | null): Promise<Map<string, SoundInfo>> {
  const out = new Map<string, SoundInfo>();
  if (!itemIds.length) return out;
  // Before the table exists nothing has a sound.
  const { data } = await sb.from("item_sounds").select("item_id, sound_reel_id, start_at, seconds").eq("kind", kind).in("item_id", itemIds);
  if (!data?.length) return out;
  const info = await soundInfo(sb, data.map((d) => d.sound_reel_id), me);
  for (const d of data) { const x = info.get(d.sound_reel_id); if (x?.url) out.set(d.item_id, cutSound(x, { start: Number(d.start_at), seconds: Number(d.seconds) })); }
  return out;
}
