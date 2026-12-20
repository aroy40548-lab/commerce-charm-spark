import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, Eye, Heart, Send, Trash2, Volume2, VolumeX, X } from "lucide-react";
import { toast } from "sonner";
import { Avatar } from "@/components/ReelsFeed";
import { MemberBadge } from "@/components/club/MemberBadge";
import { VerifiedTick } from "@/components/social/Verified";
import { ProductsTray, VideoSpinner } from "@/components/social/ProductsTray";
import { askToSignIn, closeStory, useStories, useStoryViewer } from "@/components/social/stories";
import { useAuth } from "@/hooks/useAuth";
import { timeAgo } from "@/lib/social";
import { openConversation, sendMessage } from "@/lib/social.functions";
import { firstUnseen, type StoryGroup } from "@/lib/stories";
import { deleteMyStory, likeStory, storyViewers, viewStory } from "@/lib/stories.functions";

export function StoryViewer() {
  const { open } = useStoryViewer();
  const { data: groups } = useStories();
  const { pathname } = useLocation();
  useEffect(() => closeStory(), [pathname]);
  if (!open || !groups) return null;
  const list = open.order.flatMap((id) => groups.filter((g) => g.userId === id));
  return list.length ? <Player key={open.userId} groups={list} start={Math.max(0, list.findIndex((g) => g.userId === open.userId))} /> : null;
}

