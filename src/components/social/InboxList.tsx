import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { MessageCircle, PenLine, Search } from "lucide-react";
import { toast } from "sonner";
import { Avatar } from "@/components/social/Avatar";
import { MemberBadge } from "@/components/club/MemberBadge";
import { VerifiedTick } from "@/components/social/Verified";
import { SlashLoader } from "@/components/zk/Flair";
import { useAuth } from "@/hooks/useAuth";
import { timeAgo } from "@/lib/social";
import { getDmPrivacy, listConversations, setDmPrivacy } from "@/lib/social.functions";

/** All chats. On a laptop it stays next to the open chat. */
export function InboxList({ active }: { active?: string }) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [find, setFind] = useState("");
  const chats = useQuery({ queryKey: ["chats", user?.id], enabled: !!user, queryFn: () => listConversations() });
  const privacy = useQuery({ queryKey: ["dm-privacy", user?.id], enabled: !!user, queryFn: () => getDmPrivacy() });
  const only = !!privacy.data?.followersOnly;
  const setOnly = async () => {
    const key = ["dm-privacy", user?.id];
    qc.setQueryData(key, { ...privacy.data, followersOnly: !only });
    try { await setDmPrivacy({ data: { followersOnly: !only } }); } catch { toast.error("Couldn't change this setting"); }
    void qc.invalidateQueries({ queryKey: key });
  };
  const q = find.trim().toLowerCase();
  const list = (chats.data ?? []).filter((c) => !q || `${c.other.username ?? ""} ${c.other.name}`.toLowerCase().includes(q));
  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between px-4 pb-3 pt-5"><h1 className="zk-display text-4xl leading-none">Messages</h1><Link to="/search" aria-label="New chat" className="grid h-11 w-11 place-items-center rounded-full bg-accent text-accent-foreground transition-transform hover:scale-105 active:scale-90"><PenLine className="h-5 w-5" /></Link></div>
      {(chats.data?.length ?? 0) > 4 && <label className="mx-4 mb-2 flex min-h-11 items-center gap-3 rounded-full bg-foreground/6 px-4 focus-within:ring-2 focus-within:ring-accent"><Search className="h-4 w-4 text-muted-foreground" /><input value={find} onChange={(e) => setFind(e.target.value)} placeholder="Search chats" aria-label="Search chats" className="min-w-0 flex-1 bg-transparent text-base outline-none" /></label>}
      <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-4">
        {chats.isLoading && <p className="grid min-h-40 place-items-center"><SlashLoader /></p>}
        {chats.data?.length === 0 && <div className="px-6 py-16 text-center"><MessageCircle className="mx-auto h-10 w-10 text-accent" strokeWidth={1.5} /><p className="mt-3 font-semibold">No chats yet</p><p className="mt-1 text-sm text-muted-foreground">Open someone's profile and tap Message.</p></div>}
        {!!q && !list.length && <p className="px-4 py-8 text-center text-sm text-muted-foreground">No chat with that name.</p>}
        {list.map((c, i) => (
          <Link key={c.id} to="/social/inbox/$id" params={{ id: c.id }} aria-current={c.id === active ? "page" : undefined} style={{ animationDelay: `${Math.min(i, 8) * 35}ms` }} className={`zkm-row flex items-center gap-3 rounded-2xl px-2.5 py-2.5 transition-colors ${c.id === active ? "bg-foreground/10" : "hover:bg-foreground/5"}`}>
            <span className={c.unread ? "zks-ring shrink-0" : "shrink-0 p-[3px]"}><span className="block rounded-full bg-background p-[2px]"><Avatar url={c.other.avatarUrl} label={c.other.username ?? c.other.name} size="h-12 w-12 text-base" /></span></span>
            <span className="min-w-0 flex-1">
              <span className={`flex items-center gap-1 text-[15px] ${c.unread ? "font-bold" : "font-semibold"}`}><span className="truncate">{c.other.username ?? c.other.name}</span>{c.other.verified && <VerifiedTick className="h-4 w-4" />}<MemberBadge badge={c.other.member} className="h-4 w-4" /></span>
              <span className={`block truncate text-sm ${c.unread ? "font-semibold text-foreground" : "text-muted-foreground"}`}>{c.preview}</span>
            </span>
            <span className="flex shrink-0 flex-col items-end gap-1 text-xs text-muted-foreground">{timeAgo(c.at)}{c.unread > 0 && <b className="zks-dot grid h-5 min-w-5 place-items-center rounded-full bg-accent px-1.5 text-[11px] text-accent-foreground">{c.unread}</b>}</span>
          </Link>
        ))}
      </div>
      <button type="button" role="switch" aria-checked={only} onClick={() => void setOnly()} className="flex min-h-14 items-center justify-between gap-4 border-t border-border/60 px-4 text-left text-sm text-muted-foreground">Only people I follow can message me<span aria-hidden="true" className={`h-7 w-12 shrink-0 rounded-full p-1 transition-colors ${only ? "bg-accent" : "bg-foreground/20"}`}><i className={`block h-5 w-5 rounded-full bg-white shadow transition-transform ${only ? "translate-x-5" : ""}`} /></span></button>
    </div>
  );
}
