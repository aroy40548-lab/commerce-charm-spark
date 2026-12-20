import { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { Camera, X } from "lucide-react";
import { toast } from "sonner";
import { ProductPicker } from "@/components/ProductPicker";
import { SlashLoader } from "@/components/zk/Flair";
import { supabase } from "@/integrations/supabase/client";
import { readVideoDuration } from "@/lib/reels";
import { compressImage } from "@/lib/social";
import { STORY_CAPTION, STORY_MAX_BYTES, STORY_MAX_SECONDS, STORY_PHOTO_SECONDS } from "@/lib/stories";
import { createStoryUpload, publishStory } from "@/lib/stories.functions";

const VIDEO = ["video/mp4", "video/quicktime", "video/webm"] as const;

export function NewStory() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [pick, setPick] = useState<{ file: File; url: string; video: boolean; seconds: number } | null>(null);
  const [caption, setCaption] = useState("");
  const [productIds, setProductIds] = useState<string[]>([]);
  const [busy, setBusy] = useState("");
  useEffect(() => () => { if (pick) URL.revokeObjectURL(pick.url); }, [pick]);

  const choose = async (file: File | undefined) => {
    if (!file) return;
    const video = file.type.startsWith("video/");
    if (!video && !file.type.startsWith("image/")) { toast.error("Choose a photo or a video"); return; }
    let seconds = STORY_PHOTO_SECONDS;
    if (video) {
      if (!(VIDEO as readonly string[]).includes(file.type)) { toast.error("Use an MP4, MOV or WebM video"); return; }
      if (file.size > STORY_MAX_BYTES) { toast.error("Video is too large (max 50 MB)"); return; }
      try { seconds = await readVideoDuration(file); } catch { toast.error("Couldn't read this video. Try an MP4."); return; }
      if (seconds > STORY_MAX_SECONDS + 0.5) { toast.error(`Stories can be up to ${STORY_MAX_SECONDS} seconds`); return; }
    }
    setPick({ file, url: URL.createObjectURL(file), video, seconds });
  };
  const share = async () => {
    if (!pick) return;
    try {
      setBusy("Preparing…");
      const blob: Blob = pick.video ? pick.file : (await compressImage(pick.file, 1920, 0.85)).blob;
      const type = (pick.video ? pick.file.type : "image/webp") as "image/webp" | (typeof VIDEO)[number];
      setBusy("Uploading…");
      const slot = await createStoryUpload({ data: { type, size: blob.size } });
      const { error } = await supabase.storage.from(pick.video ? "reels" : "posts").uploadToSignedUrl(slot.path, slot.token, blob, { contentType: type });
      if (error) throw new Error("Upload failed. Check your connection.");
      setBusy("Sharing…");
      await publishStory({ data: { kind: pick.video ? "video" : "photo", path: slot.path, caption, duration: pick.seconds, productIds } });
      await qc.invalidateQueries({ queryKey: ["stories"] });
      toast.success("Your story is live for 24 hours");
      void navigate({ to: "/social" });
    } catch (e) { toast.error(e instanceof Error ? e.message : "Couldn't share your story"); }
    finally { setBusy(""); }
  };

  return (
    <div className="grid gap-5 sm:grid-cols-[minmax(0,280px)_minmax(0,1fr)]">
      <div className="relative mx-auto aspect-[9/16] w-full max-w-[280px] overflow-hidden rounded-3xl bg-ink">
        {pick ? (
          <>
            {pick.video ? <video src={pick.url} autoPlay muted loop playsInline className="h-full w-full object-contain" /> : <img src={pick.url} alt="Your story" className="h-full w-full object-contain" />}
            {caption && <p className="absolute inset-x-3 bottom-4 mx-auto w-fit max-w-[calc(100%-1.5rem)] whitespace-pre-line break-words rounded-xl bg-black/55 px-3 py-2 text-center text-sm font-medium text-white">{caption}</p>}
            <button type="button" onClick={() => setPick(null)} aria-label="Choose another" className="absolute right-2 top-2 grid h-11 w-11 place-items-center rounded-full bg-black/60 text-white"><X className="h-5 w-5" /></button>
          </>
        ) : (
          <label className="grid h-full cursor-pointer place-items-center p-6 text-center text-white">
            <span><Camera className="mx-auto h-9 w-9" strokeWidth={1.5} /><b className="mt-3 block text-base">Choose a photo or video</b><span className="mt-1 block text-sm text-white/70">Video up to {STORY_MAX_SECONDS} seconds, 50 MB</span></span>
            <input type="file" accept="image/*,video/mp4,video/quicktime,video/webm" className="sr-only" onChange={(e) => { void choose(e.target.files?.[0]); e.target.value = ""; }} />
          </label>
        )}
      </div>
      <div className="min-w-0 space-y-4">
        <textarea value={caption} onChange={(e) => setCaption(e.target.value)} maxLength={STORY_CAPTION} rows={2} placeholder="Add text to your story" aria-label="Story text" className="w-full rounded-xl border border-border bg-background p-3 text-base sm:text-sm" />
        <ProductPicker value={productIds} onChange={setProductIds} />
        <button type="button" onClick={() => void share()} disabled={!pick || !!busy} className="zk-label flex min-h-12 w-full items-center justify-center gap-3 rounded-full bg-accent text-xs text-accent-foreground disabled:opacity-40">{busy ? <><SlashLoader /> {busy}</> : "Share to story"}</button>
      </div>
    </div>
  );
}
