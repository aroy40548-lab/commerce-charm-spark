import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Hash, Plus } from "lucide-react";
import { MAX_TAGS, allTags, cleanTag, shortCount, tagOk } from "@/lib/hashtags";
import { suggestTags } from "@/lib/hashtags.functions";

export function useTags(q: string) {
  const [term, setTerm] = useState(q);
  useEffect(() => { const t = window.setTimeout(() => setTerm(q), q ? 140 : 0); return () => window.clearTimeout(t); }, [q]);
  return useQuery({ queryKey: ["tags", term], queryFn: () => suggestTags({ data: { q: term } }), staleTime: 60_000, placeholderData: keepPreviousData });
}

/** Lets a mouse drag a sideways strip, like a finger does. A drag never counts as a click. */
function useDragStrip() {
  const at = useRef<{ x: number; left: number; moved: boolean } | null>(null);
  return {
    onPointerDown: (e: React.PointerEvent<HTMLDivElement>) => { if (e.pointerType === "mouse") at.current = { x: e.clientX, left: e.currentTarget.scrollLeft, moved: false }; },
    onPointerMove: (e: React.PointerEvent<HTMLDivElement>) => {
      const a = at.current; if (!a || !e.buttons) return;
      if (Math.abs(e.clientX - a.x) > 4) a.moved = true;
      if (a.moved) e.currentTarget.scrollLeft = a.left - (e.clientX - a.x);
    },
    onClickCapture: (e: React.MouseEvent) => { if (at.current?.moved) { e.preventDefault(); e.stopPropagation(); } at.current = null; },
  };
}

/** Under a caption: while typing "#…" the hashtags people already use, and always a strip of the most used ones to swipe through. */
export function TagSuggest({ typing, caption, onPick }: { /** Letters after the # at the cursor, or null. */ typing: string | null; caption: string; onPick: (tag: string) => void }) {
  const q = cleanTag(typing ?? "");
  const top = useTags("").data ?? [], found = useTags(q).data ?? [];
  const drag = useDragStrip();
  const all = allTags(caption), used = new Set(all);
  // The word being typed is already in the caption, so it does not take up a place yet.
  const done = all.filter((t) => t !== q).length, full = done >= MAX_TAGS, over = all.length > MAX_TAGS;
  const hits = q ? found.filter((t) => t.tag.includes(q) && (t.tag === q || !used.has(t.tag))).slice(0, 8) : [];
  const isNew = !!q && tagOk(q) && !found.some((t) => t.tag === q);
  const strip = top.filter((t) => !used.has(t.tag));
  const keep = (e: React.MouseEvent) => e.preventDefault(); // a tap must not take the cursor out of the caption
  return (
    <div className="mt-2.5">
      {!!q && !full && (hits.length > 0 || isNew) && (
        <div role="group" aria-label="Matching hashtags" onMouseDown={keep} className="zkp-tags mb-3 max-h-64 overflow-y-auto overscroll-contain rounded-2xl border border-border bg-popover p-1.5">
          {hits.map((t, i) => (
            <button key={t.tag} type="button" onClick={() => onPick(t.tag)} style={{ animationDelay: `${i * 25}ms` }} className="zkm-row flex min-h-12 w-full items-center gap-3 rounded-xl px-2.5 text-left transition-colors hover:bg-foreground/7 active:bg-foreground/10">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-foreground/8"><Hash className="h-4 w-4" /></span>
              <span className="min-w-0 flex-1 truncate font-semibold"><Match text={t.tag} q={q} /></span>
              <span className="shrink-0 text-xs tabular-nums text-muted-foreground">{shortCount(t.uses)} {t.uses === 1 ? "post" : "posts"}</span>
            </button>
          ))}
          {isNew && <button type="button" onClick={() => onPick(q)} className="flex min-h-12 w-full items-center gap-3 rounded-xl px-2.5 text-left font-semibold text-accent hover:bg-accent/10"><span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-accent/15"><Plus className="h-4 w-4" /></span><span className="truncate">Create #{q}</span></button>}
        </div>
      )}
      <p className="flex items-center justify-between gap-3 text-xs" aria-live="polite">
        <span className={over || (full && typing !== null) ? "font-semibold text-accent" : "text-muted-foreground"}>{over ? `Only ${MAX_TAGS} hashtags are allowed. Remove ${all.length - MAX_TAGS}.` : full ? `That's ${MAX_TAGS} hashtags, the most you can use.` : "Most used hashtags"}</span>
        <span aria-label={`${all.length} of ${MAX_TAGS} hashtags`} className="flex shrink-0 gap-1">{Array.from({ length: MAX_TAGS }, (_, i) => <i key={i} className={`h-3 w-1.5 -skew-x-12 rounded-[1px] transition-colors ${i < all.length ? "bg-accent" : "bg-foreground/15"}`} />)}</span>
      </p>
      {strip.length > 0 && !over && (
        <div role="group" aria-label="Most used hashtags" {...drag} onMouseDown={keep} className={`zkp-strip mt-2 flex gap-2 overflow-x-auto pb-1 transition-opacity ${full ? "pointer-events-none opacity-40" : ""}`}>
          {strip.map((t) => <button key={t.tag} type="button" disabled={full} onClick={() => onPick(t.tag)} className="flex min-h-11 shrink-0 select-none items-center gap-1.5 rounded-full border border-border px-4 text-sm font-semibold transition-[transform,border-color] hover:border-accent active:scale-95">#{t.tag} <span className="text-xs font-normal tabular-nums text-muted-foreground">{shortCount(t.uses)}</span></button>)}
        </div>
      )}
    </div>
  );
}

function Match({ text, q }: { text: string; q: string }) {
  const i = text.indexOf(q);
  return i < 0 ? <>#{text}</> : <>#{text.slice(0, i)}<span className="text-accent">{q}</span>{text.slice(i + q.length)}</>;
}

/** Card with the hashtags people use most; also the search results for "#…". */
export function TrendingTags({ q = "", title = "Trending hashtags", className = "" }: { q?: string; title?: string; className?: string }) {
  const { data } = useTags(cleanTag(q));
  if (!data?.length) return null;
  return (
    <section aria-label={title} className={className}>
      <h2 className="zk-label text-[11px] text-muted-foreground">{title}</h2>
      <ul className="mt-2">
        {data.slice(0, q ? 12 : 6).map((t) => (
          <li key={t.tag}><Link to="/tag/$tag" params={{ tag: t.tag }} className="group flex min-h-12 items-center gap-3 rounded-xl px-1 transition-colors hover:bg-foreground/5">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-accent/12 text-accent transition-transform group-hover:-rotate-6"><Hash className="h-4 w-4" /></span>
            <b className="min-w-0 flex-1 truncate text-sm">{t.tag}</b><span className="text-xs tabular-nums text-muted-foreground">{shortCount(t.uses)} {t.uses === 1 ? "post" : "posts"}</span>
          </Link></li>
        ))}
      </ul>
    </section>
  );
}
