import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { MAX_REEL_SECONDS, MAX_REEL_BYTES, REEL_TYPES, publicName, feedWeight } from "@/lib/reels";
import { liveBadge, type MemberBadge } from "@/lib/membership";
import { VIDEO_URL_TTL } from "@/lib/mediaTtl";
import { shownInReels } from "@/lib/accountStatus";

async function db() {
  return (await import("@/integrations/supabase/client.server")).supabaseAdmin;
}
type Db = Awaited<ReturnType<typeof db>>;

async function namesFor(sb: Db, ids: string[]) {
  return new Map([...(await peopleFor(sb, ids))].map(([k, v]) => [k, v.name]));
}

type Person = { name: string; username: string | null; avatarUrl: string | null; priority: number; member: MemberBadge | null };
async function peopleFor(sb: Db, ids: string[]) {
  const map = new Map<string, Person>();
  if (!ids.length) return map;
  const { data } = await sb.from("profiles").select("id, full_name, first_name, last_name, username, avatar_path, feed_priority, member_badge, member_until").in("id", [...new Set(ids)]);
  const urls = await (await import("./profile.server")).avatarUrls(sb, (data ?? []).map((p) => p.avatar_path));
  data?.forEach((p) => map.set(p.id, {
    name: p.full_name?.trim() || publicName(p),
    username: p.username && !p.username.includes("@") ? p.username : null,
    avatarUrl: p.avatar_path ? urls.get(p.avatar_path) ?? null : null,
    priority: p.feed_priority,
    member: liveBadge(p.member_badge, p.member_until),
  }));
  return map;
}

export interface ReelCard {
  id: string;
  videoUrl: string;
  caption: string;
  creator: string;
  creatorCode: string | null;
  creatorId: string;
  username: string | null;
  avatarUrl: string | null;
  member: MemberBadge | null;
  following: boolean;
  saved: boolean;
  likes: number;
  dislikes: number;
  comments: number;
  views: number;
  createdAt: string;
  trimStart: number; trimEnd: number | null;
  sound: { reelId: string; url: string; by: string; uses: number };
  products: Array<{ id: string; handle: string; title: string; price: number; image: string | null }>;
}

const REEL_SELECT =
  "id, user_id, video_path, caption, views, created_at, trim_start, trim_end, sound_reel_id, reel_products(position, products(id, handle, title, price, status, product_images(url, position)))";

type ReelRow = {
  id: string; user_id: string; video_path: string; caption: string; views: number; created_at: string;
  trim_start: number; trim_end: number | null; sound_reel_id: string | null;
  reel_products: Array<{ position: number; products: { id: string; handle: string; title: string; price: number; status: string; product_images: Array<{ url: string; position: number }> } | null }>;
};

/** Drops rows whose creator is hidden, suspended or banned. */
async function onlyActiveCreators<T extends { user_id: string }>(sb: Db, rows: T[]): Promise<T[]> {
  if (!rows.length) return rows;
  const { data } = await sb.from("profiles").select("id, account_status").in("id", [...new Set(rows.map((r) => r.user_id))]);
  const ok = new Set((data ?? []).filter((p) => shownInReels(p.account_status)).map((p) => p.id));
  return rows.filter((r) => ok.has(r.user_id));
}

