import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Eye, Film, Loader2, Share2, ThumbsUp, Trash2, X, MessageCircle } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { SignInPanel } from "@/components/SignInPanel";
import { useAuth } from "@/hooks/useAuth";
import { useMyProfile } from "@/components/ProfileEditor";
import { useProducts } from "@/hooks/useProducts";
import { ProductPicker } from "@/components/ProductPicker";
import { CaptionBox, ComposerHead, Dropzone, LIVE_MS, LiveMoment, ShareButton, Steps } from "@/components/social/Composer";
import { formatMoney } from "@/lib/catalog";
import { MAX_REEL_BYTES, MAX_REEL_SECONDS, REEL_TYPES, readVideoDuration, reelLengthOk, reelLink } from "@/lib/reels";
import { tagProblem } from "@/lib/hashtags";
import { createReelUpload, deleteMyReel, getReelSound, listMyReels, publishReel, updateMyReel } from "@/lib/reels.functions";
import { VideoTrimmer } from "@/components/reels/VideoTrimmer";
import { z } from "zod";

export const Route = createFileRoute("/reels/studio")({
  ssr: false,
  validateSearch: (s) => z.object({ sound: z.string().uuid().optional(), tag: z.string().max(30).regex(/^[\p{L}\p{N}\p{M}_]{2,30}$/u).optional().catch(undefined) }).parse(s),
  head: () => ({
    meta: [
      { title: "Reel studio — post your ZANKYO fit" },
      { name: "description", content: "Upload a ZANKYO reel under 59 seconds, tag the products and earn when people buy." },
      { property: "og:title", content: "ZANKYO Reel studio" },
      { property: "og:description", content: "Post your ZANKYO fit and earn on every sale." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Studio,
});

function Studio() {
  const { user, loading } = useAuth();
  return (
    <div className="mx-auto w-full max-w-5xl px-4 pb-24 pt-6 lg:pt-10">
      <ComposerHead kind="reel" />
      <div>
        {loading ? <Loader2 className="h-5 w-5 animate-spin" /> : !user ? (
          <div className="zkc-in mx-auto max-w-md rounded-3xl border border-border p-5"><p className="mb-4 text-sm font-semibold">Sign in to post reels</p><SignInPanel /></div>
        ) : (
          <>
            <div className="zkc-in"><Uploader /></div>
            <MyReels />
            <MyProfileLink />
          </>
        )}
      </div>
    </div>
  );
}

function Uploader() {
  const { sound: soundId, tag } = Route.useSearch();
  const qc = useQueryClient();
  const [file, setFile] = useState<File | null>(null);
  const [duration, setDuration] = useState(0);
  const [preview, setPreview] = useState<string | null>(null);
  const [caption, setCaption] = useState(tag ? `#${tag} ` : "");
  const [productIds, setProductIds] = useState<string[]>([]);
  const [busy, setBusy] = useState("");
  const [progress, setProgress] = useState(0);
  const [live, setLive] = useState("");
  const [trim, setTrim] = useState<[number, number]>([0, 0]);
  const navigate = Route.useNavigate();
  const sound = useQuery({ queryKey: ["reel-sound", soundId], enabled: !!soundId, queryFn: () => getReelSound({ data: { id: soundId! } }) });
  const clip = Math.max(0, trim[1] - trim[0]);

  const pick = async (f: File | undefined) => {
    if (!f) return;
    if (!(REEL_TYPES as readonly string[]).includes(f.type)) { toast.error("Use an MP4, MOV or WebM video"); return; }
    if (f.size > MAX_REEL_BYTES) { toast.error("Video is too large (max 50MB)"); return; }
    try {
      const d = await readVideoDuration(f);
      if (!Number.isFinite(d) || d <= 0 || d > 600) { toast.error("Video must be under 10 minutes — you'll trim it to 59s"); return; }
      setDuration(d);
      setTrim([0, Math.min(d, MAX_REEL_SECONDS)]);
      setFile(f);
      setPreview(URL.createObjectURL(f));
    } catch {
      toast.error("Couldn't read this video. Try an MP4.");
    }
  };

  const publish = async () => {
    if (!file) return;
    if (!reelLengthOk(clip)) { toast.error(`Trim your clip to ${MAX_REEL_SECONDS} seconds or less`); return; }
    const tooMany = tagProblem(caption);
    if (tooMany) { toast.error(tooMany); return; }
    setProgress(0.15); setBusy("Uploading…");
    try {
      const { path, token } = await createReelUpload({ data: { type: file.type as (typeof REEL_TYPES)[number], size: file.size, duration: clip } });
      const { error } = await supabase.storage.from("reels").uploadToSignedUrl(path, token, file, { contentType: file.type });
      if (error) throw new Error("Upload failed — check your connection");
      setProgress(0.88); setBusy("Publishing…");
      await publishReel({ data: { path, caption, duration: clip, productIds, trimStart: trim[0], trimEnd: trim[1] < duration - 0.1 ? trim[1] : null, soundReelId: sound.data?.reelId ?? null } });
      if (soundId) void navigate({ search: {} });
      setProgress(1); setLive("Reel is live");
      window.setTimeout(() => setLive(""), LIVE_MS + 300);
      setFile(null); setPreview(null); setCaption(""); setProductIds([]);
      qc.invalidateQueries({ queryKey: ["my-reels"] });
      qc.invalidateQueries({ queryKey: ["reels"] });
      qc.invalidateQueries({ queryKey: ["my-affiliate"] });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't publish");
    } finally {
      setBusy("");
    }
  };

  return (
    <section>
      {soundId && (
        <div className="mb-4 flex items-center justify-between gap-2 rounded-2xl border border-accent/50 bg-accent/10 px-4 py-2 text-sm">
          <span className="truncate">{sound.isLoading ? "Loading sound…" : sound.data ? `🎵 Using sound by @${sound.data.by}` : "This sound isn't available"}</span>
          <button type="button" onClick={() => void navigate({ search: {} })} aria-label="Remove sound" className="grid h-10 w-10 place-items-center"><X className="h-4 w-4" /></button>
        </div>
      )}
      <div className="grid gap-6 lg:grid-cols-[minmax(0,360px)_minmax(0,1fr)] lg:gap-12">
        <div className="mx-auto w-full max-w-[300px] lg:max-w-none">
          {!file || !preview ? (
            <Dropzone icon={<Film />} title="Add your video" hint={`Max 50 MB. You trim it to ${MAX_REEL_SECONDS} seconds next.`} accept="video/mp4,video/quicktime,video/webm" onFiles={(f) => void pick(f[0])} className="aspect-[9/16] !rounded-[2rem] lg:aspect-[3/4]" />
          ) : (
            <div className="zkc-photo overflow-hidden rounded-[2rem]">
              <VideoTrimmer src={preview} duration={duration} max={MAX_REEL_SECONDS} value={trim} onChange={setTrim} soundUrl={sound.data?.url || null} />
              <div className="mt-1 flex items-center justify-between gap-3 pb-1 text-xs text-muted-foreground">
                <span>Clip {clip.toFixed(1)}s · {(file.size / 1024 / 1024).toFixed(1)} MB</span>
                <button type="button" onClick={() => { setFile(null); setPreview(null); }} className="min-h-10 underline">Choose another</button>
              </div>
            </div>
          )}
        </div>
        <div className="min-w-0 space-y-5">
          <Steps steps={[["Video", !!file], ["Caption", !!caption.trim()], ["Tag", productIds.length > 0]]} />
          <CaptionBox value={caption} onChange={setCaption} max={300} placeholder="Write a caption… add # to be found" label="Caption" tags />
          <ProductPicker value={productIds} onChange={setProductIds} />
          <ShareButton busy={busy} progress={progress} disabled={!file} onClick={() => void publish()}>Publish reel</ShareButton>
        </div>
      </div>
      <LiveMoment text={live} />
    </section>
  );
}

function MyReels() {
  const qc = useQueryClient();
  const mine = useQuery({ queryKey: ["my-reels"], queryFn: () => listMyReels() });
  const [editing, setEditing] = useState<{ id: string; caption: string; productIds: string[] } | null>(null);

  const remove = async (id: string) => {
    if (!confirm("Delete this reel?")) return;
    await deleteMyReel({ data: { id } });
    qc.invalidateQueries({ queryKey: ["my-reels"] });
  };
  const save = async () => {
    if (!editing) return;
    try { await updateMyReel({ data: editing }); } catch (e) { toast.error(e instanceof Error ? e.message : "Couldn't save"); return; }
    setEditing(null);
    toast.success("Saved");
    qc.invalidateQueries({ queryKey: ["my-reels"] });
  };
  const share = async (id: string, code: string | null) => {
    const link = reelLink(window.location.origin, id, code);
    try { if (navigator.share) await navigator.share({ url: link }); else { await navigator.clipboard.writeText(link); toast.success("Link copied"); } } catch { /* cancelled */ }
  };

  return (
    <section className="mt-12">
      <p className="zk-label text-[11px] text-muted-foreground">My reels</p>
      {mine.isLoading && <Loader2 className="mt-3 h-5 w-5 animate-spin" />}
      {mine.data?.length === 0 && <p className="mt-3 text-sm text-muted-foreground">You haven't posted any reels yet.</p>}
      <ul className="mt-3 space-y-3">
        {mine.data?.map((r) => (
          <li key={r.id} className="zks-row rounded-2xl border border-border p-3">
            <div className="flex gap-3">
              <video src={r.videoUrl} muted playsInline preload="metadata" className="aspect-[9/16] w-20 shrink-0 rounded-xl bg-ink object-cover" />
              <div className="min-w-0 flex-1">
                <p className="line-clamp-2 text-sm">{r.caption || <span className="text-muted-foreground">No caption</span>}</p>
                {r.hidden && <p className="mt-1 text-xs text-destructive">Hidden by ZANKYO</p>}
                <p className="mt-1 flex flex-wrap gap-3 text-xs text-muted-foreground">
                  <span className="inline-flex items-center gap-1"><Eye className="h-3 w-3" />{r.views}</span>
                  <span className="inline-flex items-center gap-1"><ThumbsUp className="h-3 w-3" />{r.likes}</span>
                  <span className="inline-flex items-center gap-1"><MessageCircle className="h-3 w-3" />{r.comments}</span>
                  <span>Earned {formatMoney(r.earned)}</span>
                </p>
                <p className="mt-1 truncate text-xs text-muted-foreground">{r.products.map((p) => p.title).join(", ") || "No products tagged"}</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <button onClick={() => share(r.id, r.creatorCode)} className="zk-label inline-flex min-h-9 items-center gap-1 rounded-full border border-border px-3 text-[10px]"><Share2 className="h-3 w-3" /> Share</button>
                  <button onClick={() => setEditing({ id: r.id, caption: r.caption, productIds: r.products.map((p) => p.id) })} className="zk-label min-h-9 rounded-full border border-border px-3 text-[10px]">Edit</button>
                  <button onClick={() => remove(r.id)} aria-label="Delete reel" className="grid h-9 w-9 place-items-center rounded-full border border-border text-destructive"><Trash2 className="h-4 w-4" /></button>
                </div>
              </div>
            </div>
            {editing?.id === r.id && (
              <div className="mt-3 space-y-3 border-t border-border pt-3">
                <CaptionBox value={editing.caption} onChange={(caption) => setEditing({ ...editing, caption })} max={300} rows={2} placeholder="Write a caption…" label="Caption" tags />
                <ProductPicker value={editing.productIds} onChange={(productIds) => setEditing({ ...editing, productIds })} />
                <div className="flex gap-2">
                  <button onClick={save} className="zk-label min-h-10 rounded-full bg-foreground px-5 text-[11px] text-background">Save</button>
                  <button onClick={() => setEditing(null)} className="zk-label min-h-10 rounded-full border border-border px-5 text-[11px]">Cancel</button>
                </div>
              </div>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

function MyProfileLink() {
  const me = useMyProfile();
  if (!me.data?.username) return null;
  return (
    <Link to="/u/$username" params={{ username: me.data.username }} className="zk-label mt-6 inline-flex min-h-11 items-center gap-2 rounded-full border border-border px-5 text-xs hover:border-accent">
      My profile · @{me.data.username}
    </Link>
  );
}
