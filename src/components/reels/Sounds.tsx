import { useEffect, useRef, useState } from "react";
import { create } from "zustand";
import { Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Bookmark, Loader2, Music2, Pause, Play, Search } from "lucide-react";
import { toast } from "sonner";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { socialThemeClass, useSocialTheme } from "@/components/social/SocialChrome";
import { askToSignIn } from "@/components/social/stories";
import { useAuth } from "@/hooks/useAuth";
import { soundMatches, type SoundInfo } from "@/lib/reels";
import { getSound, listSounds, toggleSaveSound } from "@/lib/sounds.functions";

export type Clip = Pick<SoundInfo, "url" | "start" | "end">;

/** Keeps a sound inside its clip: older sounds are a cut out of a longer video. */
export function clipProps(s: Clip) {
  return {
    onLoadedMetadata: (e: React.SyntheticEvent<HTMLAudioElement>) => { if (s.start > 0) e.currentTarget.currentTime = s.start; },
    onTimeUpdate: (e: React.SyntheticEvent<HTMLAudioElement>) => { if (s.end != null && e.currentTarget.currentTime >= s.end) e.currentTarget.currentTime = s.start; },
    onEnded: (e: React.SyntheticEvent<HTMLAudioElement>) => { e.currentTarget.currentTime = s.start; void e.currentTarget.play().catch(() => undefined); },
  };
}

/**
 * Plays one chosen part in a loop while `play` is on. The file loads only when it is first needed.
 * A new part or a new item starts from the beginning of the part.
 */
export function ClipAudio({ sound, play, muted = false, onBlocked }: { sound: Clip; play: boolean; muted?: boolean; onBlocked?: () => void }) {
  const el = useRef<HTMLAudioElement>(null);
  const [armed, setArmed] = useState(play);
  const blocked = useRef(onBlocked);
  blocked.current = onBlocked;
  useEffect(() => { if (play) setArmed(true); }, [play]);
  useEffect(() => {
    const a = el.current;
    if (!a || !armed) return;
    const run = () => { if (play && !document.hidden) void a.play().catch((e: unknown) => { if (e instanceof DOMException && e.name === "NotAllowedError") blocked.current?.(); }); else a.pause(); };
    if (a.readyState > 0 && (a.currentTime < sound.start || (sound.end != null && a.currentTime >= sound.end))) a.currentTime = sound.start;
    run();
    document.addEventListener("visibilitychange", run);
    return () => { document.removeEventListener("visibilitychange", run); a.pause(); };
  }, [play, armed, sound.url, sound.start, sound.end]);
  if (!armed || !sound.url) return null;
  return <audio ref={el} src={sound.url} muted={muted} preload="auto" {...clipProps(sound)} />;
}

/** Sound in the photo feed: off until somebody turns it on, then only the post on screen plays. */
export const useFeedSound = create<{ on: boolean; now: string | null }>()(() => ({ on: false, now: null }));

/** Saves a sound to the account, or takes it out again. */
export function SaveSound({ sound, className = "" }: { sound: Pick<SoundInfo, "reelId" | "saved">; className?: string }) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [saved, setSaved] = useState(sound.saved);
  useEffect(() => setSaved(sound.saved), [sound.saved, sound.reelId]);
  const flip = async () => {
    if (!user) { askToSignIn("save sounds"); return; }
    const next = !saved;
    setSaved(next);
    try {
      await toggleSaveSound({ data: { id: sound.reelId, save: next } });
      void qc.invalidateQueries({ queryKey: ["sounds"] });
      void qc.invalidateQueries({ queryKey: ["sound", sound.reelId] });
      toast.success(next ? "Sound saved to your account" : "Sound removed");
    } catch (e) { setSaved(!next); toast.error(e instanceof Error ? e.message : "Couldn't save this sound"); }
  };
  return (
    <button type="button" onClick={() => void flip()} aria-label={saved ? "Remove saved sound" : "Save sound"} aria-pressed={saved} className={`grid h-11 w-11 shrink-0 place-items-center rounded-full ${className}`}>
      <Bookmark className={`h-5 w-5 ${saved ? "zk-pop fill-accent text-accent" : ""}`} />
    </button>
  );
}

/** One player for a list of sounds: starting one stops the other. */
function usePreview() {
  const el = useRef<HTMLAudioElement>(null);
  const [now, setNow] = useState<SoundInfo | null>(null);
  const play = (s: SoundInfo) => {
    if (now?.reelId === s.reelId) { el.current?.pause(); setNow(null); return; }
    setNow(s);
  };
  useEffect(() => { if (now) void el.current?.play().catch(() => setNow(null)); }, [now]);
  const player = now?.url ? <audio key={now.reelId} ref={el} src={now.url} preload="auto" {...clipProps(now)} /> : null;
  return { now: now?.reelId ?? null, play, stop: () => setNow(null), player };
}

