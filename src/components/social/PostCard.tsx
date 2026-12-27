import { VerifiedTick } from "@/components/social/Verified";
import { memo, useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { Bookmark, Clapperboard, Heart, MessageCircle, Send, Music2, Volume2, VolumeX } from "lucide-react";
import { ClipAudio, SoundSheet, useFeedSound } from "@/components/reels/Sounds";
import { toast } from "sonner";
import { Avatar } from "@/components/social/Avatar";
import { useAuth } from "@/hooks/useAuth";
import { StoryAvatar } from "@/components/social/StoryRail";
import { askToSignIn } from "@/components/social/stories";
import { setFollow } from "@/lib/profile.functions";
import { ProductsTray, VideoSpinner } from "@/components/social/ProductsTray";
import { RepostButton, RepostedBy } from "@/components/social/Repost";
import { RichText } from "@/components/social/RichText";
import { timeAgo } from "@/lib/social";
import { likePost, toggleSave, type PostCard as Post, type ProductChip, type ReelTile } from "@/lib/social.functions";
import { MemberBadge } from "@/components/club/MemberBadge";
import type { MemberBadge as MemberBadgeType } from "@/lib/membership";

const needSignIn = askToSignIn;

export function CreatorRow({ userId, username, name, avatarUrl, at, verified = false, member = null, following }: { userId: string; username: string | null; name: string; avatarUrl: string | null; at: string; verified?: boolean; member?: MemberBadgeType | null; /** Shows the Follow button when given. */ following?: boolean }) {
  const { user } = useAuth();
  const [on, setOn] = useState(!!following);
  const [was] = useState(!!following);
  const follow = async () => {
    if (!user) { askToSignIn("follow creators"); return; }
    setOn(!on);
    try { await setFollow({ data: { userId, follow: !on } }); } catch (e) { setOn(on); toast.error(e instanceof Error ? e.message : "Couldn't update follow"); }
  };
  return (
    <div className="flex items-center gap-2.5 px-3 py-2.5">
      {username ? <StoryAvatar userId={userId} username={username} url={avatarUrl} size="h-9 w-9 text-sm" verified={verified} /> : <Avatar url={avatarUrl} label={name} />}
      <span className="flex min-w-0 items-center gap-1 text-sm">
        {username ? <Link to="/u/$username" params={{ username }} className="truncate font-semibold">{username}</Link> : <b className="truncate">{name}</b>}
        {verified && <VerifiedTick className="h-4 w-4" />}<MemberBadge badge={member} className="h-4 w-4" />
        <span className="shrink-0 text-muted-foreground">· {timeAgo(at)}</span>
      </span>
      {following !== undefined && !was && user?.id !== userId && username && <button type="button" onClick={() => void follow()} aria-pressed={on} className={`ml-auto min-h-9 shrink-0 rounded-full px-4 text-xs font-semibold ${on ? "border border-border text-muted-foreground" : "bg-foreground text-background"}`}>{on ? "Following" : "Follow"}</button>}
    </div>
  );
}

export function ShopChip({ products, code }: { products: ProductChip[]; code: string | null }) {
  if (!products.length) return null;
  return <div className="mx-3 mt-3"><ProductsTray products={products} code={code} /></div>;
}

function FeedVideo({ vid, near, inView, src, onShape }: { vid: React.RefObject<HTMLVideoElement | null>; near: boolean; inView: boolean; src: string; /** Width divided by height, once known. */ onShape: (ratio: number) => void }) {
  const [loading, setLoading] = useState(true);
  return (
    <>
      <video ref={vid} src={near ? src : undefined} muted autoPlay={inView} loop playsInline preload={near ? "auto" : "none"} onLoadedMetadata={(e) => { const v = e.currentTarget; if (v.videoWidth && v.videoHeight) onShape(v.videoWidth / v.videoHeight); }} onWaiting={() => setLoading(true)} onPlaying={() => setLoading(false)} onLoadedData={(e) => { if (inView) void e.currentTarget.play().catch(() => {}); else setLoading(false); }} className="h-full w-full bg-ink object-contain" />
      <VideoSpinner show={loading && inView} />
    </>
  );
}

export const PostCardView = memo(function PostCardView({ post, eager = false }: { post: Post; eager?: boolean }) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [liked, setLiked] = useState(post.liked);
  const [likes, setLikes] = useState(post.likes);
  const [saved, setSaved] = useState(post.saved);
  const [idx, setIdx] = useState(0);
  const [heart, setHeart] = useState(0);
  const strip = useRef<HTMLDivElement>(null);
  const card = useRef<HTMLElement>(null);
  const [sheet, setSheet] = useState(false);
  const hear = useFeedSound((x) => x.on), mine = useFeedSound((x) => x.now === post.id);
  const hasSound = !!post.sound;
  // Only the post in the middle of the screen plays.
  useEffect(() => {
    const el = card.current;
    if (!el || !hasSound) return;
    const io = new IntersectionObserver(([e]) => {
      if (e?.isIntersecting) useFeedSound.setState({ now: post.id });
      else if (useFeedSound.getState().now === post.id) useFeedSound.setState({ now: null });
    }, { rootMargin: "-45% 0px -45% 0px" });
    io.observe(el);
    return () => { io.disconnect(); if (useFeedSound.getState().now === post.id) useFeedSound.setState({ now: null }); };
  }, [post.id, hasSound]);
  const last = useRef(0);
  const first = post.media[0];
  const ratio = first && first.w && first.h ? Math.min(1.25, Math.max(0.8, first.h / first.w)) : 1;

  const like = async (next: boolean) => {
    if (!user) return needSignIn("like posts");
    setLiked(next); setLikes((n) => n + (next ? 1 : -1));
    try { await likePost({ data: { id: post.id, like: next } }); }
    catch { setLiked(!next); setLikes((n) => n + (next ? -1 : 1)); toast.error("Couldn't save your like"); }
  };
  const save = async () => {
    if (!user) return needSignIn("save posts");
    const next = !saved; setSaved(next);
    try { await toggleSave({ data: { kind: "post", id: post.id, save: next } }); qc.invalidateQueries({ queryKey: ["grid"] }); }
    catch { setSaved(!next); }
  };
  const share = async () => {
    const url = `${window.location.origin}/p/${post.id}${post.creatorCode ? `?ref=${encodeURIComponent(post.creatorCode)}` : ""}`;
    try {
      if (navigator.share) { await navigator.share({ title: `ZANKYO post by @${post.username ?? post.name}`, url }); return; }
      await navigator.clipboard.writeText(url); toast.success("Link copied");
    } catch { /* cancelled */ }
  };
  const tap = () => {
    const now = Date.now();
    if (now - last.current < 280) { setHeart((h) => h + 1); if (!liked) void like(true); }
    last.current = now;
  };

  return (
    <article ref={card} className="zk-feed-card pb-5">
      <RepostedBy item={post} />
      <CreatorRow userId={post.creatorId} following={post.following} username={post.username} name={post.name} avatarUrl={post.avatarUrl} at={post.createdAt} verified={post.verified} member={post.member} />
      {post.sound && <button type="button" onClick={() => setSheet(true)} aria-label={`Sound by ${post.sound.by}: save or use it`} className="-mt-2 mb-1 flex min-h-9 max-w-full items-center gap-1.5 px-3 text-xs text-muted-foreground"><Music2 className="h-3.5 w-3.5 shrink-0" /><span className="truncate">Original sound by @{post.sound.by}</span></button>}
      {post.sound && <ClipAudio sound={post.sound} play={hear && mine && !sheet} onBlocked={() => useFeedSound.setState({ on: false })} />}
      {post.sound && <SoundSheet reelId={post.sound.reelId} open={sheet} onClose={() => setSheet(false)} />}
      <div className="relative overflow-hidden bg-muted sm:rounded-2xl" style={{ aspectRatio: `1 / ${ratio}` }} onClick={tap}>
        <div
          ref={strip}
          onScroll={(e) => setIdx(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}
          className="flex h-full snap-x snap-mandatory overflow-x-auto [scrollbar-width:none]"
        >
          {post.media.map((m, i) => (
            <div key={i} className="relative h-full w-full shrink-0 snap-center">
              {m.thumb && <img src={m.thumb} alt="" aria-hidden="true" className="absolute inset-0 h-full w-full scale-110 object-cover blur-xl" />}
              <img src={m.url} alt="" loading={eager && i === 0 ? "eager" : "lazy"} decoding="async" width={m.w || undefined} height={m.h || undefined} className="relative h-full w-full object-cover opacity-0 transition-opacity duration-300" onLoad={(e) => e.currentTarget.classList.remove("opacity-0")} />
            </div>
          ))}
        </div>
        {post.media.length > 1 && (
          <>
            <span className="absolute right-2 top-2 rounded-full bg-black/65 px-2.5 py-1 text-[11px] font-semibold text-white">{idx + 1}/{post.media.length}</span>
            <div className="pointer-events-none absolute inset-x-0 bottom-2 flex justify-center gap-1">
              {post.media.map((_, i) => <span key={i} className={`h-1.5 w-1.5 rounded-full ${i === idx ? "bg-accent" : "bg-white/60"}`} />)}
            </div>
          </>
        )}
        {post.sound && <button type="button" onClick={(e) => { e.stopPropagation(); useFeedSound.setState({ on: !hear, now: post.id }); }} aria-label={hear ? "Turn sound off" : "Turn sound on"} aria-pressed={hear} className="absolute bottom-2 right-2 grid h-11 w-11 place-items-center rounded-full bg-black/65 text-white">{hear ? <Volume2 className="h-5 w-5" /> : <VolumeX className="h-5 w-5" />}</button>}
        {heart > 0 && <Heart key={heart} className="zk-reel-heart pointer-events-none absolute left-1/2 top-1/2 h-24 w-24 -translate-x-1/2 -translate-y-1/2 fill-accent text-accent" />}
      </div>
      <div className="flex items-center gap-1 px-1.5 pt-1">
        <button onClick={() => like(!liked)} aria-label="Like" aria-pressed={liked} className="grid h-11 w-11 place-items-center"><Heart key={liked ? "on" : "off"} className={`h-7 w-7 ${liked ? "zk-pop fill-accent text-accent" : ""}`} /></button>
        <Link to="/p/$id" params={{ id: post.id }} aria-label="Comments" className="grid h-11 w-11 place-items-center"><MessageCircle className="h-7 w-7" /></Link>
        <RepostButton kind="post" item={post} />
        <button onClick={share} aria-label="Share" className="grid h-11 w-11 place-items-center"><Send className="h-7 w-7" /></button>
        <button onClick={save} aria-label="Save" aria-pressed={saved} className="ml-auto grid h-11 w-11 place-items-center"><Bookmark className={`h-7 w-7 ${saved ? "zk-pop fill-foreground" : ""}`} /></button>
      </div>
      <p className="px-3 text-sm font-semibold">{likes} {likes === 1 ? "like" : "likes"}</p>
      {post.caption && <Caption who={post.username ?? post.name} text={post.caption} />}
      {post.comments > 0 && <Link to="/p/$id" params={{ id: post.id }} className="block px-3 pt-1 text-sm text-muted-foreground">{post.comments === 1 ? "View 1 comment" : `View all ${post.comments} comments`}</Link>}
      <ShopChip products={post.products} code={post.creatorCode} />
    </article>
  );
});

/** Reel inside the photo feed: plays silently when on screen, tap to open full screen. */
export const ReelTileView = memo(function ReelTileView({ reel }: { reel: ReelTile }) {
  const { user } = useAuth();
  const [saved, setSaved] = useState(reel.saved);
  const [sound, setSound] = useState(false);
  const save = async () => {
    if (!user) return needSignIn("save reels");
    const next = !saved; setSaved(next);
    try { await toggleSave({ data: { kind: "reel", id: reel.id, save: next } }); } catch { setSaved(!next); toast.error("Couldn't save"); }
  };
  const box = useRef<HTMLDivElement>(null);
  const vid = useRef<HTMLVideoElement>(null);
  // A wide reel stays wide and a tall one stays tall: the card takes the shape of the video.
  const [shape, setShape] = useState(0.8);
  const [near, setNear] = useState(false);
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const el = box.current; if (!el) return;
    const io = new IntersectionObserver(([e]) => {
      if (e?.isIntersecting) setNear(true);
      setInView(!!e?.isIntersecting && e.intersectionRatio >= 0.5);
    }, { threshold: [0, 0.5, 0.8] });
    io.observe(el); return () => io.disconnect();
  }, []);
  useEffect(() => {
    const v = vid.current; if (!v || !near) return;
    if (inView) { v.muted = true; void v.play().catch(() => {}); } else v.pause();
  }, [inView, near]);
  return (
    <article ref={box} className="pb-5">
      <RepostedBy item={reel} />
      <CreatorRow userId={reel.creatorId} username={reel.username} name={reel.name} avatarUrl={reel.avatarUrl} at={reel.createdAt} verified={reel.verified} member={reel.member} />
      <Link to="/reels/$id" params={{ id: reel.id }} className="relative block max-h-[82svh] w-full overflow-hidden bg-ink sm:rounded-2xl" style={{ aspectRatio: shape }}>
        <FeedVideo vid={vid} near={near} inView={inView} src={reel.videoUrl} onShape={setShape} />
        <span className="zk-label absolute right-2 top-2 flex items-center gap-1 rounded-full bg-black/65 px-2.5 py-1 text-[9px] text-white"><Clapperboard className="h-3 w-3" /> Reel</span>
      </Link>
      <div className="flex items-center px-3 pt-2">
        <p className="text-sm font-semibold">{reel.likes} likes · {reel.views} views</p>
        <span className="ml-auto"><RepostButton kind="reel" item={reel} /></span>
        <button onClick={() => setSound(true)} aria-label="Sound: save or use it" className="grid h-11 w-11 place-items-center"><Music2 className="h-6 w-6" /></button>
        <button onClick={save} aria-label="Save reel" aria-pressed={saved} className="grid h-11 w-11 place-items-center"><Bookmark className={`h-7 w-7 ${saved ? "zk-pop fill-foreground" : ""}`} /></button>
      </div>
      <SoundSheet reelId={reel.id} open={sound} onClose={() => setSound(false)} />
      {reel.caption && <Caption who={reel.username ?? reel.name} text={reel.caption} />}
      <ShopChip products={reel.products} code={reel.creatorCode} />
    </article>
  );
});

function Caption({ who, text }: { who: string; text: string }) {
  const [open, setOpen] = useState(false);
  const long = text.length > 110 || text.includes("\n");
  return (
    <p className="whitespace-pre-line px-3 pt-0.5 text-sm leading-5">
      <b>{who}</b> <RichText text={open || !long ? text : `${text.slice(0, 110).split("\n")[0]!.replace(/[#@][^\s#@]*$/, "")}…`} />
      {long && !open && <button onClick={() => setOpen(true)} className="ml-1 text-muted-foreground">more</button>}
    </p>
  );
}
