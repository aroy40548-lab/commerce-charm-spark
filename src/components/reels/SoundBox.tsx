import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Music2, Pause, Play, X } from "lucide-react";
import { ClipAudio, SaveSound, SoundPicker, type Clip } from "@/components/reels/Sounds";
import { SOUND_MAX, cutSound, fitPart, type SoundInfo, type SoundPart } from "@/lib/reels";
import { getSound } from "@/lib/sounds.functions";

/** A sound with the part that will play. */
export interface Picked { sound: SoundInfo; start: number; seconds: number }

/** What goes to the server. */
export const partOf = (p: Picked | null): SoundPart | null => (p ? { id: p.sound.reelId, start: p.start, seconds: p.seconds } : null);
/** What a player needs. */
export const playing = (p: Picked | null): Clip | null => (p ? cutSound(p.sound, p) : null);

const LENGTHS = [5, 10, 15, 30, 45];
const time = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

/**
 * Add a sound, then choose which part plays and for how long. Used for reels, stories and posts.
 * `fits` is the length offered first; `quiet` keeps the preview off because the page already plays it.
 */
export function SoundBox({ value, onChange, startWith, fits, disabled, quiet = false, none, chosen }: {
  value: Picked | null; onChange: (v: Picked | null) => void; startWith?: string | undefined; fits: number; disabled: boolean; quiet?: boolean; none: string; chosen: string;
}) {
  const [picking, setPicking] = useState(false);
  const [hear, setHear] = useState(false);
  const use = (sound: SoundInfo) => { onChange({ sound, ...fitPart(sound.seconds, 0, fits || SOUND_MAX) }); setPicking(false); setHear(!quiet); };

  // "Use this sound" on a reel or post brings its sound along, once.
  const given = useQuery({ queryKey: ["sound", startWith], enabled: !!startWith, queryFn: () => getSound({ data: { id: startWith! } }), staleTime: 5 * 60_000 });
  const taken = useRef("");
  useEffect(() => {
    if (!startWith || !given.data || taken.current === startWith) return;
    taken.current = startWith;
    onChange({ sound: given.data, ...fitPart(given.data.seconds, 0, fits || SOUND_MAX) });
  }, [startWith, given.data, fits, onChange]);
  useEffect(() => { if (disabled || quiet) setHear(false); }, [disabled, quiet]);

  const length = value ? Math.min(SOUND_MAX, value.sound.seconds || SOUND_MAX) : 0;
  const set = (start: number, seconds: number) => { if (value) onChange({ ...value, ...fitPart(value.sound.seconds, start, seconds) }); };
  const offered = value ? [...LENGTHS.filter((n) => n < length - 0.5), length] : [];
  const clip = playing(value);
  return (
    <div className="rounded-2xl border border-border bg-muted/30 p-3">
      <div className="flex flex-wrap items-center gap-3">
        <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl ${value ? "bg-accent text-accent-foreground" : "bg-muted"}`}><Music2 className="h-5 w-5" /></span>
        <div className="min-w-[9rem] flex-1">
          <b className="block truncate text-sm">{value ? value.sound.caption || "Original sound" : "Sound"}</b>
          <span className="block text-xs text-muted-foreground" aria-live="polite">{value ? `By @${value.sound.by}. ${chosen}` : startWith && given.isLoading ? "Loading…" : startWith && given.data === null ? "That sound isn't available any more" : none}</span>
        </div>
        <span className="ml-auto flex items-center gap-1">
          {value && <SaveSound sound={value.sound} />}
          {value && <button type="button" disabled={disabled} onClick={() => { setHear(false); onChange(null); }} aria-label="Remove sound" className="grid h-11 w-11 shrink-0 place-items-center"><X className="h-4 w-4" /></button>}
          <button type="button" onClick={() => { setHear(false); setPicking(true); }} disabled={disabled} className="zk-label min-h-11 shrink-0 rounded-full bg-foreground px-4 text-[11px] text-background">{value ? "Change" : "Add sound"}</button>
        </span>
      </div>
      {value && clip && (
        <div className="mt-3 border-t border-border pt-3">
          <div className="flex items-center gap-3">
            {!quiet && <button type="button" onClick={() => setHear(!hear)} disabled={disabled} aria-label={hear ? "Stop the chosen part" : "Play the chosen part"} className={`grid h-11 w-11 shrink-0 place-items-center rounded-full ${hear ? "bg-accent text-accent-foreground" : "bg-muted"}`}>{hear ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5" />}</button>}
            {/* The whole sound is the bar, the red part is what plays. Dragging anywhere moves it. */}
            <div className="relative h-11 min-w-0 flex-1 overflow-hidden rounded-xl bg-muted focus-within:ring-2 focus-within:ring-accent" style={{ backgroundImage: "repeating-linear-gradient(90deg, color-mix(in oklab, currentColor 22%, transparent) 0 1px, transparent 1px 100%)", backgroundSize: `${100 / Math.max(1, Math.round(length))}% 40%`, backgroundPosition: "0 50%", backgroundRepeat: "repeat-x" }}>
              <i aria-hidden="true" className="absolute inset-y-0 rounded-xl bg-accent/80 shadow-[inset_0_0_0_2px_var(--accent)]" style={{ left: `${(value.start / length) * 100}%`, width: `${(value.seconds / length) * 100}%` }} />
              <input type="range" min={0} max={length} step={0.1} value={value.start + value.seconds / 2} disabled={disabled || value.seconds >= length} aria-label="Move the part that plays" aria-valuetext={`From ${time(value.start)} to ${time(value.start + value.seconds)}`} onChange={(e) => set(Number(e.target.value) - value.seconds / 2, value.seconds)} className="absolute inset-0 h-full w-full cursor-ew-resize opacity-0 disabled:cursor-default" />
            </div>
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-x-1.5 gap-y-2">
            <span className="mr-auto text-xs tabular-nums text-muted-foreground">{time(value.start)} to {time(value.start + value.seconds)}</span>
            <span role="group" aria-label="How long it plays" className="flex flex-wrap gap-1.5">
              {offered.map((n, i) => { const on = Math.abs(value.seconds - n) < 0.3; return <button key={n} type="button" disabled={disabled} aria-pressed={on} onClick={() => set(value.start, n)} className={`min-h-10 rounded-full px-3 text-xs font-semibold ${on ? "bg-foreground text-background" : "border border-border"}`}>{i === offered.length - 1 ? `Full, ${Math.round(n)}s` : `${n}s`}</button>; })}
            </span>
          </div>
          <ClipAudio sound={clip} play={hear && !quiet} onBlocked={() => setHear(false)} />
        </div>
      )}
      <SoundPicker open={picking} onClose={() => setPicking(false)} onUse={use} />
    </div>
  );
}
