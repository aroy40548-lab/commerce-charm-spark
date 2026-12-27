export type PublicMediaBucket = "posts" | "reels" | "review-photos";

export function publicMediaUrl(bucket: PublicMediaBucket, path: string) {
  return `/api/media?bucket=${encodeURIComponent(bucket)}&path=${encodeURIComponent(path)}`;
}

export function publicMediaUrls(bucket: PublicMediaBucket, paths: string[]) {
  return new Map([...new Set(paths.filter(Boolean))].map((path) => [path, publicMediaUrl(bucket, path)]));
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