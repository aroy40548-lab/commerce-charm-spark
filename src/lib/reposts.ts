// Browser-safe types for reposts.
export type Reposter = { username: string | null; name: string; avatarUrl: string | null };
export type RepostInfo = { reposts: number; reposted: boolean; /** People you follow who reposted it, newest first. */ repostedBy: Reposter[] };
