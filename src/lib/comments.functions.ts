import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { MemberBadge } from "@/lib/membership";

async function db() {
  return (await import("@/integrations/supabase/client.server")).supabaseAdmin;
}
type Db = Awaited<ReturnType<typeof db>>;
const kind = z.enum(["post", "reel"]);
type Kind = z.infer<typeof kind>;

export interface CommentItem {
  id: string; userId: string; body: string; createdAt: string; parentId: string | null;
  name: string; username: string | null; avatarUrl: string | null; verified: boolean; member: MemberBadge | null; likes: number; liked: boolean;
}

/** Who owns the post or reel, when it can still be commented on. */
async function ownerOf(sb: Db, k: Kind, id: string) {
  const { data } = await (k === "post" ? sb.from("posts") : sb.from("reels")).select("user_id").eq("id", id).eq("status", "live").maybeSingle();
  return data?.user_id ?? null;
}

export const listComments = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ kind, id: z.string().uuid() }).parse(d))
  .handler(async ({ data }): Promise<CommentItem[]> => {
    const sb = await db();
    const cols = "id, user_id, body, created_at, parent_id";
    const q = data.kind === "post" ? sb.from("post_comments").select(cols).eq("post_id", data.id) : sb.from("reel_comments").select(cols).eq("reel_id", data.id);
    const { data: rows } = await q.eq("hidden", false).order("created_at", { ascending: false }).limit(300);
    const [blocked, me] = await Promise.all([
      import("./account.server").then((m) => m.hiddenCreators(sb)),
      import("./profile.server").then((m) => m.viewerId(sb)),
    ]);
    const list = (rows ?? []).filter((r) => !blocked.has(r.user_id));
    if (!list.length) return [];
    const [ppl, likes] = await Promise.all([
      import("./social.server").then((m) => m.people(sb, list.map((r) => r.user_id))),
      sb.from("comment_likes").select("comment_id, user_id").eq("kind", data.kind).in("comment_id", list.map((r) => r.id)),
    ]);
    const count = new Map<string, number>(), mine = new Set<string>();
    for (const l of likes.data ?? []) { count.set(l.comment_id, (count.get(l.comment_id) ?? 0) + 1); if (l.user_id === me) mine.add(l.comment_id); }
    return list.map((r) => {
      const p = ppl.get(r.user_id);
      return {
        id: r.id, userId: r.user_id, body: r.body, createdAt: r.created_at, parentId: r.parent_id as string | null,
        name: p?.name ?? "ZANKYO member", username: p?.username ?? null, avatarUrl: p?.avatarUrl ?? null, verified: !!p?.verified, member: p?.member ?? null,
        likes: count.get(r.id) ?? 0, liked: mine.has(r.id),
      };
    });
  });

export const addComment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ kind, id: z.string().uuid(), body: z.string().trim().min(1).max(500), parentId: z.string().uuid().nullish() }).parse(d))
  .handler(async ({ data, context }) => {
    const sb = await db();
    await (await import("./account.server")).assertCanEngage(sb, context.userId);
    if (!(await ownerOf(sb, data.kind, data.id))) throw new Error("This isn't available anymore");
    const since = new Date(Date.now() - 60_000).toISOString();
    const recent = await (data.kind === "post" ? sb.from("post_comments") : sb.from("reel_comments")).select("id", { count: "exact", head: true }).eq("user_id", context.userId).gt("created_at", since);
    if ((recent.count ?? 0) >= 12) throw new Error("You're commenting very fast. Wait a minute and try again.");
    let parent_id: string | null = null;
    if (data.parentId) {
      const { data: p } = data.kind === "post"
        ? await sb.from("post_comments").select("id, parent_id").eq("id", data.parentId).eq("post_id", data.id).maybeSingle()
        : await sb.from("reel_comments").select("id, parent_id").eq("id", data.parentId).eq("reel_id", data.id).maybeSingle();
      if (!p) throw new Error("That comment was removed");
      parent_id = (p.parent_id as string | null) ?? p.id;
    }
    const row = { user_id: context.userId, body: data.body, parent_id };
    const { error } = data.kind === "post" ? await sb.from("post_comments").insert({ post_id: data.id, ...row }) : await sb.from("reel_comments").insert({ reel_id: data.id, ...row });
    if (error) throw new Error("Couldn't post your comment");
    return { ok: true };
  });

/** Your own comment, or any comment under your own post or reel. */
export const deleteComment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ kind, id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const sb = await db();
    const { data: c } = data.kind === "post"
      ? await sb.from("post_comments").select("user_id, item:post_id").eq("id", data.id).maybeSingle()
      : await sb.from("reel_comments").select("user_id, item:reel_id").eq("id", data.id).maybeSingle();
    if (!c || (c.user_id !== context.userId && (await ownerOf(sb, data.kind, String(c.item))) !== context.userId)) throw new Error("Not allowed");
    await (data.kind === "post" ? sb.from("post_comments") : sb.from("reel_comments")).delete().eq("id", data.id);
    return { ok: true };
  });

export const likeComment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ kind, id: z.string().uuid(), like: z.boolean() }).parse(d))
  .handler(async ({ data, context }) => {
    const sb = await db();
    await (await import("./account.server")).assertCanEngage(sb, context.userId);
    const row = { kind: data.kind, comment_id: data.id, user_id: context.userId };
    const { error } = data.like
      ? await sb.from("comment_likes").upsert(row, { onConflict: "kind,comment_id,user_id", ignoreDuplicates: true })
      : await sb.from("comment_likes").delete().eq("kind", row.kind).eq("comment_id", row.comment_id).eq("user_id", row.user_id);
    if (error) throw new Error("Couldn't save your like");
    return { ok: true };
  });
