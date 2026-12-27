import type { supabaseAdmin } from "@/integrations/supabase/client.server";
import { hiddenCreators } from "./account.server";
import { audioPathOf, type SoundInfo } from "./reels";
import { people, signed } from "./social.server";
type Db = typeof supabaseAdmin;

/** Sounds by the reel they come from. Only live reels of active creators; anything else is left out. */
export async function soundInfo(sb: Db, reelIds: string[], me: string | null): Promise<Map<string, SoundInfo>> {
  const map = new Map<string, SoundInfo>();
  const ids = [...new Set(reelIds)].slice(0, 200);
  if (!ids.length) return map;
  const [{ data: found }, hidden, { data: used }, { data: kept }] = await Promise.all([
    sb.from("reels").select("id, user_id, video_path, caption, duration, trim_start, trim_end").in("id", ids).eq("status", "live"),
    hiddenCreators(sb),
    sb.from("reels").select("sound_reel_id").in("sound_reel_id", ids),
    me ? sb.from("saves").select("item_id").eq("user_id", me).eq("kind", "sound").in("item_id", ids) : Promise.resolve({ data: [] as Array<{ item_id: string }> }),
  ]);
  const rows = (found ?? []).filter((r) => !hidden.has(r.user_id));
  const [who, urls] = await Promise.all([
    people(sb, rows.map((r) => r.user_id)),
    signed(sb, "reels", rows.flatMap((r) => [r.video_path, audioPathOf(r.video_path)])),
  ]);
  const uses = new Map<string, number>();
  for (const u of used ?? []) if (u.sound_reel_id) uses.set(u.sound_reel_id, (uses.get(u.sound_reel_id) ?? 0) + 1);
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