async function toCards(sb: Db, rows: ReelRow[], followed: Set<string> = new Set(), me: string | null = null): Promise<ReelCard[]> {
  if (!rows.length) return [];
  const ids = rows.map((r) => r.id);
  const users = rows.map((r) => r.user_id);
  const [names, votes, comments, affs, signed, saves] = await Promise.all([
    peopleFor(sb, users),
    sb.from("reel_votes").select("reel_id, value").in("reel_id", ids),
    sb.from("reel_comments").select("reel_id").in("reel_id", ids).eq("hidden", false),
    sb.from("affiliates").select("user_id, code").in("user_id", users).eq("status", "active"),
    sb.storage.from("reels").createSignedUrls(rows.map((r) => r.video_path), VIDEO_URL_TTL),
    me ? sb.from("saves").select("item_id").eq("user_id", me).eq("kind", "reel").in("item_id", ids) : Promise.resolve({ data: [] as Array<{ item_id: string }> }),
  ]);
  // "Use this sound": each reel's audio comes from itself or the reel it borrowed from.
  const srcIds = [...new Set(rows.map((r) => r.sound_reel_id ?? r.id))];
  const extra = srcIds.filter((id) => !ids.includes(id));
  const [{ data: liveSrcRows }, { data: useRows }] = await Promise.all([
    // Only borrow audio from reels that are still live; hidden reels must stop being served.
    extra.length ? sb.from("reels").select("id, user_id, video_path").in("id", extra).eq("status", "live") : Promise.resolve({ data: [] as Array<{ id: string; user_id: string; video_path: string }> }),
    sb.from("reels").select("sound_reel_id").in("sound_reel_id", srcIds),
  ]);
  // ...and never from creators who are hidden, suspended or banned.
  const srcRows = await onlyActiveCreators(sb, liveSrcRows ?? []);
  const srcSigned = (srcRows ?? []).length ? await sb.storage.from("reels").createSignedUrls((srcRows ?? []).map((r) => r.video_path), VIDEO_URL_TTL) : { data: [] };
  const srcNames = (srcRows ?? []).length ? await peopleFor(sb, (srcRows ?? []).map((r) => r.user_id)) : new Map();
  const uses = new Map<string, number>();
  for (const u of useRows ?? []) if (u.sound_reel_id) uses.set(u.sound_reel_id, (uses.get(u.sound_reel_id) ?? 0) + 1);
  const srcInfo = new Map<string, { url: string; by: string }>();
  for (const r of srcRows ?? []) srcInfo.set(r.id, { url: (srcSigned.data ?? []).find((x) => x.path === r.video_path)?.signedUrl ?? "", by: srcNames.get(r.user_id)?.username ?? "ZANKYO member" });
  const savedSet = new Set((saves.data ?? []).map((x) => x.item_id));
  const urlFor = new Map((signed.data ?? []).map((s) => [s.path, s.signedUrl]));
  const code = new Map((affs.data ?? []).map((a) => [a.user_id, a.code]));
  return rows.map((r) => ({
    id: r.id,
    videoUrl: urlFor.get(r.video_path) ?? "",
    caption: r.caption,
    creator: names.get(r.user_id)?.username ?? names.get(r.user_id)?.name ?? "ZANKYO member",
    creatorCode: code.get(r.user_id) ?? null,
    creatorId: r.user_id,
    username: names.get(r.user_id)?.username ?? null,
    avatarUrl: names.get(r.user_id)?.avatarUrl ?? null,
    member: names.get(r.user_id)?.member ?? null,
    following: followed.has(r.user_id),
    saved: savedSet.has(r.id),
    likes: (votes.data ?? []).filter((v) => v.reel_id === r.id && v.value === 1).length,
    dislikes: (votes.data ?? []).filter((v) => v.reel_id === r.id && v.value === -1).length,
    comments: (comments.data ?? []).filter((c) => c.reel_id === r.id).length,
    views: r.views,
    createdAt: r.created_at,
    trimStart: Number(r.trim_start ?? 0),
    trimEnd: r.trim_end == null ? null : Number(r.trim_end),
    sound: (() => {
      const sid = r.sound_reel_id ?? r.id;
      const own = rows.find((x) => x.id === sid);
      const info = own ? { url: urlFor.get(own.video_path) ?? "", by: names.get(own.user_id)?.username ?? "ZANKYO member" } : srcInfo.get(sid) ?? { url: "", by: "ZANKYO member" };
      return { reelId: sid, url: info.url, by: info.by, uses: uses.get(sid) ?? 0 };
    })(),
    products: [...r.reel_products]
      .sort((a, b) => a.position - b.position)
      .flatMap((rp) => (rp.products && rp.products.status === "active" ? [rp.products] : []))
      .map((p) => ({
        id: p.id, handle: p.handle, title: p.title, price: Number(p.price),
        image: [...p.product_images].sort((a, b) => a.position - b.position)[0]?.url ?? null,
      })),
  }));
}

