import { useEffect, useState } from "react";
import { ImagePlus, Loader2, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { btnDanger, btnGhost, inputCls } from "@/components/admin/ui";
import { MAX_EVENT_FILMS, eventState, indiaTime, readEventFilms, type EventFilm, type EventState } from "@/lib/eventFilms";

const day = (v: string) => new Date(indiaTime(v)).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
const says = (s: EventState, e: EventFilm) => ({
  "no-film": "Add a film", "no-start": "Choose when it starts", "wrong-dates": "The end is before the start",
  waiting: e.from ? `Starts ${day(e.from)}` : "", on: e.to ? `On now, until ${day(e.to)}` : "On now", over: "Over",
})[s];

/** The list of event films in Edit Store. */
export function EventFilms({ value, disabled, onChange, putFilm }: {
  value: string; disabled: boolean; onChange: (v: string) => void;
  putFilm: (file: File, onStep: (text: string) => void) => Promise<{ url: string; cover: string }>;
}) {
  const list = readEventFilms(value);
  const [up, setUp] = useState<Record<string, string>>({});
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const t = window.setInterval(() => setNow(Date.now()), 30_000); return () => window.clearInterval(t); }, []);
  const save = (next: EventFilm[]) => onChange(next.length ? JSON.stringify(next) : "");
  // The newest list is read again when an upload ends, so typing meanwhile is not lost.
  const [done, setDone] = useState<{ id: string; video: string; poster: string } | null>(null);
  useEffect(() => { if (!done) return; save(list.map((e) => (e.id === done.id ? { ...e, video: done.video, poster: done.poster } : e))); setDone(null); });
  const edit = (id: string, part: Partial<EventFilm>) => save(list.map((e) => (e.id === id ? { ...e, ...part } : e)));
  const add = () => save([...list, { id: Date.now().toString(36), name: "", video: "", poster: "", from: "", to: "", line: "", btn: "", link: "" }]);
  const film = async (id: string, file: File | undefined) => {
    if (!file) return;
    const step = (text: string) => setUp((u) => ({ ...u, [id]: text }));
    step("Starting…");
    try { const r = await putFilm(file, step); setDone({ id, video: r.url, poster: r.cover }); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Couldn't upload the film"); }
    finally { setUp((u) => { const { [id]: _, ...rest } = u; return rest; }); }
  };
  const text = (e: EventFilm, k: "name" | "line" | "btn" | "link", label: string, placeholder: string) => (
    <label className="block text-xs text-muted-foreground">{label}<input className={`${inputCls} mt-1`} value={e[k]} disabled={disabled} placeholder={placeholder} onChange={(x) => edit(e.id, { [k]: x.target.value })} /></label>
  );
  return (
    <div className="space-y-3">
      {!list.length && <p className="text-sm text-muted-foreground">No events yet. The normal film plays all year.</p>}
      {list.map((e) => {
        const state = eventState(e, now);
        return (
          <div key={e.id} data-event className="space-y-2.5 rounded-lg border border-border p-3">
            <div className="flex items-center gap-2">
              <span className={`min-w-0 flex-1 text-xs font-semibold ${state === "on" ? "text-green-600" : state === "waiting" ? "" : state === "over" ? "text-muted-foreground" : "text-destructive"}`} role="status">{says(state, e)}</span>
              {!disabled && <button type="button" className={btnDanger} onClick={() => { if (confirm(`Remove ${e.name || "this event"}?`)) save(list.filter((x) => x.id !== e.id)); }} aria-label={`Remove ${e.name || "event"}`}><Trash2 className="h-4 w-4" /></button>}
            </div>
            {text(e, "name", "Event name (only you see this)", "Diwali 2027")}
            <div className="flex items-center gap-3">
              {e.video ? <video src={e.video} poster={e.poster || undefined} muted playsInline preload="metadata" className="h-20 w-28 shrink-0 rounded-lg bg-black object-contain" /> : <span className="grid h-20 w-28 shrink-0 place-items-center rounded-lg bg-muted text-xs text-muted-foreground">No film</span>}
              {!disabled && <label className={`${btnGhost} cursor-pointer`}>{up[e.id] ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-4 w-4" />} {up[e.id] ?? (e.video ? "Change film" : "Add film")}<input type="file" className="sr-only" disabled={!!up[e.id]} accept="video/mp4,video/webm,video/quicktime" onChange={(x) => { void film(e.id, x.target.files?.[0]); x.target.value = ""; }} /></label>}
            </div>
            <div className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-1">
              <label className="block text-xs text-muted-foreground">Starts (India time)<input type="datetime-local" className={`${inputCls} mt-1`} value={e.from} disabled={disabled} onChange={(x) => edit(e.id, { from: x.target.value })} /></label>
              <label className="block text-xs text-muted-foreground">Ends (leave empty to keep it on)<input type="datetime-local" className={`${inputCls} mt-1`} value={e.to} disabled={disabled} onChange={(x) => edit(e.id, { to: x.target.value })} /></label>
            </div>
            {text(e, "line", "Line next to it", "Diwali sale is on, 20% off")}
            {text(e, "btn", "Button", "Shop the sale")}
            {text(e, "link", "Button opens", "/shop")}
          </div>
        );
      })}
      {!disabled && list.length < MAX_EVENT_FILMS && <button type="button" className={`${btnGhost} w-full`} onClick={add}><Plus className="h-4 w-4" /> Add an event film</button>}
    </div>
  );
}
