import type { supabaseAdmin } from "@/integrations/supabase/client.server";
import type { Reactions } from "./feedMix";
type Db = typeof supabaseAdmin;

/** Reactions per reel. Empty (everyone counts as normal) while the database update hasn't been run yet. */
export async function reactionsFor(sb: Db, reels: Array<{ id: string; views: number }>): Promise<Map<string, Reactions>> {
  const out = new Map<string, Reactions>();
  if (!reels.length) return out;
  const { data, error } = await sb.rpc("reel_engagement", { _ids: reels.map((r) => r.id) });
  if (error || !data) return out;
  const views = new Map(reels.map((r) => [r.id, r.views]));
  for (const e of data) out.set(e.reel_id, { views: views.get(e.reel_id) ?? 0, likes: e.likes, dislikes: e.dislikes, comments: e.comments, saves: e.saves });
  return out;
}