// ---------- Public feed (weighted shuffle) ----------
export const listReels = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ seen: z.array(z.string().uuid()).max(400).default([]), startId: z.string().uuid().optional().nullable() }).parse(d ?? {}))
  .handler(async ({ data }) => {
    const sb = await db();
    const me = await (await import("./profile.server")).viewerId(sb);
    const [{ data: pool }, follows] = await Promise.all([
      sb.from("reels").select("id, user_id, priority, created_at").eq("status", "live").order("created_at", { ascending: false }).limit(500),
      me ? sb.from("follows").select("following_id").eq("follower_id", me) : Promise.resolve({ data: [] as Array<{ following_id: string }> }),
    ]);
    const followed = new Set((follows.data ?? []).map((f) => f.following_id));
    const seen = new Set(data.seen);
    const blocked = await (await import("./account.server")).hiddenCreators(sb);
    const rows = (pool ?? []).filter((r) => !seen.has(r.id) && r.id !== data.startId && !blocked.has(r.user_id));
    const { boostByBadge, badgeBoost } = await import("./membership.server");
    const [{ data: creators }, boosts] = await Promise.all([
      sb.from("profiles").select("id, feed_priority, member_badge, member_until").in("id", [...new Set(rows.map((r) => r.user_id))].concat("00000000-0000-0000-0000-000000000000")),
      boostByBadge(),
    ]);
    const cp = new Map((creators ?? []).map((c) => [c.id, c.feed_priority]));
    const mb = new Map((creators ?? []).map((c) => [c.id, badgeBoost(boosts, c.member_badge, c.member_until)]));
    const now = Date.now();
    const ranked = rows
      .map((r) => ({ id: r.id, w: feedWeight({ followed: followed.has(r.user_id), reelPriority: r.priority, creatorPriority: cp.get(r.user_id) ?? 1, ageHours: (now - Date.parse(r.created_at)) / 36e5, memberBoost: mb.get(r.user_id) ?? 1 }) }))
      .filter((r) => r.w > 0)
      .map((r) => ({ id: r.id, k: Math.pow(Math.random(), 1 / r.w) }))
      .sort((a, b) => b.k - a.k);
    const pick = ranked.slice(0, 8).map((r) => r.id);
    if (data.startId && !data.seen.length) pick.unshift(data.startId);
    if (!pick.length) return { reels: [] as ReelCard[], more: false };
    const { data: full } = await sb.from("reels").select(REEL_SELECT).in("id", pick).eq("status", "live");
    const byId = new Map(((full ?? []) as unknown as ReelRow[]).map((r) => [r.id, r]));
    const ordered = pick.flatMap((id) => (byId.has(id) && !blocked.has(byId.get(id)!.user_id) ? [byId.get(id)!] : []));
    return { reels: await toCards(sb, ordered, followed, me), more: ranked.length > 8 };
  });

export const viewReel = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ id: z.string().uuid(), device: z.string().regex(/^[a-z0-9-]{8,64}$/i).optional() }).parse(d))
  .handler(async ({ data }) => {
    const sb = await db();
    const me = await (await import("./profile.server")).viewerId(sb);
    const viewer = me ? `u:${me}` : data.device ? `d:${data.device}` : null;
    if (!viewer) return { ok: true };
    const { data: added } = await sb.from("reel_views").upsert({ reel_id: data.id, viewer }, { onConflict: "reel_id,viewer", ignoreDuplicates: true }).select("reel_id");
    if (added?.length) await sb.rpc("increment_reel_views", { _reel_id: data.id });
    return { ok: true };
  });

export const getMyVotes = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ ids: z.array(z.string().uuid()).max(100) }).parse(d))
  .handler(async ({ data, context }) => {
    if (!data.ids.length) return {} as Record<string, number>;
    const sb = await db();
    const { data: rows } = await sb.from("reel_votes").select("reel_id, value").eq("user_id", context.userId).in("reel_id", data.ids);
    return Object.fromEntries((rows ?? []).map((r) => [r.reel_id, r.value])) as Record<string, number>;
  });

