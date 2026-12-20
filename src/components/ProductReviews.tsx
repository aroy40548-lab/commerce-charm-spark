import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Star, BadgeCheck, Loader2, ImagePlus, X, ArrowLeft, ChevronLeft, ChevronRight, ThumbsUp, MessageCircle, Pencil } from "lucide-react";
import { VerifiedTick } from "@/components/social/Verified";
import { toast } from "sonner";
import { deleteMyReview, deleteReviewReply, getProductReviews, getReviewEligibility, myReviewLikes, replyToReview, submitReview, toggleReviewLike, type PublicReview } from "@/lib/reviews.functions";
import { Link } from "@tanstack/react-router";
import { useAuth } from "@/hooks/useAuth";
import { MemberBadge } from "@/components/club/MemberBadge";

export function Stars({ value, size = 14 }: { value: number; size?: number }) {
  return (
    <span className="inline-flex" aria-label={`${value.toFixed(1)} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Star key={i} style={{ width: size, height: size }} className={i <= Math.round(value) ? "fill-accent text-accent" : "text-muted-foreground/40"} />
      ))}
    </span>
  );
}

const SORTS = { new: "Newest", helpful: "Most helpful", high: "Highest", low: "Lowest" } as const;

export function ProductReviews({ handle }: { handle: string }) {
  const fetchReviews = useServerFn(getProductReviews);
  const q = useQuery({ queryKey: ["reviews", handle], queryFn: () => fetchReviews({ data: { handle } }) });
  const signedIn = !!useAuth().user;
  const [open, setOpen] = useState(false);
  const [sort, setSort] = useState<keyof typeof SORTS>("new");
  const [star, setStar] = useState(0);
  const [onlyPics, setOnlyPics] = useState(false);
  const [room, setRoom] = useState(6);
  const [wall, setWall] = useState<number | null>(null);
  const likesFn = useServerFn(myReviewLikes);
  const ids = q.data?.reviews.map((r) => r.id) ?? [];
  const likesQ = useQuery({ queryKey: ["review-likes", handle, ids.length], enabled: signedIn && ids.length > 0, queryFn: () => likesFn({ data: { ids } }) });
  const liked = new Set(likesQ.data ?? []);
  useEffect(() => {
    if (!q.data || !window.location.hash.startsWith("#review-")) return;
    const id = window.location.hash.slice(1);
    if (!q.data.reviews.some((r) => `review-${r.id}` === id)) return;
    setRoom(200);
    const t = setTimeout(() => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "center" }), 60);
    return () => clearTimeout(t);
  }, [q.data]);

  const d = q.data, all = d?.reviews ?? [];
  const count = (n: number) => all.filter((r) => r.rating === n).length;
  const pics = all.flatMap((r) => r.pictures);
  const shown = all.filter((r) => (!star || r.rating === star) && (!onlyPics || r.pictures.length > 0));
  if (sort === "helpful") shown.sort((a, b) => b.likes - a.likes);
  if (sort === "high") shown.sort((a, b) => b.rating - a.rating);
  if (sort === "low") shown.sort((a, b) => a.rating - b.rating);
  const write = signedIn
    ? <button type="button" onClick={() => setOpen(true)} className="btn r">Write a review</button>
    : <Link to="/auth" search={{ next: `/product/${handle}#reviews` }} className="btn r">Sign in to review</Link>;
  const chip = (on: boolean) => `min-h-10 shrink-0 rounded-full px-4 text-sm font-semibold transition-[background-color,color,transform] active:scale-95 ${on ? "bg-foreground text-background" : "bg-foreground/7 hover:bg-foreground/12"}`;
  return (
    <section id="reviews" className="mt-14 scroll-mt-24 sm:mt-20">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h2 className="an zkr-h">Reviews</h2>
        {!open && !!d?.count && write}
      </div>

      {d && d.count > 0 && <div className="zkr-sum">
        <div className="zkr-avg"><b className="an">{d.average.toFixed(1)}</b><span><Stars value={d.average} size={22} /><small>{d.count} verified {d.count === 1 ? "review" : "reviews"}</small></span></div>
        <div className="zkr-bars">{[5, 4, 3, 2, 1].map((n, i) => <button key={n} type="button" disabled={!count(n)} aria-pressed={star === n} aria-label={`${n} stars: ${count(n)}`} onClick={() => { setStar(star === n ? 0 : n); setRoom(6); }}><span>{n}</span><i><em style={{ width: `${(count(n) / d.count) * 100}%`, animationDelay: `${i * 70}ms` }} /></i><small>{count(n)}</small></button>)}</div>
      </div>}

      {open && signedIn && <ReviewForm handle={handle} onClose={() => setOpen(false)} />}

      {pics.length > 0 && <div className="zkr-wall">{pics.slice(0, 12).map((p, i) => <button key={p} type="button" onClick={() => setWall(i)} aria-label={`Customer photo ${i + 1}`}><img src={p} alt="" loading="lazy" decoding="async" /></button>)}</div>}
      {wall !== null && <Lightbox pics={pics} start={wall} onClose={() => setWall(null)} />}

      {all.length > 1 && <div className="zkr-tools" role="group" aria-label="Sort and filter reviews">
        {(Object.keys(SORTS) as (keyof typeof SORTS)[]).map((k) => <button key={k} type="button" aria-pressed={sort === k} onClick={() => setSort(k)} className={chip(sort === k)}>{SORTS[k]}</button>)}
        {pics.length > 0 && <button type="button" aria-pressed={onlyPics} onClick={() => setOnlyPics(!onlyPics)} className={chip(onlyPics)}>With photos</button>}
        {star > 0 && <button type="button" onClick={() => setStar(0)} className={`${chip(true)} zkc-pop inline-flex items-center gap-1.5`}>{star} stars <X className="h-4 w-4" aria-label="Clear" /></button>}
      </div>}

      {q.isLoading && <Loader2 className="mt-6 h-5 w-5 animate-spin text-muted-foreground" />}
      {d && d.count === 0 && !open && <div className="zkr-none"><Stars value={0} size={30} /><p><b>No reviews yet</b><span>Got your order delivered? Be the first to show how it fits.</span></p>{write}</div>}
      {all.length > 0 && !shown.length && <p className="py-10 text-center text-muted-foreground">No reviews match this filter.</p>}
      <div className="zkr-list">
        {shown.slice(0, room).map((r) => <ReviewCard key={r.id} r={r} handle={handle} liked={liked.has(r.id)} onEdit={() => { setOpen(true); document.getElementById("reviews")?.scrollIntoView({ behavior: "smooth" }); }} />)}
      </div>
      {shown.length > room && <p className="mt-6 text-center"><button type="button" className="btn g" onClick={() => setRoom(room + 12)}>Show more reviews</button></p>}
    </section>
  );
}

function Lightbox({ pics, start, onClose }: { pics: string[]; start: number; onClose: () => void }) {
  const [i, setI] = useState(start);
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); if (e.key === "ArrowRight") setI((x) => Math.min(pics.length - 1, x + 1)); if (e.key === "ArrowLeft") setI((x) => Math.max(0, x - 1)); };
    window.addEventListener("keydown", k);
    document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", k); document.body.style.overflow = ""; };
  }, [pics.length, onClose]);
  let x0 = 0;
  return (
    <div role="dialog" aria-modal="true" className="fixed inset-0 z-[100] flex flex-col bg-background">
      <div className="flex items-center gap-3 border-b border-border px-3 py-2">
        <button onClick={onClose} aria-label="Back" className="grid h-11 w-11 place-items-center"><ArrowLeft className="h-5 w-5" /></button>
        <span className="text-sm text-muted-foreground">{i + 1} / {pics.length}</span>
      </div>
      <div className="relative flex flex-1 items-center justify-center overflow-hidden"
        onTouchStart={(e) => { x0 = e.touches[0]!.clientX; }}
        onTouchEnd={(e) => { const dx = e.changedTouches[0]!.clientX - x0; if (dx < -40) setI((x) => Math.min(pics.length - 1, x + 1)); if (dx > 40) setI((x) => Math.max(0, x - 1)); }}>
        <img src={pics[i]} alt="Customer photo" className="max-h-full max-w-full object-contain" />
        {i > 0 && <button onClick={() => setI(i - 1)} aria-label="Previous" className="absolute left-2 grid h-11 w-11 place-items-center rounded-full bg-background/80"><ChevronLeft className="h-5 w-5" /></button>}
        {i < pics.length - 1 && <button onClick={() => setI(i + 1)} aria-label="Next" className="absolute right-2 grid h-11 w-11 place-items-center rounded-full bg-background/80"><ChevronRight className="h-5 w-5" /></button>}
      </div>
      {pics.length > 1 && (
        <div className="flex justify-center gap-2 overflow-x-auto p-3">
          {pics.map((p, j) => <button key={p} onClick={() => setI(j)} className={`h-14 w-14 shrink-0 overflow-hidden rounded-md border-2 ${j === i ? "border-accent" : "border-transparent"}`}><img src={p} alt="" className="h-full w-full object-cover" /></button>)}
        </div>
      )}
    </div>
  );
}