function Player({ groups, start }: { groups: StoryGroup[]; start: number }) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [gi, setGi] = useState(start);
  const [si, setSi] = useState(() => firstUnseen(groups[start]!));
  const [held, setHeld] = useState(false);
  const [typing, setTyping] = useState(false);
  const [list, setList] = useState(false);
  const [ready, setReady] = useState(false);
  const [muted, setMuted] = useState(false);
  const [text, setText] = useState("");
  const [liked, setLiked] = useState<Record<string, boolean>>({});
  const box = useRef<HTMLDivElement>(null), bar = useRef<HTMLElement>(null), video = useRef<HTMLVideoElement>(null);
  const down = useRef<{ x: number; y: number; t: number } | null>(null);
  const spent = useRef(0);
  const g = groups[gi]!, s = g.items[Math.min(si, g.items.length - 1)]!;
  const paused = held || typing || list || !ready;

  const close = useCallback(() => { closeStory(); void qc.invalidateQueries({ queryKey: ["stories"] }); }, [qc]);
  const go = useCallback((d: 1 | -1) => {
    setReady(false); spent.current = 0;
    if (si + d >= 0 && si + d < g.items.length) { setSi(si + d); return; }
    const next = groups[gi + d];
    if (next) { setGi(gi + d); setSi(d > 0 ? firstUnseen(next) : next.items.length - 1); }
    else if (d > 0) close();
    else { setSi(0); if (video.current) video.current.currentTime = 0; setReady(true); }
  }, [si, gi, g, groups, close]);

  // Seen mark, only for signed-in viewers.
  useEffect(() => { spent.current = 0; if (user && !g.mine) void viewStory({ data: { id: s.id } }).catch(() => {}); }, [s.id, user, g.mine]);
  // The next one starts without waiting.
  useEffect(() => { const n = g.items[si + 1] ?? groups[gi + 1]?.items[0]; if (n?.kind === "photo") { const i = new Image(); i.src = n.url; } }, [g, si, gi, groups]);

  useEffect(() => {
    const v = video.current;
    if (v) { if (held || typing || list) v.pause(); else void v.play().catch(() => { v.muted = true; setMuted(true); void v.play().catch(() => setReady(true)); }); }
    if (paused) return;
    let raf = 0, last = performance.now();
    const tick = (t: number) => {
      const v2 = video.current;
      spent.current = v2 ? v2.currentTime : spent.current + (t - last) / 1000;
      last = t;
      const total = v2 && Number.isFinite(v2.duration) && v2.duration > 0 ? Math.min(v2.duration, 60) : s.duration;
      if (bar.current) bar.current.style.transform = `scaleX(${Math.min(1, spent.current / total)})`;
      if (spent.current >= total - 0.05) { go(1); return; }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [paused, held, typing, list, s.id, s.duration, go]);

  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    document.body.style.overflow = "hidden";
    box.current?.focus();
    return () => { document.body.style.overflow = ""; before?.focus?.({ preventScroll: true }); };
  }, []);
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if (e.key === "Escape") { if (list) setList(false); else close(); return; }
      if (typing || list) return;
      if (e.key === "ArrowRight") go(1);
      if (e.key === "ArrowLeft") go(-1);
    };
    document.addEventListener("keydown", on);
    return () => document.removeEventListener("keydown", on);
  }, [go, close, typing, list]);

  const isLiked = liked[s.id] ?? s.liked;
  const like = async () => {
    if (!user) { askToSignIn("like stories"); return; }
    setLiked({ ...liked, [s.id]: !isLiked });
    try { await likeStory({ data: { id: s.id, like: !isLiked } }); }
    catch (e) { setLiked({ ...liked, [s.id]: isLiked }); toast.error(e instanceof Error ? e.message : "Couldn't save your like"); }
  };
  const reply = async (e: React.FormEvent) => {
    e.preventDefault();
    const body = text.trim();
    if (!body) return;
    if (!user) { askToSignIn("reply to stories"); return; }
    try {
      const c = await openConversation({ data: { userId: g.userId } });
      await sendMessage({ data: { id: c.id, body: `Replied to your story: ${body}` } });
      setText(""); (document.activeElement as HTMLElement | null)?.blur();
      toast.success("Reply sent", { action: { label: "Open chat", onClick: () => void navigate({ to: "/social/inbox/$id", params: { id: c.id } }) } });
    } catch (err) { toast.error(err instanceof Error ? err.message : "Couldn't send"); }
  };
  const remove = async () => {
    setHeld(true);
    if (!confirm("Delete this story?")) { setHeld(false); return; }
    try { await deleteMyStory({ data: { id: s.id } }); toast.success("Story deleted"); close(); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Couldn't delete"); setHeld(false); }
  };

  const round = "grid h-11 w-11 shrink-0 place-items-center rounded-full text-white active:scale-90 transition-transform";
  return (
    <div ref={box} tabIndex={-1} role="dialog" aria-modal="true" aria-label={`${g.username}'s story`} className="zks-story dark fixed inset-0 z-[70] flex items-center justify-center bg-black text-white outline-none">
      <button type="button" onClick={() => go(-1)} aria-label="Previous story" className={`${round} mr-4 hidden bg-white/15 md:grid`}><ChevronLeft className="h-6 w-6" /></button>
      <div className="relative h-dvh w-full overflow-hidden bg-neutral-950 md:h-[min(92dvh,860px)] md:w-auto md:rounded-2xl md:[aspect-ratio:9/16]">
        <div
          key={s.id} className="zks-slide absolute inset-0 touch-none select-none"
          onPointerDown={(e) => { down.current = { x: e.clientX, y: e.clientY, t: performance.now() }; setHeld(true); }}
          onPointerCancel={() => { down.current = null; setHeld(false); }}
          onPointerUp={(e) => {
            const d = down.current; down.current = null; setHeld(false);
            if (!d) return;
            const dx = e.clientX - d.x, dy = e.clientY - d.y;
            if (dy > 90 && dy > Math.abs(dx)) { close(); return; }
            if (Math.abs(dx) > 60) { const n = groups[gi + (dx < 0 ? 1 : -1)]; if (n) { setReady(false); spent.current = 0; setGi(gi + (dx < 0 ? 1 : -1)); setSi(firstUnseen(n)); } else if (dx < 0) close(); return; }
            if (performance.now() - d.t > 280) return;
            const r = e.currentTarget.getBoundingClientRect();
            go(e.clientX - r.left < r.width * 0.32 ? -1 : 1);
          }}
        >
          {s.kind === "video"
            ? <video ref={video} src={s.url} playsInline autoPlay muted={muted} onPlaying={() => setReady(true)} onWaiting={() => setReady(false)} onError={() => { toast.error("Couldn't play this story"); go(1); }} className="h-full w-full object-contain" />
            : <><img src={s.url} alt="" aria-hidden="true" className="absolute inset-0 h-full w-full scale-110 object-cover opacity-50 blur-2xl" /><img src={s.url} alt={s.caption || `${g.username}'s story`} draggable={false} ref={(i) => { if (i?.complete && i.naturalWidth) setReady(true); }} onLoad={() => setReady(true)} onError={() => go(1)} className="relative h-full w-full object-contain" /></>}
        </div>
        <VideoSpinner show={!ready} />
        <div className="pointer-events-none absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-black/70 to-transparent" />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-60 bg-gradient-to-t from-black/80 to-transparent" />

        <div className="absolute inset-x-0 top-0 p-3 pt-[max(.75rem,env(safe-area-inset-top))]">
          <div className="flex gap-1" aria-hidden="true">{g.items.map((x, i) => <span key={x.id} className="h-[3px] flex-1 overflow-hidden rounded-full bg-white/35"><i ref={i === si ? bar : undefined} className="block h-full origin-left bg-white" style={{ transform: `scaleX(${i < si ? 1 : 0})` }} key={`${x.id}${i === si}`} /></span>)}</div>
          <div className="mt-2.5 flex items-center gap-2">
            <Link to="/u/$username" params={{ username: g.username }} className="flex min-w-0 items-center gap-2"><Avatar url={g.avatarUrl} label={g.username} size="h-9 w-9 text-sm" /><span className="truncate text-sm font-semibold">{g.username}</span>{g.verified && <VerifiedTick className="h-4 w-4" />}<MemberBadge badge={g.member} className="h-4 w-4" /></Link>
            <span className="text-xs text-white/75">{timeAgo(s.createdAt)}</span>
            <span className="ml-auto flex">
              {s.kind === "video" && <button type="button" onClick={() => setMuted(!muted)} aria-label={muted ? "Turn sound on" : "Turn sound off"} className={round}>{muted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}</button>}
              {g.mine && <button type="button" onClick={() => void remove()} aria-label="Delete story" className={round}><Trash2 className="h-5 w-5" /></button>}
              <button type="button" onClick={close} aria-label="Close story" className={round}><X className="h-6 w-6" /></button>
            </span>
          </div>
        </div>

        <div className="absolute inset-x-0 bottom-0 space-y-3 p-3 pb-[max(.75rem,env(safe-area-inset-bottom))]">
          {s.caption && <p className="mx-auto w-fit max-w-full whitespace-pre-line break-words rounded-xl bg-black/55 px-3 py-2 text-center text-[15px] font-medium leading-snug">{s.caption}</p>}
          <ProductsTray products={s.products} code={g.code} overlay />
          {g.mine ? (
            <button type="button" onClick={() => setList(true)} className="flex min-h-11 items-center gap-2 text-sm font-semibold"><Eye className="h-5 w-5" /> {s.views ?? 0} {s.views === 1 ? "view" : "views"} · {s.likes ?? 0} {s.likes === 1 ? "like" : "likes"}</button>
          ) : (
            <form onSubmit={(e) => void reply(e)} className="flex items-center gap-1">
              <input value={text} onChange={(e) => setText(e.target.value)} onFocus={() => setTyping(true)} onBlur={() => setTyping(false)} maxLength={500} placeholder={`Reply to ${g.username}`} aria-label={`Reply to ${g.username}`} className="min-h-11 min-w-0 flex-1 rounded-full border border-white/50 bg-black/30 px-4 text-base text-white outline-none placeholder:text-white/80 focus:border-white" />
              {text.trim() ? <button onMouseDown={(e) => e.preventDefault()} aria-label="Send reply" className={round}><Send className="h-6 w-6" /></button>
                : <button type="button" onClick={() => void like()} aria-label="Like" aria-pressed={isLiked} className={round}><Heart key={isLiked ? "on" : "off"} className={`h-7 w-7 ${isLiked ? "zk-pop fill-accent text-accent" : ""}`} /></button>}
            </form>
          )}
        </div>
        {list && <Viewers id={s.id} onClose={() => setList(false)} />}
      </div>
      <button type="button" onClick={() => go(1)} aria-label="Next story" className={`${round} ml-4 hidden bg-white/15 md:grid`}><ChevronRight className="h-6 w-6" /></button>
    </div>
  );
}