/** value 1 = like, -1 = dislike, 0 = remove my vote. One vote per person per reel. */
export const voteReel = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid(), value: z.union([z.literal(1), z.literal(-1), z.literal(0)]) }).parse(d))
  .handler(async ({ data, context }) => {
    const sb = await db();
    await (await import("./account.server")).assertCanUseReels(sb, context.userId);
    if (data.value === 0) {
      await sb.from("reel_votes").delete().eq("reel_id", data.id).eq("user_id", context.userId);
    } else {
      const { error } = await sb.from("reel_votes").upsert({ reel_id: data.id, user_id: context.userId, value: data.value }, { onConflict: "reel_id,user_id" });
      if (error) throw new Error("Couldn't save your vote");
    }
    return { ok: true };
  });

// ---------- Comments ----------
export const listReelComments = createServerFn({ method: "GET" })
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data }) => {
    const sb = await db();
    const { data: rows } = await sb.from("reel_comments").select("id, user_id, body, created_at, parent_id")
      .eq("reel_id", data.id).eq("hidden", false).order("created_at", { ascending: false }).limit(200);
    const blocked = await (await import("./account.server")).hiddenCreators(sb);
    const ids = [...new Set((rows ?? []).map((r) => r.user_id))];
    const [names, { data: badges }] = await Promise.all([
      namesFor(sb, ids),
      ids.length ? sb.from("profiles").select("id, member_badge, member_until").in("id", ids) : Promise.resolve({ data: [] as Array<{ id: string; member_badge: string | null; member_until: string | null }> }),
    ]);
    const member = new Map((badges ?? []).map((p) => [p.id, liveBadge(p.member_badge, p.member_until)]));
    // user_id is only returned so the author can see a delete button; never an email.
    return (rows ?? []).filter((r) => !blocked.has(r.user_id)).map((r) => ({ id: r.id, userId: r.user_id, name: names.get(r.user_id) ?? "ZANKYO member", member: member.get(r.user_id) ?? null, body: r.body, createdAt: r.created_at, parentId: r.parent_id as string | null }));
  });

export const addReelComment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid(), body: z.string().trim().min(1).max(500), parentId: z.string().uuid().nullish() }).parse(d))
  .handler(async ({ data, context }) => {
    const sb = await db();
    let parent_id: string | null = null;
    if (data.parentId) {
      const { data: p } = await sb.from("reel_comments").select("id, parent_id").eq("id", data.parentId).eq("reel_id", data.id).maybeSingle();
      if (!p) throw new Error("That comment was removed");
      parent_id = (p.parent_id as string | null) ?? p.id;
    }
    await (await import("./account.server")).assertCanUseReels(sb, context.userId);
    const { data: reel } = await sb.from("reels").select("id").eq("id", data.id).eq("status", "live").maybeSingle();
    if (!reel) throw new Error("This reel isn't available");
    const { error } = await sb.from("reel_comments").insert({ reel_id: data.id, user_id: context.userId, body: data.body, parent_id });
    if (error) throw new Error("Couldn't post your comment");
    return { ok: true };
  });

export const deleteReelComment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const sb = await db();
    await sb.from("reel_comments").delete().eq("id", data.id).eq("user_id", context.userId);
    return { ok: true };
  });

// ---------- Creator studio ----------
async function ensureAffiliate(sb: Db, userId: string, email: string) {
  const { data: existing } = await sb.from("affiliates").select("id").eq("user_id", userId).maybeSingle();
  if (existing) return;
  const { getSettings } = await import("./store.server");
  if (!(await getSettings()).affiliates_enabled) return;
  const { data: profile } = await sb.from("profiles").select("first_name, last_name").eq("id", userId).maybeSingle();
  const name = [profile?.first_name, profile?.last_name].filter(Boolean).join(" ") || email.split("@")[0] || "";
  const base = (profile?.first_name || email.split("@")[0] || "ZK").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 12) || "ZK";
  for (let i = 0; i < 6; i++) {
    const { error } = await sb.from("affiliates").insert({ user_id: userId, email, name, code: `${base}${Math.floor(100 + Math.random() * 900)}` });
    if (!error) return;
  }
}

