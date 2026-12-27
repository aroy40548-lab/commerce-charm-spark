import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { MAX_POST_PRODUCTS } from "@/lib/social";
import { STORY_CAPTION, STORY_MAX_BYTES, STORY_MAX_SECONDS, STORY_PHOTO_SECONDS, orderStories, railPeople, type StoryGroup } from "@/lib/stories";

async function db() {
  return (await import("@/integrations/supabase/client.server")).supabaseAdmin;
}
type Db = Awaited<ReturnType<typeof db>>;
const helpers = () => import("./social.server");
const id = z.object({ id: z.string().uuid() });
const bucketOf = (kind: string) => (kind === "video" ? "reels" : "posts") as "reels" | "posts";

const SELECT = "id, user_id, kind, path, caption, duration, created_at, story_products(position, products(id, handle, title, price, status, product_images(url, position)))";
type Row = {
  id: string; user_id: string; kind: string; path: string; caption: string; duration: number; created_at: string;
  story_products: Array<{ position: number; products: { id: string; handle: string; title: string; price: number; status: string; product_images: Array<{ url: string; position: number }> } | null }>;
};

/** A story this person may react to: live, not expired, and neither side blocked the other. */
async function openStory(sb: Db, storyId: string, me: string) {
  const { data: s } = await sb.from("stories").select("id, user_id, status, expires_at").eq("id", storyId).maybeSingle();
  if (!s || s.status !== "live" || Date.parse(s.expires_at) <= Date.now()) throw new Error("This story has ended.");
  if (s.user_id !== me && (await (await helpers()).isBlockedEitherWay(sb, me, s.user_id))) throw new Error("This story isn't available.");
  return s;
}

/** Public: every story of the last 24 hours, grouped by person. Signed-in people also get seen and liked marks. */
export const listStories = createServerFn({ method: "POST" }).handler(async (): Promise<StoryGroup[]> => {
  const { featureOn } = await import("./features.server");
  if (!(await featureOn("social"))) return [];
  const sb = await db();
  const me = await (await import("./profile.server")).viewerId(sb);
  const { data, error } = await sb.from("stories").select(SELECT).eq("status", "live").gt("expires_at", new Date().toISOString()).order("created_at").limit(400);
  // Before the stories table exists the feed simply shows none.
  if (error || !data?.length) return [];
  const hidden = await (await import("./account.server")).hiddenCreators(sb);
  const blocks = me ? (await sb.from("blocks").select("blocker_id, blocked_id").or(`blocker_id.eq.${me},blocked_id.eq.${me}`)).data ?? [] : [];
  blocks.forEach((b) => hidden.add(b.blocker_id === me ? b.blocked_id : b.blocker_id));
  const rows = (data as unknown as Row[]).filter((r) => !hidden.has(r.user_id));
  if (!rows.length) return [];
  const h = await helpers(), users = [...new Set(rows.map((r) => r.user_id))], ids = rows.map((r) => r.id);
  const none = Promise.resolve({ data: [] as Array<{ story_id: string }> });
  const [sounds, ppl, photos, videos, affs, follows, fans, seen, liked, views, likes] = await Promise.all([
    (await import("./sounds.server")).soundsOn(sb, "story", ids, me),
    h.people(sb, users),
    h.signed(sb, "posts", rows.filter((r) => r.kind === "photo").map((r) => r.path)),
    h.signed(sb, "reels", rows.filter((r) => r.kind === "video").map((r) => r.path)),
    sb.from("affiliates").select("user_id, code").in("user_id", users).eq("status", "active"),
    me ? sb.from("follows").select("following_id").eq("follower_id", me).in("following_id", users) : Promise.resolve({ data: [] as Array<{ following_id: string }> }),
    me ? sb.from("follows").select("follower_id").eq("following_id", me).in("follower_id", users) : Promise.resolve({ data: [] as Array<{ follower_id: string }> }),
    me ? sb.from("story_views").select("story_id").eq("user_id", me).in("story_id", ids) : none,
    me ? sb.from("story_likes").select("story_id").eq("user_id", me).in("story_id", ids) : none,
    sb.from("story_views").select("story_id").in("story_id", ids).limit(5000),
    sb.from("story_likes").select("story_id").in("story_id", ids).limit(5000),
  ]);
  const code = new Map((affs.data ?? []).map((a) => [a.user_id, a.code])), fol = new Set((follows.data ?? []).map((f) => f.following_id));
  const seenSet = new Set((seen.data ?? []).map((x) => x.story_id)), likedSet = new Set((liked.data ?? []).map((x) => x.story_id));
  const count = (l: Array<{ story_id: string }> | null, s: string) => (l ?? []).filter((x) => x.story_id === s).length;
  const fanSet = new Set((fans.data ?? []).map((f) => f.follower_id)), owner = new Map(rows.map((r) => [r.id, r.user_id])), score = new Map<string, number>();
  for (const [l, w] of [[views.data, 1], [likes.data, 3]] as const) for (const x of l ?? []) { const u = owner.get(x.story_id); if (u) score.set(u, (score.get(u) ?? 0) + w); }
  const day = new Date(Date.now() + 19_800_000).toISOString().slice(0, 10);
  const rail = railPeople(users.map((u) => ({ userId: u, mine: u === me, close: fol.has(u) || fanSet.has(u), score: score.get(u) ?? 0 })), `${day}${me ?? ""}`);
  return orderStories(users.flatMap((u): StoryGroup[] => {
    const p = ppl.get(u);
    if (!p?.username) return [];
    const mine = u === me;
    const items = rows.filter((r) => r.user_id === u).flatMap((r) => {
      const url = (r.kind === "video" ? videos : photos).get(r.path);
      return url ? [{
        id: r.id, kind: r.kind === "video" ? ("video" as const) : ("photo" as const), url, caption: r.caption, duration: Number(r.duration), createdAt: r.created_at,
        seen: mine || seenSet.has(r.id), liked: likedSet.has(r.id), views: mine ? count(views.data, r.id) : null, likes: mine ? count(likes.data, r.id) : null,
        sound: sounds.get(r.id) ?? null,
        products: [...r.story_products].sort((a, b) => a.position - b.position).flatMap((x) => (x.products?.status === "active" ? [{ id: x.products.id, handle: x.products.handle, title: x.products.title, price: Number(x.products.price), image: [...x.products.product_images].sort((a, b) => a.position - b.position)[0]?.url ?? null }] : [])),
      }] : [];
    });
    return items.length ? [{ userId: u, username: p.username, avatarUrl: p.avatarUrl, verified: p.verified, member: p.member, code: code.get(u) ?? null, mine, following: fol.has(u), rail: rail.has(u), seen: items.every((i) => i.seen), items }] : [];
  }));
});

