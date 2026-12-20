import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Link } from "@tanstack/react-router";
import { Check, CircleDashed, Clapperboard, ImagePlus } from "lucide-react";
import { TagSuggest } from "@/components/social/Hashtags";
import { SlashLoader } from "@/components/zk/Flair";
import { useFeatures } from "@/hooks/useFeatures";
import { insertTag, tagAtCursor } from "@/lib/hashtags";

/** Shared parts of the three upload screens (post, story, reel), so they look and move the same. */
export type CreateKind = "post" | "story" | "reel";

const HEAD: Record<CreateKind, [string, string, string]> = {
  post: ["Drop your", "fit", "Up to 10 photos. Tag the pieces and earn when someone buys through you."],
  story: ["24 hours", "only", "One photo or video. It disappears after a day."],
  reel: ["Roll the", "tape", "Up to 59 seconds. Tag the pieces and earn when someone buys through you."],
};

export function ComposerHead({ kind }: { kind: CreateKind }) {
  const reels = useFeatures().reels;
  const [a, b, sub] = HEAD[kind];
  const tabs: CreateKind[] = reels ? ["post", "story", "reel"] : ["post", "story"];
  const tab = (k: CreateKind) => `zk-label relative z-10 flex min-h-11 items-center justify-center gap-2 text-xs transition-colors duration-200 ${k === kind ? "text-white" : "text-muted-foreground hover:text-foreground"}`;
  const at = (k: CreateKind) => (k === kind ? ("page" as const) : undefined);
  return (
    <header className="mb-5 lg:mb-7 lg:flex lg:items-end lg:justify-between lg:gap-10">
      <div>
      <h1 key={kind} className="zkc-title zk-display text-5xl leading-[.9] sm:text-6xl"><span>{a}</span> <span className="text-accent">{b}</span></h1>
      <p className="mt-3 max-w-md text-sm text-muted-foreground">{sub}</p>
      </div>
      <nav aria-label="What to create" className="zkc-tabs relative mt-5 grid max-w-md rounded-2xl lg:mt-0 lg:w-[26rem] lg:shrink-0 border border-border bg-muted/40 p-1" style={{ gridTemplateColumns: `repeat(${tabs.length}, 1fr)` }}>
        <i aria-hidden="true" className="zkc-mark" style={{ width: `calc((100% - 8px) / ${tabs.length})`, transform: `translateX(${tabs.indexOf(kind) * 100}%)` }} />
        <Link to="/social/new" search={{}} replace activeProps={{}} aria-current={at("post")} className={tab("post")}><ImagePlus className="h-4 w-4" /> Post</Link>
        <Link to="/social/new" search={{ type: "story" }} replace activeProps={{}} aria-current={at("story")} className={tab("story")}><CircleDashed className="h-4 w-4" /> Story</Link>
        {reels && <Link to="/reels/studio" replace activeProps={{}} aria-current={at("reel")} className={tab("reel")}><Clapperboard className="h-4 w-4" /> Reel</Link>}
      </nav>
    </header>
  );
}

/** What is done so far. Only the first step is required. */
export function Steps({ steps }: { steps: Array<[string, boolean]> }) {
  return (
    <ol className="zkc-steps flex gap-2">
      {steps.map(([label, done], i) => (
        <li key={label} data-done={done || undefined} className="min-w-0 flex-1">
          <i aria-hidden="true" />
          <span className="zk-label mt-2 flex items-center gap-1.5 text-[10px] text-muted-foreground">{done ? <Check className="zk-pop h-3 w-3 text-accent" strokeWidth={3.5} /> : <b>{i + 1}</b>}{label}</span>
        </li>
      ))}
    </ol>
  );
}

