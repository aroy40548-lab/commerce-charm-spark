import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { Repeat2 } from "lucide-react";
import { toast } from "sonner";
import { Avatar } from "@/components/social/Avatar";
import { askToSignIn } from "@/components/social/stories";
import { useAuth } from "@/hooks/useAuth";
import { setRepost } from "@/lib/reposts.functions";
import type { RepostInfo } from "@/lib/reposts";

type Item = RepostInfo & { id: string; creatorId: string };

/** Shares this with your followers; tap again to take it back. Hidden on your own posts. */
export function RepostButton({ kind, item, rail = false }: { kind: "post" | "reel"; item: Item; /** White, with the count below: for the full-screen reels. */ rail?: boolean }) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [on, setOn] = useState(item.reposted);
  const [turns, setTurns] = useState(0);
  const count = item.reposts + (on ? 1 : 0) - (item.reposted ? 1 : 0);
  const toggle = async () => {
    if (!user) { askToSignIn(`repost ${kind}s`); return; }
    const next = !on;
    setOn(next); setTurns(turns + 1);
    try {
      await setRepost({ data: { kind, id: item.id, on: next } });
      if (next) toast.success("Reposted. Your followers will see it.");
      void qc.invalidateQueries({ queryKey: ["grid", user.id, "reposts"] });
    } catch (e) { setOn(!next); toast.error(e instanceof Error ? e.message : "Couldn't repost"); }
  };
  if (user?.id === item.creatorId) return rail || !count ? null : <span className="flex h-11 items-center gap-1 px-2 text-sm font-semibold"><Repeat2 className="h-7 w-7" aria-label="Reposts" />{count}</span>;
  const icon = <Repeat2 key={turns} className={`h-7 w-7 ${turns ? "zkp-turn" : ""} ${on ? "text-accent" : ""}`} strokeWidth={on ? 2.6 : 2} />;
  return rail ? (
    <button type="button" onClick={() => void toggle()} aria-label="Repost" aria-pressed={on} className="flex flex-col items-center gap-1 text-[11px] font-semibold text-white drop-shadow">{icon} {count || "Repost"}</button>
  ) : (
    <button type="button" onClick={() => void toggle()} aria-label="Repost" aria-pressed={on} className="flex h-11 min-w-11 items-center justify-center gap-1 px-1 text-sm font-semibold tabular-nums">{icon}{count > 0 && count}</button>
  );
}

/** "aarav reposted" / "aarav and 2 others reposted": people you follow. */
export function RepostedBy({ item, overlay = false }: { item: RepostInfo; overlay?: boolean }) {
  const [first, ...others] = item.repostedBy;
  if (!first) return null;
  const who = first.username ?? first.name;
  return (
    <p className={overlay ? "zkp-by flex w-fit max-w-full items-center gap-2 rounded-full bg-white/18 py-1 pl-1 pr-3 text-xs text-white backdrop-blur-md" : "zkp-by flex items-center gap-2 px-3 pt-3 text-xs text-muted-foreground"}>
      <span className="flex shrink-0 -space-x-2">{item.repostedBy.slice(0, 3).map((p, i) => <span key={`${p.username}${i}`} className={overlay ? "" : "rounded-full ring-2 ring-background"}><Avatar url={p.avatarUrl} label={p.username ?? p.name} size="h-5 w-5 text-[9px]" /></span>)}</span>
      <Repeat2 className="h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
      <span className="truncate">{first.username ? <Link to="/u/$username" params={{ username: first.username }} className={`font-semibold hover:underline ${overlay ? "" : "text-foreground"}`}>{who}</Link> : <b>{who}</b>}{others.length > 0 && ` and ${others.length} ${others.length === 1 ? "other" : "others"}`} reposted</span>
    </p>
  );
}