const TYPES = { "image/webp": "webp", "video/mp4": "mp4", "video/quicktime": "mov", "video/webm": "webm" } as const;
export const createStoryUpload = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ type: z.enum(["image/webp", "video/mp4", "video/quicktime", "video/webm"]), size: z.number().int().min(1).max(STORY_MAX_BYTES) }).parse(d))
  .handler(async ({ data, context }) => {
    await (await import("./features.server")).assertFeature("social", "ZANKYO Social is paused right now.");
    const sb = await db();
    await (await import("./account.server")).assertCanEngage(sb, context.userId);
    const path = `${context.userId}/story-${crypto.randomUUID()}.${TYPES[data.type]}`;
    const { data: up, error } = await sb.storage.from(bucketOf(data.type.startsWith("video") ? "video" : "photo")).createSignedUploadUrl(path);
    if (error || !up) throw new Error("Couldn't start the upload");
    return { path, token: up.token };
  });

export const publishStory = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({
    kind: z.enum(["photo", "video"]), path: z.string().max(200), caption: z.string().trim().max(STORY_CAPTION).default(""),
    duration: z.number().positive().max(STORY_MAX_SECONDS + 0.5).default(STORY_PHOTO_SECONDS), productIds: z.array(z.string().uuid()).max(MAX_POST_PRODUCTS).default([]),
    sound: z.object({ id: z.string().uuid(), start: z.number().min(0).max(60), seconds: z.number().min(1).max(60) }).nullish(),
  }).parse(d))
  .handler(async ({ data, context }) => {
    await (await import("./features.server")).assertFeature("social", "ZANKYO Social is paused right now.");
    const sb = await db(), me = context.userId;
    await (await import("./account.server")).assertCanEngage(sb, me);
    const file = data.path.slice(me.length + 1);
    const want = data.kind === "photo" ? /^story-[0-9a-f-]{36}\.webp$/ : /^story-[0-9a-f-]{36}\.(mp4|mov|webm)$/;
    if (!data.path.startsWith(`${me}/`) || !want.test(file)) throw new Error("Upload not found");
    const bucket = sb.storage.from(bucketOf(data.kind));
    const { data: files } = await bucket.list(me, { search: file });
    const size = Number((files?.find((f) => f.name === file)?.metadata as { size?: number } | undefined)?.size ?? 0);
    if (!size) throw new Error("The upload didn't finish. Please try again.");
    if (size > STORY_MAX_BYTES) { await bucket.remove([data.path]); throw new Error("Stories can be up to 50 MB"); }
    const { data: story, error } = await sb.from("stories").insert({ user_id: me, kind: data.kind, path: data.path, caption: data.caption, duration: data.kind === "photo" ? data.sound?.seconds ?? STORY_PHOTO_SECONDS : Math.min(data.duration, STORY_MAX_SECONDS) }).select("id").single();
    if (error || !story) throw new Error(/stories/.test(error?.message ?? "") ? "Stories are being set up. Please try again later." : "Couldn't share your story");
    const sounding = data.sound ? await (await import("./sounds.server")).putSound(sb, "story", story.id, data.sound) : true;
    if (data.productIds.length) await sb.from("story_products").insert(data.productIds.map((product_id, position) => ({ story_id: story.id, product_id, position })));
    await (await import("./affiliate.server")).ensureAffiliate(sb, me, String((context.claims as { email?: string }).email ?? ""));
    // Tidy up: this person's ended stories and their files go now.
    const { data: old } = await sb.from("stories").select("id, kind, path").eq("user_id", me).lt("expires_at", new Date(Date.now() - 3600_000).toISOString()).limit(50);
    if (old?.length) {
      await sb.from("stories").delete().in("id", old.map((o) => o.id));
      for (const k of ["photo", "video"]) { const paths = old.filter((o) => o.kind === k).map((o) => o.path); if (paths.length) await sb.storage.from(bucketOf(k)).remove(paths); }
    }
    return { id: story.id, sounding };
  });

