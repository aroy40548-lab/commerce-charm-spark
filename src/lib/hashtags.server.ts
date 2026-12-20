import type { supabaseAdmin } from "@/integrations/supabase/client.server";
import { tagsIn } from "./hashtags";
type Db = typeof supabaseAdmin;

/** Remembers the hashtags of a post or reel. A hashtag nobody used before is created here. Never blocks publishing. */
export async function saveTags(sb: Db, kind: "post" | "reel", itemId: string, userId: string, caption: string) {
  try {
    const tags = tagsIn(caption);
    const { data: old, error } = await sb.from("hashtag_items").select("tag").eq("kind", kind).eq("item_id", itemId);
    if (error) return; // the database update hasn't been run yet
    const had = new Set((old ?? []).map((x) => x.tag));
    const gone = [...had].filter((t) => !tags.includes(t)), fresh = tags.filter((t) => !had.has(t));
    if (gone.length) await sb.from("hashtag_items").delete().eq("kind", kind).eq("item_id", itemId).in("tag", gone);
    if (!fresh.length) return;
    await sb.from("hashtags").upsert(fresh.map((tag) => ({ tag, created_by: userId })), { onConflict: "tag", ignoreDuplicates: true });
    await sb.from("hashtag_items").upsert(fresh.map((tag) => ({ tag, kind, item_id: itemId, user_id: userId })), { onConflict: "tag,kind,item_id", ignoreDuplicates: true });
  } catch (e) { console.error("hashtags", e); }
}
