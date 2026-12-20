import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { cleanTag, tagOk } from "@/lib/hashtags";

async function db() {
  return (await import("@/integrations/supabase/client.server")).supabaseAdmin;
}
export type TagHit = { tag: string; uses: number };

/** Most used hashtags; with letters, the ones people already use that match: those starting like that first. */
export const suggestTags = createServerFn({ method: "GET" })
  .inputValidator((d) => z.object({ q: z.string().max(31).default("") }).parse(d ?? {}))
  .handler(async ({ data }): Promise<TagHit[]> => {
    const q = cleanTag(data.q);
    if (q && !/^[\p{L}\p{N}\p{M}_]{1,30}$/u.test(q)) return [];
    const sb = await db();
    let list = sb.from("hashtags").select("tag, uses").gt("uses", 0);
    if (q) list = list.ilike("tag", `%${q.replace(/_/g, "\\_")}%`);
    const { data: rows } = await list.order("uses", { ascending: false }).order("last_used_at", { ascending: false }).limit(40);
    const start = (t: string) => Number(!!q && !t.startsWith(q));
    return (rows ?? []).sort((a, b) => start(a.tag) - start(b.tag));
  });

export type TagTile = { kind: "post" | "reel"; id: string; thumb: string; videoUrl?: string; count?: number; views?: number };
/** Everything posted with one hashtag, newest first. */
export const tagPage = createServerFn({ method: "GET" })
  .inputValidator((d) => z.object({ tag: z.string().max(40).transform(cleanTag).refine(tagOk, "Not a hashtag") }).parse(d))
  .handler(async ({ data }) => {
    const sb = await db();
    const { data: items } = await sb.from("hashtag_items").select("kind, item_id, user_id").eq("tag", data.tag).order("created_at", { ascending: false }).limit(90);
    const blocked = await (await import("./account.server")).hiddenCreators(sb);
    const list = (items ?? []).filter((i) => !blocked.has(i.user_id));
    const ids = (k: string) => list.filter((i) => i.kind === k).map((i) => i.item_id);
    const [posts, reels] = [ids("post"), ids("reel")];
    const { signed } = await import("./social.server");
    const [p, r] = await Promise.all([
      posts.length ? sb.from("posts").select("id, post_media(thumb_path, position)").in("id", posts).eq("status", "live") : Promise.resolve({ data: [] }),
      reels.length ? sb.from("reels").select("id, video_path, views").in("id", reels).eq("status", "live") : Promise.resolve({ data: [] }),
    ]);
    const first = (x: { post_media: Array<{ thumb_path: string; position: number }> }) => [...x.post_media].sort((a, b) => a.position - b.position)[0]?.thumb_path ?? "";
    const [pu, ru] = await Promise.all([signed(sb, "posts", (p.data ?? []).map(first).filter(Boolean)), signed(sb, "reels", (r.data ?? []).map((x) => x.video_path))]);
    const tiles = new Map<string, TagTile>();
    for (const x of p.data ?? []) tiles.set(`post${x.id}`, { kind: "post", id: x.id, thumb: pu.get(first(x)) ?? "", count: x.post_media.length });
    for (const x of r.data ?? []) tiles.set(`reel${x.id}`, { kind: "reel", id: x.id, thumb: "", videoUrl: ru.get(x.video_path) ?? "", views: x.views });
    return { tag: data.tag, tiles: list.flatMap((i) => tiles.get(i.kind + i.item_id) ?? []) };
  });
