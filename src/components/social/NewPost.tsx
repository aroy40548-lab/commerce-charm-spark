import { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { Images, Plus, Star, X } from "lucide-react";
import { toast } from "sonner";
import { TRYON_DRAFT_KEY } from "@/components/PhotoTryOnModal";
import { ProductPicker } from "@/components/ProductPicker";
import { CaptionBox, Dropzone, LIVE_MS, LiveMoment, ShareButton, Steps } from "@/components/social/Composer";
import { SoundBox, partOf, type Picked } from "@/components/reels/SoundBox";
import { supabase } from "@/integrations/supabase/client";
import { tagProblem } from "@/lib/hashtags";
import { MAX_POST_PHOTOS, compressImage, fitPhotos } from "@/lib/social";
import { createPostUploads, publishPost } from "@/lib/social.functions";

type Photo = { file: File; url: string };

export function NewPost({ tag }: { tag?: string | undefined }) {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [files, setFiles] = useState<Photo[]>([]);
  const [at, setAt] = useState(0);
  const [caption, setCaption] = useState(tag ? `#${tag} ` : "");
  const [productIds, setProductIds] = useState<string[]>([]);
  const [sound, setSound] = useState<Picked | null>(null);
  const [busy, setBusy] = useState("");
  const [progress, setProgress] = useState(0);
  const [live, setLive] = useState("");
  const shown = files[Math.min(at, files.length - 1)];

  // Prefill from AI try-on ("Post to ZANKYO Social").
  useEffect(() => {
    const raw = sessionStorage.getItem(TRYON_DRAFT_KEY);
    if (!raw) return;
    sessionStorage.removeItem(TRYON_DRAFT_KEY);
    try {
      const d = JSON.parse(raw) as { image: string; productId?: string; caption?: string };
      void fetch(d.image).then((r) => r.blob()).then((b) => {
        const file = new File([b], "zankyo-fit.png", { type: b.type || "image/png" });
        setFiles([{ file, url: URL.createObjectURL(file) }]);
      });
      if (d.productId) setProductIds([d.productId]);
      if (d.caption) setCaption(d.caption);
    } catch { /* ignore */ }
  }, []);

  const add = (list: File[]) => {
    const picked = list.filter((f) => f.type.startsWith("image/"));
    if (!picked.length) { toast.error("Choose photos for a post. Videos go in a reel or story."); return; }
    const { accept, dropped } = fitPhotos(files.length, picked.length);
    if (dropped) toast.error(`A post can have at most ${MAX_POST_PHOTOS} photos — ${dropped} not added.`);
    setAt(files.length ? Math.min(files.length, MAX_POST_PHOTOS - 1) : 0);
    setFiles((cur) => [...cur, ...picked.slice(0, accept).map((file) => ({ file, url: URL.createObjectURL(file) }))]);
  };
  const remove = (p: Photo) => { URL.revokeObjectURL(p.url); setFiles((cur) => cur.filter((x) => x !== p)); setAt((n) => Math.max(0, n - 1)); };
  const cover = (p: Photo) => { setFiles((cur) => [p, ...cur.filter((x) => x !== p)]); setAt(0); };

  const share = async () => {
    if (!files.length) return;
    const tooMany = tagProblem(caption);
    if (tooMany) { toast.error(tooMany); return; }
    try {
      setProgress(0.08); setBusy("Preparing photos…");
      const shrunk = await Promise.all(files.map(async ({ file }) => ({ main: await compressImage(file, 1440), thumb: await compressImage(file, 420, 0.75) })));
      setProgress(0.25); setBusy("Uploading…");
      const slots = await createPostUploads({ data: { count: shrunk.length } });
      let sent = 0;
      await Promise.all(shrunk.flatMap((s, i) => [
        supabase.storage.from("posts").uploadToSignedUrl(slots[i]!.path, slots[i]!.token, s.main.blob, { contentType: "image/webp" }),
        supabase.storage.from("posts").uploadToSignedUrl(slots[i]!.thumbPath, slots[i]!.thumbToken, s.thumb.blob, { contentType: "image/webp" }),
      ]).map(async (p) => {
        const { error } = await p;
        if (error) throw new Error("Upload failed — check your connection");
        sent++; setProgress(0.25 + (sent / (shrunk.length * 2)) * 0.6);
      }));
      setProgress(0.92); setBusy("Sharing…");
      const { id, sounding } = await publishPost({ data: { photos: shrunk.map((s, i) => ({ path: slots[i]!.path, thumbPath: slots[i]!.thumbPath, w: s.main.width, h: s.main.height })), caption, productIds, sound: partOf(sound) } });
      if (!sounding) toast.error("Posted, but without the sound. It isn't available right now.");
      void qc.invalidateQueries({ queryKey: ["social-feed"] });
      void qc.invalidateQueries({ queryKey: ["grid"] });
      setProgress(1); setLive("Posted");
      window.setTimeout(() => void navigate({ to: "/p/$id", params: { id } }), LIVE_MS);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't post");
      setBusy("");
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:gap-10">
      <div className="min-w-0">
        {!shown ? (
          <Dropzone icon={<Images />} title="Add your photos" hint={`Up to ${MAX_POST_PHOTOS}. The first one is the cover.`} accept="image/*" multiple onFiles={add} className="min-h-[58vh] lg:min-h-[430px]" />
        ) : (
          <>
            <div className="relative aspect-[4/5] overflow-hidden rounded-3xl bg-muted">
              <img key={shown.url} src={shown.url} alt={`Photo ${files.indexOf(shown) + 1} of ${files.length}`} className="zkc-photo h-full w-full object-cover" />
              <span className="zk-label absolute left-3 top-3 rounded-full bg-black/60 px-3 py-1.5 text-[10px] text-white backdrop-blur">{files.indexOf(shown) + 1} / {files.length}</span>
              <button type="button" onClick={() => remove(shown)} aria-label="Remove photo" className="absolute right-3 top-3 grid h-11 w-11 place-items-center rounded-full bg-black/60 text-white backdrop-blur transition-transform active:scale-90"><X className="h-5 w-5" /></button>
              {files[0] === shown
                ? <span className="zk-label absolute bottom-3 left-3 rounded-full bg-accent px-3 py-1.5 text-[10px] text-accent-foreground">Cover</span>
                : <button type="button" onClick={() => cover(shown)} className="zk-label absolute bottom-3 left-3 flex min-h-10 items-center gap-1.5 rounded-full bg-black/60 px-4 text-[10px] text-white backdrop-blur transition-transform active:scale-95"><Star className="h-3.5 w-3.5" /> Make cover</button>}
            </div>
            <div className="mobile-scroll-hint mt-3 flex gap-2 overflow-x-auto p-1">
              {files.map((f, i) => (
                <button key={f.url} type="button" onClick={() => setAt(i)} aria-label={`Show photo ${i + 1}`} aria-pressed={f === shown} className={`zkc-pop h-20 w-16 shrink-0 overflow-hidden rounded-xl transition-[transform,opacity,box-shadow] ${f === shown ? "shadow-[0_0_0_2px_var(--accent)]" : "opacity-60 hover:opacity-100"}`}>
                  <img src={f.url} alt="" className="h-full w-full object-cover" />
                </button>
              ))}
              {files.length < MAX_POST_PHOTOS && (
                <label className="grid h-20 w-16 shrink-0 cursor-pointer place-items-center rounded-xl border border-dashed border-border text-muted-foreground transition-colors focus-within:border-accent hover:border-accent hover:text-accent">
                  <Plus className="h-6 w-6" /><span className="sr-only">Add more photos</span>
                  <input type="file" accept="image/*" multiple className="sr-only" onChange={(e) => { add([...(e.target.files ?? [])]); e.target.value = ""; }} />
                </label>
              )}
            </div>
          </>
        )}
      </div>
      <div className="min-w-0 space-y-5">
        <Steps steps={[["Photos", files.length > 0], ["Sound", !!sound], ["Caption", !!caption.trim()], ["Tag", productIds.length > 0]]} />
        <SoundBox value={sound} onChange={setSound} fits={30} disabled={!!busy} none="Add a sound to your photos" chosen="Loops while the post is on screen" />
        <CaptionBox value={caption} onChange={setCaption} max={2200} placeholder="Write a caption… add # to be found" label="Caption" tags />
        <ProductPicker value={productIds} onChange={setProductIds} />
        <ShareButton busy={busy} progress={progress} disabled={!files.length} onClick={() => void share()}>Share post</ShareButton>
      </div>
      <LiveMoment text={live} />
    </div>
  );
}
