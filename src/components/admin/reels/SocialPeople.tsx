import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Empty, ReadOnlyNote, Spinner, StatusBadge, btn, btnGhost, inputCls, useCanEdit, useCanRestrictAccounts } from "@/components/admin/ui";
import { VerifiedTick } from "@/components/social/Verified";
import { Avatar } from "@/components/social/Avatar";
import { adminFindPeople, adminSetVerified } from "@/lib/admin/accounts.functions";
import { adminListStories, adminModerateStory } from "@/lib/stories.functions";
import { timeAgo } from "@/lib/social";

/** Give or take the red verified tick. */
export function VerifiedAdmin() {
  const can = useCanRestrictAccounts();
  const qc = useQueryClient();
  const [find, setFind] = useState("");
  const [busy, setBusy] = useState("");
  const q = useQuery({ queryKey: ["admin-people", find], queryFn: () => adminFindPeople({ data: { q: find } }) });
  const set = async (id: string, verified: boolean) => {
    setBusy(id);
    try { await adminSetVerified({ data: { userId: id, verified } }); await qc.invalidateQueries({ queryKey: ["admin-people"] }); toast.success(verified ? "Verified tick given" : "Verified tick removed"); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Couldn't update"); }
    finally { setBusy(""); }
  };
  return (
    <div className="space-y-3">
      <input value={find} onChange={(e) => setFind(e.target.value)} placeholder="Search a username or name" aria-label="Search people" className={`${inputCls} max-w-md`} />
      <p className="text-sm text-muted-foreground">{find.trim() ? "Search results" : "People with the verified tick"}</p>
      {!q.data ? <Spinner /> : !q.data.length ? <Empty>{find.trim() ? "Nobody found." : "Nobody is verified yet. Search a username to start."}</Empty> : (
        <ul className="divide-y divide-border rounded-xl border border-border">
          {q.data.map((p) => (
            <li key={p.id} className="flex items-center gap-3 p-3">
              <Avatar url={p.avatarUrl} label={p.username} />
              <a href={`/u/${p.username}`} target="_blank" rel="noreferrer" className="min-w-0 flex-1 text-sm"><b className="flex items-center gap-1">@{p.username}{p.verified && <VerifiedTick className="h-4 w-4" />}</b><span className="block truncate text-muted-foreground">{p.name}</span></a>
              {can && <button type="button" disabled={busy === p.id} onClick={() => void set(p.id, !p.verified)} className={p.verified ? btnGhost : btn}>{p.verified ? "Remove tick" : "Verify"}</button>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Stories that are live right now. */
export function StoriesAdmin() {
  const can = useCanEdit("community");
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["admin-stories"], queryFn: () => adminListStories() });
  const act = async (id: string, action: "hide" | "show" | "delete") => {
    if (action === "delete" && !confirm("Delete this story for good?")) return;
    try { await adminModerateStory({ data: { id, action } }); await qc.invalidateQueries({ queryKey: ["admin-stories"] }); toast.success("Updated"); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Couldn't update"); }
  };
  if (!q.data) return <Spinner />;
  return (
    <div className="space-y-3">
      <ReadOnlyNote section="community" />
      {!q.data.length ? <Empty>No stories in the last 24 hours.</Empty> : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
          {q.data.map((s) => (
            <div key={s.id} className="overflow-hidden rounded-xl border border-border text-xs">
              <div className="relative aspect-[9/16] bg-black">{s.kind === "video" ? <video src={s.url} controls preload="metadata" className="h-full w-full object-contain" /> : <img src={s.url} alt="" loading="lazy" className="h-full w-full object-contain" />}<span className="absolute left-1 top-1"><StatusBadge status={s.status === "live" ? "active" : "cancelled"} label={s.status} /></span></div>
              <div className="space-y-1 p-2"><b>@{s.creator}</b><p className="line-clamp-2 text-muted-foreground">{s.caption || "No text"}</p><p>{s.views} views · {timeAgo(s.createdAt)}</p>
                {can && <div className="flex gap-1"><button type="button" onClick={() => void act(s.id, s.status === "live" ? "hide" : "show")} className="min-h-9 flex-1 rounded-md border border-border">{s.status === "live" ? "Hide" : "Show"}</button><button type="button" onClick={() => void act(s.id, "delete")} className="min-h-9 flex-1 rounded-md border border-destructive text-destructive">Delete</button></div>}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
