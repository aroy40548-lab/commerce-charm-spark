export type PublicMediaBucket = "posts" | "reels" | "review-photos";

export function publicMediaUrl(bucket: PublicMediaBucket, path: string) {
  return `/api/media?bucket=${encodeURIComponent(bucket)}&path=${encodeURIComponent(path)}`;
}

export function publicMediaUrls(bucket: PublicMediaBucket, paths: string[]) {
  return new Map([...new Set(paths.filter(Boolean))].map((path) => [path, publicMediaUrl(bucket, path)]));
}

/**
 * These files come from shoppers and are sent from the store's own address, so nothing but a real photo or video may open here.
 * Anything else is only offered as a download and can never run as a page.
 */
export function mediaHeaders(type: string | null) {
  const clean = (type ?? "").split(";")[0]!.trim().toLowerCase();
  const ok = /^(image\/(png|jpeg|webp|gif|avif)|video\/(mp4|webm|quicktime)|audio\/(mp4|webm|mpeg|aac))$/.test(clean);
  return {
    "Content-Type": ok ? clean : "application/octet-stream",
    "Content-Disposition": ok ? "inline" : "attachment",
    "Content-Security-Policy": "default-src 'none'; img-src 'self'; media-src 'self'; style-src 'unsafe-inline'; sandbox",
    "X-Content-Type-Options": "nosniff",
  };
}

export function canServePublicMedia(input: {
  associated: boolean;
  live: boolean;
  requiresActiveAccount?: boolean;
  accountStatus?: string | null;
}) {
  if (!input.associated || !input.live) return false;
  return !input.requiresActiveAccount || input.accountStatus === "active";
}