function ReviewCard({ r, handle, liked, onEdit }: { r: PublicReview; handle: string; liked: boolean; onEdit: () => void }) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const likeFn = useServerFn(toggleReviewLike);
  const replyFn = useServerFn(replyToReview);
  const delReplyFn = useServerFn(deleteReviewReply);
  const [pic, setPic] = useState<number | null>(null);
  const [replying, setReplying] = useState(false);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const [more, setMore] = useState(false);
  const long = r.body.length > 420;
  const [like, setLike] = useState({ on: liked, n: r.likes });
  useEffect(() => setLike({ on: liked, n: r.likes }), [liked, r.likes]);
  const mine = user?.id === r.authorId;
  const refresh = () => qc.invalidateQueries({ queryKey: ["reviews", handle] });

  const toggle = async () => {
    if (!user) { toast.error("Sign in to like reviews"); return; }
    const on = !like.on;
    setLike({ on, n: like.n + (on ? 1 : -1) });
    try { await likeFn({ data: { id: r.id, like: on } }); qc.invalidateQueries({ queryKey: ["review-likes", handle] }); }
    catch { setLike({ on: !on, n: like.n }); }
  };
  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    setBusy(true);
    try { await replyFn({ data: { id: r.id, body: text } }); setText(""); setReplying(false); setShowAll(true); refresh(); }
    catch (err) { toast.error(err instanceof Error ? err.message : "Couldn't reply"); }
    finally { setBusy(false); }
  };
  const replies = showAll ? r.replies : r.replies.slice(0, 2);

  const name = r.username ?? r.name;
  return (
    <article id={`review-${r.id}`} className="zkr-card zkm-row scroll-mt-24">
      <header>
        <span className="zkr-av an" aria-hidden="true">{name.charAt(0).toUpperCase()}</span>
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-1 font-semibold">{r.username ? <Link to="/u/$username" params={{ username: r.username }} className="truncate hover:underline">@{r.username}</Link> : <span className="truncate">{r.name}</span>}{r.userVerified && <VerifiedTick className="h-4 w-4" />}<MemberBadge badge={r.userMember} className="h-4 w-4" /></p>
          <p className="flex items-center gap-1 text-xs text-muted-foreground"><BadgeCheck className="h-3.5 w-3.5" /> Verified buyer</p>
        </div>
        <div className="text-right"><Stars value={r.rating} size={16} /><p className="text-xs text-muted-foreground">{new Date(r.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}</p></div>
      </header>
      {r.title && <h3>{r.title}</h3>}
      {r.body && <p className={`zkr-body ${long && !more ? "line-clamp-5" : ""}`}>{r.body}</p>}
      {long && <button type="button" onClick={() => setMore(!more)} className="min-h-9 text-sm font-semibold underline underline-offset-4">{more ? "Show less" : "Read more"}</button>}
      {r.pictures.length > 0 && (
        <div className="zkr-pics" data-n={Math.min(3, r.pictures.length)}>
          {r.pictures.slice(0, 3).map((src, i) => (
            <button key={src} type="button" onClick={() => setPic(i)} aria-label={`Open photo ${i + 1}`}>
              <img src={src} alt="Customer photo" loading="lazy" decoding="async" />
              {i === 2 && r.pictures.length > 3 && <span>+{r.pictures.length - 3}</span>}
            </button>
          ))}
        </div>
      )}
      {pic !== null && <Lightbox pics={r.pictures} start={pic} onClose={() => setPic(null)} />}
      {r.reply && <div className="zkr-team"><b className="an">ZANKYO</b><p>{r.reply}</p></div>}
      <div className="zkr-act">
        <button type="button" onClick={toggle} aria-pressed={like.on}><ThumbsUp key={String(like.on)} className={`h-4 w-4 ${like.on ? "zk-pop fill-current" : ""}`} /> Helpful{like.n ? <b>{like.n}</b> : null}</button>
        {user ? <button type="button" onClick={() => setReplying(!replying)} aria-expanded={replying}><MessageCircle className="h-4 w-4" /> Reply</button>
          : <Link to="/auth" search={{ next: `/product/${handle}#review-${r.id}` }}><MessageCircle className="h-4 w-4" /> Reply</Link>}
        {mine && <button type="button" onClick={onEdit}><Pencil className="h-3.5 w-3.5" /> Edit</button>}
      </div>
      {r.replies.length > 0 && (
        <div className="mt-2 space-y-2 border-l-2 border-border pl-3">
          {replies.map((x) => (
            <div key={x.id} className="text-sm">
              {x.username ? <Link to="/u/$username" params={{ username: x.username }} className="font-semibold">@{x.username}</Link> : <b>{x.name}</b>}
              {x.verified && <VerifiedTick className="ml-1 h-3.5 w-3.5 align-[-2px]" />}<MemberBadge badge={x.member} className="ml-1 h-3.5 w-3.5 align-[-2px]" />
              <span className="ml-1.5 whitespace-pre-line break-words text-muted-foreground">{x.body}</span>
              {user?.id === x.userId && <button onClick={async () => { await delReplyFn({ data: { id: x.id } }); refresh(); }} className="ml-2 text-xs text-muted-foreground underline">Delete</button>}
            </div>
          ))}
          {r.replies.length > 2 && !showAll && <button onClick={() => setShowAll(true)} className="text-xs text-muted-foreground">View all {r.replies.length} replies</button>}
        </div>
      )}
      {replying && (
        <form onSubmit={send} className="mt-2 flex gap-2">
          <input autoFocus value={text} onChange={(e) => setText(e.target.value)} maxLength={500} placeholder="Write a reply…" className="min-h-10 flex-1 rounded-full border border-border bg-background px-4 text-sm" />
          <button disabled={busy || !text.trim()} className="zk-label rounded-full bg-foreground px-4 text-xs text-background disabled:opacity-50">{busy ? "…" : "Send"}</button>
        </form>
      )}
    </article>
  );
}

