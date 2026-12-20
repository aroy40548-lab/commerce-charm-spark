import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowUp, Heart, MessageCircle, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { Avatar } from "@/components/social/Avatar";
import { MemberBadge } from "@/components/club/MemberBadge";
import { useMyProfile } from "@/components/ProfileEditor";
import { RichText } from "@/components/social/RichText";
import { VerifiedTick } from "@/components/social/Verified";
import { askToSignIn } from "@/components/social/stories";
import { SlashLoader } from "@/components/zk/Flair";
import { useAuth } from "@/hooks/useAuth";
import { toThreads } from "@/lib/commentThreads";
import { addComment, deleteComment, likeComment, listComments, type CommentItem } from "@/lib/comments.functions";
import { shortCount } from "@/lib/hashtags";
import { timeAgo } from "@/lib/social";

const QUICK = ["🔥", "❤️", "😍", "👏", "💯", "😮"];
const SENDING = "sending-";

/** Comments of a post or reel: the list scrolls, the writing box stays in reach. */
export function Comments({ kind, id, ownerId, fill = false }: { kind: "post" | "reel"; id: string; ownerId: string; /** Take the height of a sheet instead of growing with the page. */ fill?: boolean }) {
  const { user } = useAuth();
  const me = useMyProfile();
  const qc = useQueryClient();
  const key = ["comments", kind, id, user?.id ?? null];
  const q = useQuery({ queryKey: key, queryFn: () => listComments({ data: { kind, id } }) });
  const [newest, setNewest] = useState(false);
  const [text, setText] = useState("");
  const [replyTo, setReplyTo] = useState<{ id: string; name: string } | null>(null);
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const box = useRef<HTMLTextAreaElement>(null);
  const { pathname } = useLocation();
  const all = q.data;

  const threads = useMemo(() => {
    const list = toThreads(all ?? [], true);
    return newest ? list : [...list].sort((a, b) => Number(b.id.startsWith(SENDING)) - Number(a.id.startsWith(SENDING)) || b.likes + b.replies.length * 2 - (a.likes + a.replies.length * 2));
  }, [all, newest]);
  // The box grows with the text, up to four lines.
  useEffect(() => { const b = box.current; if (!b) return; b.style.height = "0px"; b.style.height = `${Math.min(112, Math.max(44, b.scrollHeight))}px`; }, [text]);

  const change = (f: (list: CommentItem[]) => CommentItem[]) => qc.setQueryData<CommentItem[]>(key, (cur) => f(cur ?? []));
  const send = async (body: string) => {
    const b = body.trim();
    if (!b) return;
    if (!user) { askToSignIn("comment"); return; }
    const temp = `${SENDING}${Date.now()}`, to = replyTo;
    // It shows at once; if saving fails, the text comes back.
    change((l) => [{ id: temp, userId: user.id, body: b, createdAt: new Date().toISOString(), parentId: to?.id ?? null, name: me.data?.fullName || "You", username: me.data?.username || null, avatarUrl: me.data?.avatarUrl ?? null, verified: false, member: null, likes: 0, liked: false }, ...l]);
    setText(""); setReplyTo(null);
    if (to) setOpen((o) => ({ ...o, [to.id]: true }));
    try {
      await addComment({ data: { kind, id, body: b, parentId: to?.id ?? null } });
      await qc.invalidateQueries({ queryKey: key });
    } catch (e) {
      change((l) => l.filter((c) => c.id !== temp));
      setText((t) => t || b); setReplyTo(to);
      toast.error(e instanceof Error ? e.message : "Couldn't post your comment");
    }
  };
  const like = async (c: CommentItem) => {
    if (!user) { askToSignIn("like comments"); return; }
    const flip = (on: boolean) => change((l) => l.map((x) => (x.id === c.id ? { ...x, liked: on, likes: Math.max(0, c.likes + (on === c.liked ? 0 : on ? 1 : -1)) } : x)));
    flip(!c.liked);
    try { await likeComment({ data: { kind, id: c.id, like: !c.liked } }); } catch (e) { flip(c.liked); toast.error(e instanceof Error ? e.message : "Couldn't save your like"); }
  };
  const remove = async (c: CommentItem) => {
    if (!confirm("Delete this comment?")) return;
    change((l) => l.filter((x) => x.id !== c.id && x.parentId !== c.id));
    try { await deleteComment({ data: { kind, id: c.id } }); } catch { toast.error("Couldn't delete"); }
    void qc.invalidateQueries({ queryKey: key });
  };

  const row = (c: CommentItem, top: string, reply: boolean) => {
    const waiting = c.id.startsWith(SENDING);
    const who = c.username ?? c.name;
    return (
      <div key={c.id} className={`zkm-row flex gap-3 ${waiting ? "opacity-60" : ""}`}>
        {c.username ? <Link to="/u/$username" params={{ username: c.username }} aria-label={`${c.username}'s profile`} className="shrink-0"><Avatar url={c.avatarUrl} label={c.name} size={reply ? "h-7 w-7" : "h-9 w-9 text-sm"} /></Link> : <Avatar url={c.avatarUrl} label={c.name} size={reply ? "h-7 w-7" : "h-9 w-9 text-sm"} />}
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-x-1 text-[13px] leading-5"><b className="truncate">{who}</b>{c.verified && <VerifiedTick className="h-3.5 w-3.5" />}<MemberBadge badge={c.member} className="h-3.5 w-3.5" />{c.userId === ownerId && <span className="rounded-full bg-accent/15 px-2 text-[10px] font-semibold text-accent">Creator</span>}<span className="text-xs text-muted-foreground">{waiting ? "Posting…" : timeAgo(c.createdAt)}</span></p>
          <p className="whitespace-pre-line break-words text-[15px] leading-snug"><RichText text={c.body} /></p>
          {!waiting && (
            <div className="-ml-2 flex items-center text-xs font-semibold text-muted-foreground">
              <button type="button" onClick={() => { if (!user) { askToSignIn("reply"); return; } setReplyTo({ id: top, name: who }); setText(reply ? `@${who} ` : ""); box.current?.focus(); }} className="min-h-9 rounded-full px-2 hover:text-foreground">Reply</button>
              {(user?.id === c.userId || user?.id === ownerId) && <button type="button" onClick={() => void remove(c)} aria-label="Delete comment" className="grid h-9 w-9 place-items-center rounded-full hover:text-destructive"><Trash2 className="h-3.5 w-3.5" /></button>}
            </div>
          )}
        </div>
        <button type="button" onClick={() => void like(c)} disabled={waiting} aria-label="Like comment" aria-pressed={c.liked} className={`flex h-11 w-9 shrink-0 flex-col items-center justify-center text-[11px] tabular-nums ${c.liked ? "text-accent" : "text-muted-foreground"}`}><Heart key={c.liked ? "on" : "off"} className={`h-[18px] w-[18px] ${c.liked ? "zk-pop fill-accent" : ""}`} />{c.likes > 0 && shortCount(c.likes)}</button>
      </div>
    );
  };

  return (
    <section aria-label="Comments" className={fill ? "flex min-h-0 flex-1 flex-col" : ""}>
      <div className="flex items-center justify-between gap-3 px-4 pb-3 pt-4">
        <h2 className="zk-display text-2xl leading-none">Comments {!!all?.length && <span className="text-accent">{shortCount(all.length)}</span>}</h2>
        {(all?.length ?? 0) > 1 && <div role="group" aria-label="Sort comments" className="flex rounded-full bg-foreground/8 p-0.5 text-xs font-semibold">{[false, true].map((n) => <button key={String(n)} type="button" aria-pressed={newest === n} onClick={() => setNewest(n)} className={`min-h-8 rounded-full px-3.5 transition-colors ${newest === n ? "bg-background text-foreground shadow-sm" : "text-muted-foreground"}`}>{n ? "Newest" : "Top"}</button>)}</div>}
      </div>
      <div className={`space-y-4 px-4 ${fill ? "min-h-0 flex-1 overflow-y-auto overscroll-contain pb-4" : "pb-4"}`}>
        {q.isLoading && <p className="grid min-h-32 place-items-center"><SlashLoader /></p>}
        {q.isError && <p className="py-8 text-center text-sm text-muted-foreground">Couldn't load comments. <button type="button" className="underline" onClick={() => void q.refetch()}>Try again</button></p>}
        {all?.length === 0 && <div className="py-10 text-center"><MessageCircle className="mx-auto h-9 w-9 text-accent" strokeWidth={1.5} /><p className="mt-3 text-base font-semibold">No comments yet</p><p className="mt-1 text-sm text-muted-foreground">Be the first to say something.</p></div>}
        {threads.map((t) => (
          <div key={t.id}>
            {row(t, t.id, false)}
            {t.replies.length > 0 && (
              <div className="ml-12 mt-1">
                <button type="button" aria-expanded={!!open[t.id]} onClick={() => setOpen((o) => ({ ...o, [t.id]: !o[t.id] }))} className="flex min-h-9 items-center gap-3 text-xs font-semibold text-muted-foreground hover:text-foreground"><i aria-hidden="true" className="h-px w-7 bg-current opacity-50" />{open[t.id] ? "Hide replies" : `View ${t.replies.length} ${t.replies.length === 1 ? "reply" : "replies"}`}</button>
                {open[t.id] && <div className="space-y-3 pt-1">{t.replies.map((r) => row(r, t.id, true))}</div>}
              </div>
            )}
          </div>
        ))}
      </div>
      <div className={`z-20 border-t border-border/60 bg-background px-4 pb-3 pt-2 ${fill ? "" : "sticky bottom-[calc(3.5rem+env(safe-area-inset-bottom))] lg:bottom-0"}`}>
        {replyTo && <p className="zkm-row flex items-center justify-between text-xs text-muted-foreground">Replying to {replyTo.name}<button type="button" onClick={() => { setReplyTo(null); setText(""); }} aria-label="Cancel reply" className="grid h-9 w-9 place-items-center"><X className="h-4 w-4" /></button></p>}
        {user ? (
          <>
            {!text && <div role="group" aria-label="Quick comment" className="flex justify-between pb-1.5">{QUICK.map((e) => <button key={e} type="button" onClick={() => void send(e)} aria-label={`Comment ${e}`} className="grid h-10 flex-1 place-items-center text-2xl transition-transform hover:scale-125 active:scale-90">{e}</button>)}</div>}
            <form onSubmit={(e) => { e.preventDefault(); void send(text); }} className="flex items-end gap-2.5">
              <Avatar url={me.data?.avatarUrl ?? null} label={me.data?.username || "Y"} size="mb-1 h-9 w-9 text-sm" />
              <div className="flex min-w-0 flex-1 items-end rounded-[22px] border border-border bg-foreground/5 transition-colors focus-within:border-accent">
                <textarea ref={box} rows={1} value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void send(text); } }} maxLength={500} placeholder={replyTo ? `Reply to ${replyTo.name}…` : "Add a comment…"} aria-label="Add a comment" className="min-h-11 min-w-0 flex-1 resize-none bg-transparent px-4 py-2.5 text-base leading-6 outline-none placeholder:text-muted-foreground" />
                <button disabled={!text.trim()} aria-label="Post comment" className="m-1 grid h-9 w-9 shrink-0 place-items-center rounded-full bg-accent text-accent-foreground transition-[transform,opacity] active:scale-90 disabled:scale-75 disabled:opacity-0"><ArrowUp className="h-5 w-5" strokeWidth={2.6} /></button>
              </div>
            </form>
          </>
        ) : <Link to="/auth" search={{ next: pathname }} className="zk-label flex min-h-12 items-center justify-center rounded-full bg-accent text-xs text-accent-foreground">Sign in to comment</Link>}
      </div>
    </section>
  );
}