const meta = z.object({
  type: z.enum(REEL_TYPES),
  size: z.number().int().min(1).max(MAX_REEL_BYTES),
  duration: z.number().positive().max(MAX_REEL_SECONDS + 0.5),
});

export const createReelUpload = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => meta.parse(d))
  .handler(async ({ data, context }) => {
    await (await import("./features.server")).assertFeature("reels", "Reels are paused right now.");
    const sb = await db();
    await (await import("./account.server")).assertCanUseReels(sb, context.userId);
    const ext = data.type === "video/webm" ? "webm" : data.type === "video/quicktime" ? "mov" : "mp4";
    const path = `${context.userId}/${crypto.randomUUID()}.${ext}`;
    const { data: up, error } = await sb.storage.from("reels").createSignedUploadUrl(path);
    if (error || !up) throw new Error("Couldn't start the upload");
    return { path, token: up.token };
  });

export const publishReel = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z.object({
      path: z.string().max(200),
      caption: z.string().trim().max(300).default(""),
      duration: z.number().positive().max(MAX_REEL_SECONDS + 0.5),
      productIds: z.array(z.string().uuid()).max(5).default([]),
      trimStart: z.number().min(0).max(600).default(0),
      trimEnd: z.number().positive().max(600).nullish(),
      soundReelId: z.string().uuid().nullish(),
    }).parse(d),
  )
  .handler(async ({ data, context }) => {
    await (await import("./features.server")).assertFeature("reels", "Reels are paused right now.");
    const sb = await db();
    await (await import("./account.server")).assertCanUseReels(sb, context.userId);
    if (!data.path.startsWith(`${context.userId}/`) || data.path.includes("..")) throw new Error("Upload not found");
    const [folder, file] = data.path.split("/");
    const { data: files } = await sb.storage.from("reels").list(folder, { search: file ?? "" });
    const obj = files?.find((f) => f.name === file);
    const size = Number((obj?.metadata as { size?: number } | undefined)?.size ?? 0);
    if (!obj) throw new Error("Upload not found — please try again");
    if (size > MAX_REEL_BYTES) {
      await sb.storage.from("reels").remove([data.path]);
      throw new Error("Video is too large (max 50MB)");
    }
    let soundReelId: string | null = null;
    if (data.soundReelId) {
      const { data: src } = await sb.from("reels").select("id, sound_reel_id").eq("id", data.soundReelId).eq("status", "live").maybeSingle();
      soundReelId = src ? (src.sound_reel_id ?? src.id) : null;
    }
    const trimEnd = data.trimEnd != null && data.trimEnd > data.trimStart ? data.trimEnd : null;
    const { data: reel, error } = await sb.from("reels")
      .insert({ user_id: context.userId, video_path: data.path, caption: data.caption, duration: data.duration, trim_start: data.trimStart, trim_end: trimEnd, sound_reel_id: soundReelId })
      .select("id").single();
    if (error) throw new Error(error.message.includes("duration") ? `Reels must be ${MAX_REEL_SECONDS} seconds or shorter` : "Couldn't publish your reel");
    if (data.productIds.length) {
      await sb.from("reel_products").insert(data.productIds.map((product_id, position) => ({ reel_id: reel.id, product_id, position })));
    }
    await ensureAffiliate(sb, context.userId, String((context.claims as { email?: string }).email ?? ""));
    return { id: reel.id };
  });

export const listMyReels = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const sb = await db();
    const { data: rows } = await sb.from("reels").select(REEL_SELECT + ", status").eq("user_id", context.userId).order("created_at", { ascending: false }).limit(100);
    const list = (rows ?? []) as unknown as ReelRow[];
    const cards = await toCards(sb, list);
    const { data: aff } = await sb.from("affiliates").select("id").eq("user_id", context.userId).maybeSingle();
    const earned = new Map<string, number>();
    if (aff && list.length) {
      const { data: com } = await sb.from("affiliate_commissions").select("reel_id, amount, status").eq("affiliate_id", aff.id).in("reel_id", list.map((r) => r.id));
      com?.forEach((c) => c.reel_id && c.status !== "rejected" && earned.set(c.reel_id, (earned.get(c.reel_id) ?? 0) + Number(c.amount)));
    }
    const status = new Map(((rows ?? []) as unknown as Array<{ id: string; status: string }>).map((r) => [r.id, r.status]));
    return cards.map((c) => ({ ...c, earned: earned.get(c.id) ?? 0, hidden: status.get(c.id) === "hidden" }));
  });