function toBase64(file: File) {
  return new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(",")[1] ?? "");
    r.onerror = reject;
    r.readAsDataURL(file);
  });
}

function ReviewForm({ handle, onClose }: { handle: string; onClose: () => void }) {
  const qc = useQueryClient();
  const checkFn = useServerFn(getReviewEligibility);
  const submitFn = useServerFn(submitReview);
  const deleteFn = useServerFn(deleteMyReview);
  const elig = useQuery({
    queryKey: ["review-eligibility", handle],
    queryFn: () => checkFn({ data: { handle } }),
  });
  const [rating, setRating] = useState(5);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  const [shots, setShots] = useState<string[]>([]);
  useEffect(() => { const u = files.map((f) => URL.createObjectURL(f)); setShots(u); return () => u.forEach((x) => URL.revokeObjectURL(x)); }, [files]);

  useEffect(() => {
    const ex = elig.data?.status === "eligible" ? elig.data.existing : null;
    if (ex) {
      setRating(ex.rating);
      setTitle(ex.title ?? "");
      setBody(ex.body);
    }
  }, [elig.data]);

  const addFiles = (list: FileList | null) => {
    const next = [...files];
    for (const f of Array.from(list ?? [])) {
      if (!["image/jpeg", "image/png", "image/webp"].includes(f.type)) { toast.error("Photos must be JPG, PNG or WebP"); continue; }
      if (f.size > 5 * 1024 * 1024) { toast.error("Each photo must be under 5MB"); continue; }
      if (next.length < 5) next.push(f);
    }
    setFiles(next);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const images = await Promise.all(files.map(async (f) => ({ type: f.type as "image/jpeg", base64: await toBase64(f) })));
      await submitFn({ data: { handle, rating, title, body, images } });
      toast.success("Thanks! Your review was posted.", { position: "top-center" });
      qc.invalidateQueries({ queryKey: ["reviews", handle] });
      onClose();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't post your review", { position: "top-center" });
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!confirm("Delete your review?")) return;
    setBusy(true);
    try {
      await deleteFn({ data: { handle } });
      toast.success("Review deleted", { position: "top-center" });
      qc.invalidateQueries({ queryKey: ["reviews", handle] });
      qc.invalidateQueries({ queryKey: ["review-eligibility", handle] });
      onClose();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't delete", { position: "top-center" });
    } finally {
      setBusy(false);
    }
  };

  const box = "mt-6 rounded-3xl border border-border p-4 sm:p-6";
  if (elig.isLoading) return <div className={box}><Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /></div>;
  if (elig.isError) {
    return (
      <div className={`${box} flex flex-wrap items-center justify-between gap-3`}>
        <p className="text-sm text-muted-foreground">{elig.error instanceof Error ? elig.error.message : "Couldn't check your orders, try again."}</p>
        <div className="flex items-center gap-1">
          <button onClick={() => elig.refetch()} className="zk-label min-h-11 rounded-full border border-foreground px-4 text-xs">Retry</button>
          <button onClick={onClose} aria-label="Close" className="grid h-11 w-11 place-items-center"><X className="h-4 w-4" /></button>
        </div>
      </div>
    );
  }
  const status = elig.data?.status;
  const existing = elig.data?.status === "eligible" ? elig.data.existing : null;
  if (status !== "eligible") {
    const msg =
      status === "not_purchased" ? "You can review this once your order is delivered." :
      "Reviews aren't available for this product right now.";
    return (
      <div className={`${box} flex items-center justify-between gap-3`}>
        <p className="text-sm text-muted-foreground">{msg}</p>
        <button onClick={onClose} aria-label="Close" className="grid h-11 w-11 place-items-center"><X className="h-4 w-4" /></button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="zkr-form zkm-row">
      <div className="flex items-start justify-between gap-3"><div><h3 className="an">{existing ? "Edit your review" : "How is it?"}</h3><p className="text-sm text-muted-foreground">Reviewing as {elig.data?.name}</p></div><button type="button" onClick={onClose} aria-label="Close" className="grid h-11 w-11 shrink-0 place-items-center rounded-full hover:bg-foreground/8"><X className="h-5 w-5" /></button></div>
      <div className="zkr-pick">
        <div role="radiogroup" aria-label="Your rating">{[1, 2, 3, 4, 5].map((i) => (
          <button type="button" role="radio" aria-checked={rating === i} key={i} onClick={() => setRating(i)} aria-label={`${i} stars`}><Star key={`${i}${i <= rating}`} style={{ animationDelay: `${i * 35}ms` }} className={i <= rating ? "zkc-pop fill-accent text-accent" : "text-muted-foreground/40"} /></button>
        ))}</div>
        <b key={rating} className="zkm-row" aria-hidden="true">{["", "Not for me", "Could be better", "It's okay", "Really good", "Love it"][rating]}</b>
      </div>
      <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={100} placeholder="Title (optional)" aria-label="Title" />
      <div className="relative"><textarea value={body} onChange={(e) => setBody(e.target.value)} required minLength={3} maxLength={2000} rows={4} placeholder="How's the fit, fabric, vibe?" aria-label="Your review" /><small className="absolute bottom-3 right-3 text-xs text-muted-foreground" aria-hidden="true">{body.length > 1600 ? 2000 - body.length : ""}</small></div>
      <div className="flex flex-wrap gap-2.5">
        {shots.map((src, i) => (
          <div key={src} className="zkc-pop relative">
            <img src={src} alt="" className="h-24 w-24 rounded-2xl object-cover" />
            <button type="button" onClick={() => setFiles(files.filter((_, j) => j !== i))} aria-label="Remove photo" className="absolute -right-2 -top-2 grid h-8 w-8 place-items-center rounded-full bg-foreground text-background"><X className="h-4 w-4" /></button>
          </div>
        ))}
        {files.length < 5 && (
          <label className="zkr-add"><ImagePlus className="h-6 w-6" /><span>{files.length ? `${files.length} of 5` : "Add photos"}</span>
            <input type="file" accept="image/jpeg,image/png,image/webp" multiple className="sr-only" onChange={(e) => { addFiles(e.target.files); e.target.value = ""; }} />
          </label>
        )}
      </div>
      {existing && files.length === 0 && <p className="text-sm text-muted-foreground">Adding new photos replaces your old ones.</p>}
      <div className="flex flex-wrap items-center gap-3">
        <button disabled={busy} className="btn r min-w-44 flex-1 sm:flex-none">{busy ? <Loader2 className="mx-auto h-4 w-4 animate-spin" /> : existing ? "Update review" : "Post review"}</button>
        {existing && <button type="button" onClick={remove} disabled={busy} className="min-h-11 px-2 text-sm text-destructive underline underline-offset-4">Delete my review</button>}
      </div>
    </form>
  );
}