function Viewers({ id, onClose }: { id: string; onClose: () => void }) {
  const q = useQuery({ queryKey: ["story-viewers", id], queryFn: () => storyViewers({ data: { id } }) });
  return (
    <div className="zks-sheet absolute inset-x-0 bottom-0 max-h-[65%] overflow-y-auto rounded-t-2xl bg-neutral-900 p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
      <div className="flex items-center justify-between"><h2 className="text-base font-semibold">Viewed by</h2><button type="button" onClick={onClose} aria-label="Close list" className="grid h-11 w-11 place-items-center"><X className="h-5 w-5" /></button></div>
      {q.isLoading && <p className="py-4 text-sm text-white/70">Loading…</p>}
      {q.data?.length === 0 && <p className="py-4 text-sm text-white/70">No views yet.</p>}
      {q.data?.map((v) => <Link key={v.username} to="/u/$username" params={{ username: v.username }} className="flex min-h-14 items-center gap-3"><Avatar url={v.avatarUrl} label={v.username} size="h-10 w-10" /><span className="min-w-0 flex-1 truncate text-sm font-semibold">{v.username}</span>{v.verified && <VerifiedTick className="h-4 w-4" />}<MemberBadge badge={v.member} className="h-4 w-4" />{v.liked && <Heart className="h-5 w-5 fill-accent text-accent" aria-label="Liked" />}</Link>)}
    </div>
  );
}