export const updateMyReel = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid(), caption: z.string().trim().max(300), productIds: z.array(z.string().uuid()).max(5) }).parse(d))
  .handler(async ({ data, context }) => {
    const sb = await db();
    const { data: reel } = await sb.from("reels").select("id").eq("id", data.id).eq("user_id", context.userId).maybeSingle();
    if (!reel) throw new Error("Reel not found");
    await sb.from("reels").update({ caption: data.caption }).eq("id", data.id);
    await sb.from("reel_products").delete().eq("reel_id", data.id);
    if (data.productIds.length) await sb.from("reel_products").insert(data.productIds.map((product_id, position) => ({ reel_id: data.id, product_id, position })));
    return { ok: true };
  });

export const deleteMyReel = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const sb = await db();
    const { data: reel } = await sb.from("reels").select("id, video_path").eq("id", data.id).eq("user_id", context.userId).maybeSingle();
    if (!reel) throw new Error("Reel not found");
    await sb.from("reels").delete().eq("id", reel.id);
    await sb.storage.from("reels").remove([reel.video_path]);
    return { ok: true };
  });

// ---------- Admin moderation ----------
export const adminListReels = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { requireStaff } = await import("./admin/guard.server");
    await requireStaff(context);
    const sb = await db();
    const { data: rows } = await sb.from("reels").select(REEL_SELECT + ", status, priority").order("created_at", { ascending: false }).limit(200);
    const list = (rows ?? []) as unknown as Array<ReelRow & { status: string }>;
    const cards = await toCards(sb, list);
    const { data: comments } = await sb.from("reel_comments").select("id, reel_id, user_id, body, hidden, created_at")
      .in("reel_id", list.map((r) => r.id).concat("00000000-0000-0000-0000-000000000000")).order("created_at", { ascending: false }).limit(500);
    const names = await namesFor(sb, (comments ?? []).map((c) => c.user_id));
    const { data: cps } = await sb.from("profiles").select("id, feed_priority").in("id", cards.map((c) => c.creatorId).concat("00000000-0000-0000-0000-000000000000"));
    const creatorPrio = new Map((cps ?? []).map((p) => [p.id, p.feed_priority]));
    return cards.map((c, i) => ({
      ...c,
      status: list[i]!.status,
      priority: (list[i] as unknown as { priority: number }).priority,
      creatorPriority: creatorPrio.get(c.creatorId) ?? 1,
      commentList: (comments ?? []).filter((x) => x.reel_id === c.id).map((x) => ({ id: x.id, name: names.get(x.user_id) ?? "Member", body: x.body, hidden: x.hidden, createdAt: x.created_at })),
    }));
  });

export const adminModerateReel = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z.object({
      action: z.enum(["hide", "show", "delete", "hideComment", "showComment", "deleteComment"]),
      id: z.string().uuid(),
    }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const { requireStaff } = await import("./admin/guard.server");
    await requireStaff(context, "community");
    const sb = await db();
    if (data.action === "hide" || data.action === "show") await sb.from("reels").update({ status: data.action === "hide" ? "hidden" : "live" }).eq("id", data.id);
    if (data.action === "delete") {
      const { data: r } = await sb.from("reels").select("video_path").eq("id", data.id).maybeSingle();
      await sb.from("reels").delete().eq("id", data.id);
      if (r) await sb.storage.from("reels").remove([r.video_path]);
    }
    if (data.action === "hideComment" || data.action === "showComment") await sb.from("reel_comments").update({ hidden: data.action === "hideComment" }).eq("id", data.id);
    if (data.action === "deleteComment") await sb.from("reel_comments").delete().eq("id", data.id);
    return { ok: true };
  });

