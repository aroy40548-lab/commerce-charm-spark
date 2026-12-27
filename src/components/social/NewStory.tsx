import { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { Camera, X } from "lucide-react";
import { toast } from "sonner";
import { ProductPicker } from "@/components/ProductPicker";
import { CaptionBox, Dropzone, LIVE_MS, LiveMoment, ShareButton, Steps } from "@/components/social/Composer";
import { SoundBox, partOf, type Picked } from "@/components/reels/SoundBox";
import { supabase } from "@/integrations/supabase/client";
import { readVideoDuration } from "@/lib/reels";
import { compressImage } from "@/lib/social";
import { MAX_SOURCE_BYTES, megabytes, shrinkVideo } from "@/lib/videoCompress";
import { STORY_CAPTION, STORY_MAX_BYTES, STORY_MAX_SECONDS, STORY_PHOTO_SECONDS } from "@/lib/stories";
import { createStoryUpload, publishStory } from "@/lib/stories.functions";

const VIDEO = ["video/mp4", "video/quicktime", "video/webm"] as const;

export function NewStory() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [pick, setPick] = useState<{ file: File; url: string; video: boolean; seconds: number } | null>(null);
  const [caption, setCaption] = useState("");
  const [sound, setSound] = useState<Picked | null>(null);
  const [productIds, setProductIds] = useState<string[]>([]);
  const [busy, setBusy] = useState("");
  const [progress, setProgress] = useState(0);
  const [live, setLive] = useState("");
  useEffect(() => () => { if (pick) URL.revokeObjectURL(pick.url); }, [pick]);

  const choose = async (file: File | undefined) => {
    if (!file) return;
    const video = file.type.startsWith("video/");
    if (!video && !file.type.startsWith("image/")) { toast.error("Choose a photo or a video"); return; }
    let seconds = STORY_PHOTO_SECONDS;
    if (video) {
      if (!(VIDEO as readonly string[]).includes(file.type)) { toast.error("Use an MP4, MOV or WebM video"); return; }
      if (file.size > MAX_SOURCE_BYTES) { toast.error(`Video is too large (max ${megabytes(MAX_SOURCE_BYTES)})`); return; }
      try { seconds = await readVideoDuration(file); } catch { toast.error("Couldn't read this video. Try an MP4."); return; }
      if (seconds > STORY_MAX_SECONDS + 0.5) { toast.error(`Stories can be up to ${STORY_MAX_SECONDS} seconds`); return; }
    }
    setPick({ file, url: URL.createObjectURL(file), video, seconds });
  };
  const share = async () => {
    if (!pick) return;
    try {
      setProgress(0.1); setBusy("Preparing…");
      const small = pick.video ? await shrinkVideo(pick.file, { start: 0, end: pick.seconds, onProgress: (p) => { setProgress(0.1 + p * 0.4); setBusy(`Making it smaller… ${Math.round(p * 100)}%`); } }) : null;
      const blob: Blob = pick.video ? small?.video ?? pick.file : (await compressImage(pick.file, 1920, 0.85)).blob;
      const type = (pick.video ? small?.type ?? pick.file.type : "image/webp") as "image/webp" | (typeof VIDEO)[number];
      if (blob.size > STORY_MAX_BYTES) throw new Error("This browser can't make the video smaller. Try Chrome, or a video under 50 MB.");
      setProgress(0.55); setBusy("Uploading…");
      const slot = await createStoryUpload({ data: { type, size: blob.size } });
      const { error } = await supabase.storage.from(pick.video ? "reels" : "posts").uploadToSignedUrl(slot.path, slot.token, blob, { contentType: type });
      if (error) throw new Error("Upload failed. Check your connection.");
      setProgress(0.88); setBusy("Sharing…");
      const done = await publishStory({ data: { kind: pick.video ? "video" : "photo", path: slot.path, caption, duration: pick.seconds, productIds, sound: partOf(sound) } });
      if (!done.sounding) toast.error("Shared, but without the sound. It isn't available right now.");
      await qc.invalidateQueries({ queryKey: ["stories"] });
      setProgress(1); setLive("Story is live");
      window.setTimeout(() => void navigate({ to: "/social" }), LIVE_MS);
    } catch (e) { toast.error(e instanceof Error ? e.message : "Couldn't share your story"); setBusy(""); }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,360px)_minmax(0,1fr)] lg:gap-12">
      <div className="relative mx-auto w-full max-w-[300px] lg:max-w-none">
        {pick ? (
          <div className="relative aspect-[9/16] overflow-hidden rounded-[2rem] bg-ink shadow-[0_30px_80px_-30px_var(--accent)]">
            {pick.video ? <video src={pick.url} autoPlay muted loop playsInline className="zkc-photo h-full w-full object-contain" /> : <img src={pick.url} alt="Your story" className="zkc-photo h-full w-full object-contain" />}
            <span aria-hidden="true" className="absolute inset-x-3 top-3 h-1 overflow-hidden rounded-full bg-white/30"><i key={pick.url} className="zkc-play block h-full rounded-full bg-white" style={{ animationDuration: `${Math.max(1, pick.video ? pick.seconds : sound?.seconds ?? pick.seconds)}s` }} /></span>
            {caption && <p className="absolute inset-x-3 bottom-5 mx-auto w-fit max-w-[calc(100%-1.5rem)] whitespace-pre-line break-words rounded-xl bg-black/55 px-3 py-2 text-center text-sm font-medium text-white">{caption}</p>}
            <button type="button" onClick={() => setPick(null)} aria-label="Choose another" className="absolute right-3 top-6 grid h-11 w-11 place-items-center rounded-full bg-black/60 text-white backdrop-blur transition-transform active:scale-90"><X className="h-5 w-5" /></button>
          </div>
        ) : (
          <Dropzone icon={<Camera />} title="Photo or video" hint={`Video up to ${STORY_MAX_SECONDS} seconds`} accept="image/*,video/mp4,video/quicktime,video/webm" onFiles={(f) => void choose(f[0])} className="aspect-[9/16] !rounded-[2rem] lg:aspect-[3/4]" />
        )}
      </div>
      <div className="min-w-0 space-y-5">
        <Steps steps={[["Media", !!pick], ["Sound", !!sound], ["Text", !!caption.trim()], ["Tag", productIds.length > 0]]} />
        <SoundBox value={sound} onChange={setSound} fits={pick?.video ? pick.seconds : 15} disabled={!!busy} none={pick?.video ? "Your video keeps its own sound" : "Add a sound to your photo"} chosen={pick?.video ? "Your video's own sound is off" : "Plays while the story is open"} />
        <CaptionBox value={caption} onChange={setCaption} max={STORY_CAPTION} rows={2} placeholder="Add text to your story" label="Story text" />
        <ProductPicker value={productIds} onChange={setProductIds} />
        <ShareButton busy={busy} progress={progress} disabled={!pick} onClick={() => void share()}>Share to story</ShareButton>
      </div>
      <LiveMoment text={live} />
    </div>
  );
}
