import { Link } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { Avatar } from "@/components/social/Avatar";
import { useMyProfile } from "@/components/ProfileEditor";
import { MemberBadge } from "@/components/club/MemberBadge";
import { VerifiedTick } from "@/components/social/Verified";
import { useStories, useStoryViewer } from "@/components/social/stories";

/** Round story buttons on top of the feed: yours, people you follow or who follow you, and a few others. */
export function StoryRail() {
  const me = useMyProfile();
  const { data: everyone = [] } = useStories();
  const groups = everyone.filter((g) => g.rail || g.mine);
  const mine = groups.find((g) => g.mine);
  const order = groups.map((g) => g.userId);
  const open = (userId: string) => useStoryViewer.setState({ open: { order, userId } });
  return (
    <div className="flex gap-3.5 overflow-x-auto border-b border-border/60 px-3 py-3 [scrollbar-width:none]" aria-label="Stories">
      <div className="relative w-[72px] shrink-0 text-center">
        {mine
          ? <button type="button" onClick={() => open(mine.userId)} aria-label="Open your story" className="zks-ring mx-auto w-fit"><span className="block rounded-full bg-background p-[2px]"><Avatar url={mine.avatarUrl} label={mine.username} size="h-[60px] w-[60px] text-lg" /></span></button>
          : <Link to="/social/new" search={{ type: "story" }} aria-label="Add a story" className="mx-auto block w-fit p-[5px]"><Avatar url={me.data?.avatarUrl ?? null} label={me.data?.username || "+"} size="h-[60px] w-[60px] text-lg" /></Link>}
        <Link to="/social/new" search={{ type: "story" }} aria-label="Add to your story" className="absolute right-0 top-[44px] grid h-7 w-7 place-items-center rounded-full border-[3px] border-background bg-accent text-accent-foreground"><Plus className="h-3.5 w-3.5" strokeWidth={3} /></Link>
        <span className="mt-1 block truncate text-[11px]">Your story</span>
      </div>
      {groups.filter((g) => !g.mine).map((g) => (
        <button key={g.userId} type="button" onClick={() => open(g.userId)} aria-label={`Open ${g.username}'s story${g.seen ? ", watched" : ""}`} className="zks-cell w-[72px] shrink-0 text-center">
          <span className={g.seen ? "mx-auto block w-fit rounded-full border border-border p-[4px]" : "zks-ring mx-auto w-fit"}><span className="block rounded-full bg-background p-[2px]"><Avatar url={g.avatarUrl} label={g.username} size="h-[60px] w-[60px] text-lg" /></span></span>
          <span className={`mt-1 flex items-center justify-center gap-0.5 text-[11px] ${g.seen ? "text-muted-foreground" : ""}`}><span className="truncate">{g.username}</span>{g.verified && <VerifiedTick className="h-3 w-3" />}<MemberBadge badge={g.member} className="h-3 w-3" /></span>
        </button>
      ))}
    </div>
  );
}

/** A profile photo that opens the person's story when there is one. */
export function StoryAvatar({ userId, username, url, size }: { userId: string; username: string; url: string | null; size: string }) {
  const { data: groups = [] } = useStories();
  const g = groups.find((x) => x.userId === userId);
  const photo = <span className="block rounded-full bg-background p-[2px]"><Avatar url={url} label={username} size={size} /></span>;
  if (!g) return <Link to="/u/$username" params={{ username }} aria-label={`${username}'s profile`} className="block shrink-0">{photo}</Link>;
  return <button type="button" onClick={() => useStoryViewer.setState({ open: { order: [userId], userId } })} aria-label={`Open ${username}'s story`} className={`shrink-0 ${g.seen ? "rounded-full border border-border p-[2px]" : "zks-ring"}`}>{photo}</button>;
}