export const adminSetPriority = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ kind: z.enum(["reel", "creator"]), id: z.string().uuid(), value: z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(4)]) }).parse(d))
  .handler(async ({ data, context }) => {
    const { requireStaff } = await import("./admin/guard.server");
    await requireStaff(context, "community");
    const sb = await db();
    if (data.kind === "reel") await sb.from("reels").update({ priority: data.value }).eq("id", data.id);
    else await sb.from("profiles").update({ feed_priority: data.value }).eq("id", data.id);
    return { ok: true };
  });

// ---------- Admin dashboard ----------
const SOLD_STATUSES = ["paid", "confirmed", "shipped", "delivered"];

export const adminReelsDashboard = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { requireStaff } = await import("./admin/guard.server");
    await requireStaff(context);
    const sb = await db();
    const since = new Date(Date.now() - 30 * 86_400_000).toISOString();
    const { data: rows } = await sb.from("reels").select(REEL_SELECT + ", status, priority").order("created_at", { ascending: false }).limit(500);
    const list = (rows ?? []) as unknown as Array<ReelRow & { status: string; priority: number }>;
    const NONE = "00000000-0000-0000-0000-000000000000";
    const ids = list.map((r) => r.id).concat(NONE);
    const [cards, orders, comms, cmts, views] = await Promise.all([
      toCards(sb, list),
      sb.from("orders").select("reel_id, total, status").not("reel_id", "is", null).in("status", SOLD_STATUSES),
      sb.from("affiliate_commissions").select("reel_id, amount, status").not("reel_id", "is", null),
      sb.from("reel_comments").select("id, reel_id, user_id, body, hidden, created_at").order("created_at", { ascending: false }).limit(400),
      sb.from("reel_views").select("created_at").gte("created_at", since).limit(20000),
    ]);
    const sales = new Map<string, { orders: number; revenue: number }>();
    (orders.data ?? []).forEach((o) => { const s = sales.get(o.reel_id!) ?? { orders: 0, revenue: 0 }; s.orders++; s.revenue += Number(o.total); sales.set(o.reel_id!, s); });
    const earn = new Map<string, number>();
    const commission = { pending: 0, approved: 0, paid: 0 };
    (comms.data ?? []).forEach((c) => {
      if (c.status === "rejected") return;
      earn.set(c.reel_id!, (earn.get(c.reel_id!) ?? 0) + Number(c.amount));
      if (c.status in commission) commission[c.status as keyof typeof commission] += Number(c.amount);
    });
    const reels = cards.map((c, i) => ({
      ...c,
      status: list[i]!.status,
      priority: list[i]!.priority,
      orders: sales.get(c.id)?.orders ?? 0,
      revenue: sales.get(c.id)?.revenue ?? 0,
      earnings: earn.get(c.id) ?? 0,
    }));

    const creatorIds = [...new Set(reels.map((r) => r.creatorId))];
    const [{ data: profs }, { data: fol }] = await Promise.all([
      sb.from("profiles").select("id, full_name, username, avatar_path, feed_priority, account_status").in("id", creatorIds.concat(NONE)),
      sb.from("follows").select("following_id").in("following_id", creatorIds.concat(NONE)),
    ]);
    const avatars = await (await import("./profile.server")).avatarUrls(sb, (profs ?? []).map((p) => p.avatar_path));
    const creators = (profs ?? []).map((p) => {
      const mine = reels.filter((r) => r.creatorId === p.id);
      return {
        id: p.id, name: p.full_name ?? p.username ?? "Member", username: p.username,
        avatarUrl: p.avatar_path ? avatars.get(p.avatar_path) ?? null : null,
        priority: p.feed_priority, status: p.account_status,
        reels: mine.length,
        followers: (fol ?? []).filter((f) => f.following_id === p.id).length,
        views: mine.reduce((a, r) => a + r.views, 0),
        orders: mine.reduce((a, r) => a + r.orders, 0),
        earnings: mine.reduce((a, r) => a + r.earnings, 0),
      };
    });

    const names = await namesFor(sb, (cmts.data ?? []).map((c) => c.user_id));
    const caption = new Map(reels.map((r) => [r.id, r.caption || "(no caption)"]));
    const comments = (cmts.data ?? []).filter((c) => ids.includes(c.reel_id)).map((c) => ({
      id: c.id, reelId: c.reel_id, reelCaption: caption.get(c.reel_id) ?? "", name: names.get(c.user_id) ?? "Member", body: c.body, hidden: c.hidden, createdAt: c.created_at,
    }));

    const days: Array<{ day: string; reels: number; views: number }> = [];
    for (let i = 29; i >= 0; i--) days.push({ day: new Date(Date.now() - i * 86_400_000).toISOString().slice(0, 10), reels: 0, views: 0 });
    const idx = new Map(days.map((d, i) => [d.day, i]));
    reels.forEach((r) => { const i = idx.get(r.createdAt.slice(0, 10)); if (i !== undefined) days[i]!.reels++; });
    (views.data ?? []).forEach((v) => { const i = idx.get(v.created_at.slice(0, 10)); if (i !== undefined) days[i]!.views++; });

    const weekAgo = Date.now() - 7 * 86_400_000;
    return {
      overview: {
        total: reels.length,
        live: reels.filter((r) => r.status === "live").length,
        hidden: reels.filter((r) => r.status !== "live").length,
        views: reels.reduce((a, r) => a + r.views, 0),
        likes: reels.reduce((a, r) => a + r.likes, 0),
        comments: reels.reduce((a, r) => a + r.comments, 0),
        newThisWeek: reels.filter((r) => Date.parse(r.createdAt) >= weekAgo).length,
        creators: creators.filter((c) => c.reels > 0).length,
        orders: reels.reduce((a, r) => a + r.orders, 0),
        revenue: reels.reduce((a, r) => a + r.revenue, 0),
        commission,
      },
      days, reels, creators, comments,
    };
  });