/** Tap to choose, or drop files on it. */
export function Dropzone({ icon, title, hint, accept, multiple = false, onFiles, className = "" }: {
  icon: ReactNode; title: string; hint: string; accept: string; multiple?: boolean; onFiles: (files: File[]) => void; className?: string;
}) {
  const [over, setOver] = useState(false);
  return (
    <label
      data-over={over || undefined}
      onDragOver={(e) => { e.preventDefault(); setOver(true); }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => { e.preventDefault(); setOver(false); onFiles([...e.dataTransfer.files]); }}
      className={`zkc-drop group grid cursor-pointer place-items-center overflow-hidden rounded-3xl p-6 text-center focus-within:ring-2 focus-within:ring-accent ${className}`}
    >
      <i aria-hidden="true" className="zkc-sweep" />
      <span className="relative">
        <span aria-hidden="true" className="zkc-cards"><i /><i /><i>{icon}</i></span>
        <b className="zk-display mt-7 block text-3xl">{title}</b>
        <span className="mt-2 block text-sm text-muted-foreground">{hint}</span>
        <span className="zk-label mt-5 inline-flex min-h-11 items-center rounded-full bg-foreground px-6 text-xs text-background transition-transform group-hover:scale-105 group-active:scale-95">Choose</span>
      </span>
      <input type="file" accept={accept} multiple={multiple} className="sr-only" onChange={(e) => { const f = [...(e.target.files ?? [])]; e.target.value = ""; if (f.length) onFiles(f); }} />
    </label>
  );
}

export function CaptionBox({ value, onChange, max, rows = 3, placeholder, label, tags = false }: { value: string; onChange: (v: string) => void; max: number; rows?: number; placeholder: string; label: string; /** Offer hashtags while writing. */ tags?: boolean }) {
  const box = useRef<HTMLTextAreaElement>(null);
  const [cursor, setCursor] = useState(value.length);
  // The cursor lands after a chosen hashtag at once, so fast typing goes on in the right place.
  const put = useRef<number | null>(null);
  useLayoutEffect(() => { const c = put.current; if (c === null) return; put.current = null; box.current?.focus(); box.current?.setSelectionRange(c, c); }, [value]);
  const at = tags ? tagAtCursor(value, cursor) : null;
  const pick = (tag: string) => {
    const next = insertTag(value, cursor, tag);
    if (next.text.length > max) return;
    put.current = next.cursor;
    onChange(next.text); setCursor(next.cursor);
  };
  return (
    <div>
      <div className="zkc-field relative rounded-2xl border border-border bg-muted/30 transition-colors focus-within:border-accent">
        <textarea ref={box} value={value} onChange={(e) => { onChange(e.target.value); setCursor(e.target.selectionStart); }} onSelect={(e) => setCursor(e.currentTarget.selectionStart)} maxLength={max} rows={rows} placeholder={placeholder} aria-label={label} className="block w-full resize-none rounded-2xl bg-transparent p-4 pb-7 text-base outline-none placeholder:text-muted-foreground" />
        <span className={`pointer-events-none absolute bottom-2 right-4 text-[11px] tabular-nums ${value.length > max * 0.9 ? "text-accent" : "text-muted-foreground"}`}>{value.length}/{max}</span>
      </div>
      {tags && <TagSuggest typing={at ? at.q : null} caption={value} onPick={pick} />}
    </div>
  );
}

/** Stays in reach on phones. While sharing it fills up step by step. */
export function ShareButton({ busy, progress, disabled, onClick, children }: { busy: string; progress: number; disabled: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <div className="sticky bottom-[calc(4.25rem+env(safe-area-inset-bottom))] z-30 lg:static">
      <button type="button" onClick={onClick} disabled={disabled || !!busy} data-busy={busy ? "" : undefined} className={`zkc-share zk-label relative flex min-h-14 w-full items-center justify-center overflow-hidden rounded-2xl text-sm transition-[transform,background-color] active:scale-[.98] disabled:cursor-not-allowed ${disabled && !busy ? "bg-muted text-muted-foreground" : "bg-accent text-accent-foreground"}`}>
        {busy && <i aria-hidden="true" className="zkc-fill" style={{ transform: `scaleX(${progress})` }} />}
        <span className="relative flex items-center gap-3" aria-live="polite">{busy ? <><SlashLoader className="scale-75" /> {busy}</> : children}</span>
      </button>
    </div>
  );
}

/** How long the "It's live" moment stays before the next screen. */
export const LIVE_MS = 1100;
export function LiveMoment({ text }: { text: string }) {
  if (!text || typeof document === "undefined") return null;
  return createPortal(
    <div className="zkc-live" role="status"><i aria-hidden="true" /><i aria-hidden="true" /><i aria-hidden="true" /><b className="zk-display">{text}</b></div>,
    document.body,
  );
}