async function remove(sb: Db, storyId: string) {
  const { data: s } = await sb.from("stories").select("kind, path").eq("id", storyId).maybeSingle();
  const { error } = await sb.from("stories").delete().eq("id", storyId);
  if (error) throw new Error("Couldn't delete");
  if (s) await sb.storage.from(bucketOf(s.kind)).remove([s.path]);
}
export const deleteMyStory = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth]).inputValidator((d) => id.parse(d))
  .handler(async ({ data, context }) => {
    const sb = await db();
    const { data: s } = await sb.from("stories").select("user_id").eq("id", data.id).maybeSingle();
    if (s?.user_id !== context.userId) throw new Error("Not allowed");
    await remove(sb, data.id);
    return { ok: true };
  });

export const viewStory = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth]).inputValidator((d) => id.parse(d))
  .handler(async ({ data, context }) => {
    const sb = await db();
    const s = await openStory(sb, data.id, context.userId);
    if (s.user_id !== context.userId) await sb.from("story_views").upsert({ story_id: data.id, user_id: context.userId }, { onConflict: "story_id,user_id", ignoreDuplicates: true });
    return { ok: true };
  });

export const likeStory = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth]).inputValidator((d) => id.extend({ like: z.boolean() }).parse(d))
  .handler(async ({ data, context }) => {
    const sb = await db();
    await (await import("./account.server")).assertCanEngage(sb, context.userId);
    await openStory(sb, data.id, context.userId);
    if (data.like) await sb.from("story_likes").upsert({ story_id: data.id, user_id: context.userId }, { onConflict: "story_id,user_id", ignoreDuplicates: true });
    else await sb.from("story_likes").delete().eq("story_id", data.id).eq("user_id", context.userId);
    return { ok: true };
  });

/** Who watched my story, with a mark for those who liked it. */
export const storyViewers = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth]).inputValidator((d) => id.parse(d))
  .handler(async ({ data, context }) => {
    const sb = await db();
    const { data: s } = await sb.from("stories").select("user_id").eq("id", data.id).maybeSingle();
    if (s?.user_id !== context.userId) throw new Error("Not allowed");
    const [{ data: v }, { data: l }] = await Promise.all([
      sb.from("story_views").select("user_id").eq("story_id", data.id).order("created_at", { ascending: false }).limit(300),
      sb.from("story_likes").select("user_id").eq("story_id", data.id),
    ]);
    const liked = new Set((l ?? []).map((x) => x.user_id));
    const ppl = await (await helpers()).people(sb, (v ?? []).map((x) => x.user_id));
    return (v ?? []).flatMap((x) => { const p = ppl.get(x.user_id); return p?.username ? [{ username: p.username, name: p.name, avatarUrl: p.avatarUrl, verified: p.verified, member: p.member, liked: liked.has(x.user_id) }] : []; });
  });

// ---------- Admin → Social → Stories ----------
async function staff(context: unknown, edit = false) {
  const g = await import("./admin/guard.server");
  return g.requireStaff(context as never, edit ? "community" : undefined);
}
export const adminListStories = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await staff(context);
    const sb = await db(), h = await helpers();
    const { data } = await sb.from("stories").select("id, user_id, kind, path, caption, status, created_at, expires_at").gt("expires_at", new Date().toISOString()).order("created_at", { ascending: false }).limit(200);
    const rows = data ?? [];
    const [ppl, photos, videos, views] = await Promise.all([
      h.people(sb, rows.map((r) => r.user_id), true), h.signed(sb, "posts", rows.filter((r) => r.kind === "photo").map((r) => r.path)), h.signed(sb, "reels", rows.filter((r) => r.kind === "video").map((r) => r.path)),
      rows.length ? sb.from("story_views").select("story_id").in("story_id", rows.map((r) => r.id)) : Promise.resolve({ data: [] as Array<{ story_id: string }> }),
    ]);
    return rows.map((r) => ({ id: r.id, kind: r.kind, url: (r.kind === "video" ? videos : photos).get(r.path) ?? "", caption: r.caption, status: r.status, createdAt: r.created_at, creator: ppl.get(r.user_id)?.username ?? "—", views: (views.data ?? []).filter((v) => v.story_id === r.id).length }));
  });
export const adminModerateStory = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth]).inputValidator((d) => id.extend({ action: z.enum(["hide", "show", "delete"]) }).parse(d))
  .handler(async ({ data, context }) => {
    await staff(context, true);
    const sb = await db();
    if (data.action === "delete") await remove(sb, data.id);
    else await sb.from("stories").update({ status: data.action === "hide" ? "hidden" : "live" }).eq("id", data.id);
    return { ok: true };
  });
