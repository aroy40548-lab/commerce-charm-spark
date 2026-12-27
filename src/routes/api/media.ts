import { createFileRoute } from "@tanstack/react-router";
import { canServePublicMedia, mediaHeaders, type PublicMediaBucket } from "@/lib/publicMedia";

const VIDEO_EXTENSIONS = ["mp4", "mov", "webm"] as const;
const SOUND_SUFFIX = ".sound.mp4";
const noStore = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };

function isBucket(value: string | null): value is PublicMediaBucket {
  return value === "posts" || value === "reels" || value === "review-photos";
}

function safePath(value: string | null): value is string {
  return !!value && value.length <= 512 && /^[A-Za-z0-9._/-]+$/.test(value) &&
    value.split("/").every((part) => part.length > 0 && part !== "." && part !== "..");
}

async function mediaIsPublic(sb: typeof import("@/integrations/supabase/client.server").supabaseAdmin, bucket: PublicMediaBucket, path: string) {
  if (bucket === "review-photos") {
    const { data } = await sb.from("product_reviews").select("id").contains("photo_paths", [path]).eq("hidden", false).limit(1);
    return canServePublicMedia({ associated: !!data?.length, live: !!data?.length });
  }

  if (bucket === "posts") {
    const { data: media } = await sb.from("post_media").select("post_id").or(`path.eq.${path},thumb_path.eq.${path}`);
    const postIds = [...new Set((media ?? []).map((row) => row.post_id))];
    const { data: posts } = postIds.length
      ? await sb.from("posts").select("id, user_id, status").in("id", postIds)
      : { data: [] };
    const livePosts = (posts ?? []).filter((row) => row.status === "live");
    if (!livePosts.length) return false;
    const userIds = [...new Set(livePosts.map((row) => row.user_id))];
    const { data: creators } = await sb.from("profiles").select("id, account_status").in("id", userIds);
    const statusById = new Map((creators ?? []).map((row) => [row.id, row.account_status]));
    return livePosts.some((post) => canServePublicMedia({
      associated: true,
      live: true,
      requiresActiveAccount: true,
      accountStatus: statusById.get(post.user_id) ?? null,
    }));
  }

  const isSound = path.endsWith(SOUND_SUFFIX);
  const videoPaths = isSound
    ? VIDEO_EXTENSIONS.map((ext) => `${path.slice(0, -SOUND_SUFFIX.length)}.${ext}`)
    : [path];
  const [{ data: avatar }, { data: reels }] = await Promise.all([
    sb.from("profiles").select("id, account_status").eq("avatar_path", path).maybeSingle(),
    sb.from("reels").select("user_id, status").in("video_path", videoPaths),
  ]);
  if (avatar && canServePublicMedia({ associated: true, live: true, requiresActiveAccount: true, accountStatus: avatar.account_status })) return true;
  const liveReels = (reels ?? []).filter((row) => row.status === "live");
  if (!liveReels.length) return false;
  const userIds = [...new Set(liveReels.map((row) => row.user_id))];
  const { data: creators } = await sb.from("profiles").select("id, account_status").in("id", userIds);
  const statusById = new Map((creators ?? []).map((row) => [row.id, row.account_status]));
  return liveReels.some((reel) => canServePublicMedia({
    associated: true,
    live: true,
    requiresActiveAccount: true,
    accountStatus: statusById.get(reel.user_id) ?? null,
  }));
}

async function serve(request: Request) {
  const url = new URL(request.url);
  const bucket = url.searchParams.get("bucket");
  const path = url.searchParams.get("path");
  if (!isBucket(bucket) || !safePath(path)) return new Response(null, { status: 404, headers: noStore });

  try {
    const sb = (await import("@/integrations/supabase/client.server")).supabaseAdmin;
    // One film is asked for in many pieces and by many people. The check and the link are kept for 20 seconds,
    // so a crowd doesn't open the database for every piece, and a hidden item is still gone within seconds.
    const { remember, forget } = await import("@/lib/remember.server");
    const key = `media:${bucket}/${path}`;
    const link = await remember(key, 20_000, async () => {
      if (!(await mediaIsPublic(sb, bucket, path))) return null;
      const link = async (p: string) => (await sb.storage.from(bucket).createSignedUrl(p, 600)).data?.signedUrl ?? null;
      const direct = await link(path);
      if (direct || bucket !== "reels" || !path.endsWith(SOUND_SUFFIX)) return direct;
      // Reels from before sounds had their own file: the sound is taken from the video itself.
      const { data: reel } = await sb.from("reels").select("video_path").eq("status", "live").in("video_path", VIDEO_EXTENSIONS.map((ext) => `${path.slice(0, -SOUND_SUFFIX.length)}.${ext}`)).limit(1);
      return reel?.[0] ? link(reel[0].video_path) : null;
    });
    if (!link) { forget(key); return new Response(null, { status: 404, headers: noStore }); }

    const requestHeaders = new Headers();
    const range = request.headers.get("range");
    if (range) requestHeaders.set("Range", range);
    const upstream = await fetch(link, { method: request.method, headers: requestHeaders });
    if (!upstream.ok && upstream.status !== 416) return new Response(null, { status: 404, headers: noStore });

    const headers = new Headers({ ...mediaHeaders(upstream.headers.get("content-type")), "Cache-Control": "private, max-age=60" });
    for (const name of ["accept-ranges", "content-length", "content-range", "etag", "last-modified"]) {
      const value = upstream.headers.get(name);
      if (value) headers.set(name, value);
    }
    return new Response(request.method === "HEAD" ? null : upstream.body, { status: upstream.status, headers });
  } catch {
    return new Response(null, { status: 503, headers: noStore });
  }
}

export const Route = createFileRoute("/api/media")({
  server: { handlers: { GET: ({ request }) => serve(request), HEAD: ({ request }) => serve(request) } },
});