function Row({ s, playing, onPlay, onUse }: { s: SoundInfo; playing: boolean; onPlay: () => void; onUse: () => void }) {
  return (
    <li className="flex items-center gap-2 border-b border-border py-2">
      <button type="button" onClick={onPlay} aria-label={playing ? "Stop" : `Play sound by ${s.by}`} className={`grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-xl ${playing ? "bg-accent text-accent-foreground" : "bg-muted"}`}>
        {playing ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5" />}
      </button>
      <button type="button" onClick={onUse} className="min-w-0 flex-1 px-1 py-1 text-left">
        <b className="block truncate text-sm">{s.caption || "Original sound"}</b>
        <span className="block truncate text-xs text-muted-foreground">@{s.by}{s.seconds > 0 ? `, ${Math.max(1, Math.round(s.seconds))}s` : ""}{s.uses > 0 ? `, used ${s.uses} ${s.uses === 1 ? "time" : "times"}` : ""}</span>
      </button>
      <SaveSound sound={s} />
      <button type="button" onClick={onUse} className="zk-label min-h-10 shrink-0 rounded-full bg-foreground px-4 text-[11px] text-background">Use</button>
    </li>
  );
}

const TABS = [["popular", "For you"], ["saved", "Saved"], ["mine", "My sounds"]] as const;
const EMPTY = {
  popular: "No sounds yet. The first reel with sound shows up here.",
  saved: "Nothing saved yet. Tap the bookmark on any sound, here or on a reel.",
  mine: "Post a reel with its own sound and you can use that sound again.",
};

/** Choose a sound for a reel, a story or a post: popular ones, the saved ones, or your own. */
export function SoundPicker({ open, onClose, onUse }: { open: boolean; onClose: () => void; onUse: (sound: SoundInfo) => void }) {
  const { theme } = useSocialTheme();
  const [tab, setTab] = useState<(typeof TABS)[number][0]>("popular");
  const [q, setQ] = useState("");
  const list = useQuery({ queryKey: ["sounds", tab], enabled: open, queryFn: () => listSounds({ data: { tab } }), staleTime: 60_000 });
  const preview = usePreview();
  const shown = (list.data ?? []).filter((s) => soundMatches(s, q));
  const close = () => { preview.stop(); onClose(); };
  return (
    <Sheet open={open} onOpenChange={(o) => !o && close()}>
      <SheetContent side="bottom" className={`zk-social ${socialThemeClass(theme)} mx-auto flex h-[82dvh] max-w-xl flex-col gap-0 rounded-t-3xl bg-background p-0 pb-[env(safe-area-inset-bottom)] text-foreground`}>
        <SheetHeader className="px-5 pb-3 pt-5 text-left">
          <SheetTitle className="zk-display text-3xl">Add a sound</SheetTitle>
          <SheetDescription className="text-sm text-muted-foreground">Every sound here comes from a ZANKYO reel.</SheetDescription>
        </SheetHeader>
        <div className="px-5">
          <label className="flex min-h-12 items-center gap-2 rounded-2xl border border-border bg-muted/30 px-4">
            <Search className="h-4 w-4 shrink-0" aria-hidden="true" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name or caption" aria-label="Search sounds" className="w-full bg-transparent text-base outline-none" />
          </label>
          <div role="tablist" className="mt-3 grid grid-cols-3 border-b border-border">
            {TABS.map(([k, n]) => <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => { preview.stop(); setTab(k); }} className={`min-h-11 border-b-2 text-sm font-semibold ${tab === k ? "border-accent" : "border-transparent text-muted-foreground"}`}>{n}</button>)}
          </div>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-5">
          {list.isLoading && <Loader2 className="mx-auto mt-10 h-6 w-6 animate-spin" />}
          {list.isError && <p className="mt-10 text-center text-sm text-muted-foreground">Couldn't load sounds. Close this and try again.</p>}
          {list.data && !shown.length && <p className="mx-auto mt-10 max-w-xs text-center text-sm text-muted-foreground">{q ? "Nothing matches that." : EMPTY[tab]}</p>}
          <ul>{shown.map((s) => <Row key={s.reelId} s={s} playing={preview.now === s.reelId} onPlay={() => preview.play(s)} onUse={() => { preview.stop(); onUse(s); }} />)}</ul>
        </div>
        {preview.player}
      </SheetContent>
    </Sheet>
  );
}

/** Opens from a reel or a post: listen, save to the account, or make a reel with it. */
export function SoundSheet({ reelId, open, onClose, preview = true }: { reelId: string; open: boolean; onClose: () => void; preview?: boolean }) {
  const { theme } = useSocialTheme();
  const sound = useQuery({ queryKey: ["sound", reelId], enabled: open, queryFn: () => getSound({ data: { id: reelId } }), staleTime: 5 * 60_000 });
  const player = usePreview();
  const s = sound.data;
  const close = () => { player.stop(); onClose(); };
  return (
    <Sheet open={open} onOpenChange={(o) => !o && close()}>
      <SheetContent side="bottom" className={`zk-social ${socialThemeClass(theme)} mx-auto max-w-xl rounded-t-3xl bg-background p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] text-foreground`}>
        <SheetHeader className="text-left">
          <SheetTitle className="zk-display text-3xl">Sound</SheetTitle>
          <SheetDescription className="sr-only">Save this sound or use it in your own reel</SheetDescription>
        </SheetHeader>
        {sound.isLoading ? <Loader2 className="mx-auto my-8 h-6 w-6 animate-spin" /> : !s ? <p className="my-6 text-sm text-muted-foreground">This sound isn't available any more.</p> : (
          <>
            <div className="mt-4 flex items-center gap-4">
              {preview ? (
                <button type="button" onClick={() => player.play(s)} aria-label={player.now ? "Stop" : "Play"} className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-accent text-accent-foreground">{player.now ? <Pause className="h-6 w-6" /> : <Play className="h-6 w-6" />}</button>
              ) : <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-accent text-accent-foreground"><Music2 className="h-6 w-6" /></span>}
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold">Original sound by @{s.by}</p>
                <p className="text-sm text-muted-foreground">{s.uses ? `Used ${s.uses} ${s.uses === 1 ? "time" : "times"}` : "Be the first to use it"}</p>
              </div>
              <SaveSound sound={s} className="border border-border" />
            </div>
            <Link to="/reels/studio" search={{ sound: s.reelId }} onClick={close} className="zk-label mt-5 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-accent text-xs text-accent-foreground"><Music2 className="h-4 w-4" /> Use this sound</Link>
          </>
        )}
        {player.player}
      </SheetContent>
    </Sheet>
  );
}