export const adminBulkReels = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({
    ids: z.array(z.string().uuid()).min(1).max(200),
    action: z.enum(["hide", "show", "priority", "hideComments", "showComments", "deleteComments"]),
    value: z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(4)]).optional(),
  }).parse(d))
  .handler(async ({ data, context }) => {
    const { requireStaff } = await import("./admin/guard.server");
    await requireStaff(context, "community");
    const sb = await db();
    if (data.action === "hide" || data.action === "show") await sb.from("reels").update({ status: data.action === "hide" ? "hidden" : "live" }).in("id", data.ids);
    if (data.action === "priority") await sb.from("reels").update({ priority: data.value ?? 1 }).in("id", data.ids);
    if (data.action === "hideComments" || data.action === "showComments") await sb.from("reel_comments").update({ hidden: data.action === "hideComments" }).in("id", data.ids);
    if (data.action === "deleteComments") await sb.from("reel_comments").delete().in("id", data.ids);
    return { ok: true, count: data.ids.length };
  });

// ---------- "Use this sound" lookup (public) ----------
export const getReelSound = createServerFn({ method: "GET" })
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data }) => {
    const sb = await db();
    const { data: r } = await sb.from("reels").select("id, user_id, video_path, sound_reel_id").eq("id", data.id).eq("status", "live").maybeSingle();
    if (!r || !(await onlyActiveCreators(sb, [r])).length) return null;
    let src = r;
    if (r.sound_reel_id) {
      // The original sound must still be live and its creator not restricted, otherwise it's unavailable.
      const { data: p } = await sb.from("reels").select("id, user_id, video_path, sound_reel_id").eq("id", r.sound_reel_id).eq("status", "live").maybeSingle();
      if (!p || !(await onlyActiveCreators(sb, [p])).length) return null;
      src = p;
    }
    const [{ data: signed }, names] = await Promise.all([
      sb.storage.from("reels").createSignedUrl(src.video_path, VIDEO_URL_TTL),
      peopleFor(sb, [src.user_id]),
    ]);
    return { reelId: src.id, url: signed?.signedUrl ?? "", by: names.get(src.user_id)?.username ?? "ZANKYO member" };
  });
