import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Check, ExternalLink, ImagePlus, Laptop, Loader2, MousePointerClick, Play, RotateCcw, Search, Smartphone, Undo2 } from "lucide-react";
import { toast } from "sonner";
import { Card, PageHeader, ReadOnlyNote, Spinner, StatusBadge, Tabs, Toggle, btn, btnDanger, btnGhost, fileToBase64, inputCls, useCanEdit } from "@/components/admin/ui";
import { photoUrl } from "@/components/zk/content";
import { EventFilms } from "@/components/admin/EventFilms";
import { readVideoDuration } from "@/lib/reels";
import { MAX_SOURCE_BYTES, shrinkVideo } from "@/lib/videoCompress";
import { adminUpload } from "@/lib/admin/products.functions";
import { adminFilmUpload, adminGetStore, adminPublishStore, adminSaveStoreDraft, adminTestProduct, adminUndoPublish } from "@/lib/storeContent.functions";
import { CONTENT_PAGES, INTRO_MODES, TOUR_MODES, cleanContent, valueOf, type ContentField, type StoreContent } from "@/lib/storeContent";
import { formatMoney } from "@/lib/catalog";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/admin/store")({ component: EditStore });

type Store = Awaited<ReturnType<typeof adminGetStore>>;
type StoreProduct = Store["products"][number];
const same = (a: StoreContent, b: StoreContent) => { const k = new Set([...Object.keys(a), ...Object.keys(b)]); return [...k].every((x) => a[x] === b[x]); };
const when = (iso: string | null) => (iso ? new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }) : "never");
/** The shop runs on the main site even when the admin is opened on admin.<site>. */
const shopOrigin = () => `${window.location.protocol}//${window.location.host.replace(/^admin\./, "")}`;

function EditStore() {
  const q = useQuery({ queryKey: ["admin-store"], queryFn: () => adminGetStore(), refetchOnWindowFocus: false, retry: false });
  if (q.isLoading) return <Spinner />;
  if (!q.data) return <div><PageHeader title="Edit Store" /><Card><p className="text-sm">{q.error instanceof Error ? q.error.message : "Couldn't open the editor."}</p></Card></div>;
  return <Editor store={q.data} reload={() => void q.refetch()} />;
}

function Editor({ store, reload }: { store: Store; reload: () => void }) {
  const canEdit = useCanEdit("content");
  const [tab, setTab] = useState<"pages" | "products">("pages");
  const [draft, setDraft] = useState<StoreContent>(store.draft.data);
  const [pageId, setPageId] = useState("home");
  const [find, setFind] = useState("");
  const [saving, setSaving] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [busy, setBusy] = useState<"" | "test" | "live" | "undo">("");
  const [phone, setPhone] = useState(false);
  const [picking, setPicking] = useState(true);
  const frame = useRef<HTMLIFrameElement>(null);
  const saved = useRef(store.draft.data);
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const origin = useMemo(shopOrigin, []);
  const post = useCallback((m: object) => frame.current?.contentWindow?.postMessage(m, origin), [origin]);
  const page = CONTENT_PAGES.find((p) => p.id === pageId) ?? CONTENT_PAGES[0]!;

  // Every keystroke shows in the preview at once; the draft saves itself a moment later.
  const latest = useRef({ draft, picking });
  latest.current = { draft, picking };
  useEffect(() => post({ zk: "content", data: draft, picking }), [draft, picking, post]);
  useEffect(() => {
    if (!canEdit || same(draft, saved.current)) return;
    setSaving("saving");
    const t = window.setTimeout(() => {
      queue.current = queue.current.then(() => adminSaveStoreDraft({ data: { data: draft } })).then(
        () => { saved.current = draft; if (latest.current.draft === draft) setSaving("saved"); },
        (e: unknown) => { setSaving("error"); toast.error(e instanceof Error ? e.message : "Couldn't save"); },
      );
    }, 700);
    return () => window.clearTimeout(t);
  }, [draft, canEdit]);

  useEffect(() => {
    const on = (e: MessageEvent) => {
      if (e.source !== frame.current?.contentWindow || e.origin !== origin) return;
      if (e.data?.zk === "ready") post({ zk: "content", data: latest.current.draft, picking: latest.current.picking });
      if (e.data?.zk === "pick" && typeof e.data.k === "string") {
        const k = e.data.k as string, p = CONTENT_PAGES.find((x) => x.fields.some((f) => f.k === k));
        if (!p) return;
        setTab("pages"); setFind(""); setPageId(p.id);
        window.setTimeout(() => { const el = document.getElementById(`f-${k}`); el?.scrollIntoView({ block: "center", behavior: "smooth" }); el?.querySelector<HTMLElement>("input,textarea,select,button")?.focus({ preventScroll: true }); }, 60);
      }
    };
    window.addEventListener("message", on);
    return () => window.removeEventListener("message", on);
  }, [origin, post]);

  const set = (k: string, v: string) => setDraft((d) => cleanContent({ ...d, [k]: v }));
  const open = (id: string) => { setPageId(id); const p = CONTENT_PAGES.find((x) => x.id === id); if (p) post({ zk: "go", path: p.path }); };
  const act = async (kind: "test" | "live" | "undo") => {
    if (kind === "live" && !confirm("Publish these edits to the main store? Every shopper will see them.")) return;
    if (kind === "undo" && !confirm("Put the main store back to the version before your last publish?")) return;
    setBusy(kind);
    try {
      await queue.current;
      if (kind === "undo") { const r = await adminUndoPublish(); saved.current = r.data; setDraft(r.data); toast.success("Main store is back to the earlier version"); }
      else { await adminPublishStore({ data: { to: kind, data: draft } }); saved.current = draft; toast.success(kind === "test" ? "Published to Test. Open /test100 to see it." : "Published to the main store"); }
      reload();
    } catch (e) { toast.error(e instanceof Error ? e.message : "Couldn't publish"); }
    finally { setBusy(""); }
  };

  const term = find.trim().toLowerCase();
  const fields = term
    ? CONTENT_PAGES.flatMap((p) => p.fields.filter((f) => `${p.label} ${f.label} ${valueOf(draft, f.k)}`.toLowerCase().includes(term)).map((f) => ({ f, where: p.label }))).slice(0, 60)
    : page.fields.map((f) => ({ f, where: "" }));
  const changed = !same(draft, store.live.data);

  return (
    <div>
      <PageHeader title="Edit Store" subtitle={`Main store: last published ${when(store.live.at)}${store.live.by ? ` by ${store.live.by}` : ""}. ${changed ? "You have edits that aren't on the main store." : "Everything is published."}`}
        action={canEdit && <>
          <button className={btnGhost} disabled={!!busy} onClick={() => void act("test")}>{busy === "test" && <Loader2 className="h-4 w-4 animate-spin" />} Publish to Test</button>
          <button className={btn} disabled={!!busy || !changed} onClick={() => void act("live")}>{busy === "live" && <Loader2 className="h-4 w-4 animate-spin" />} Publish to Main</button>
        </>} />
      <ReadOnlyNote section="content" />
      <div className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
        <a href={`${origin}/test100`} target="_blank" rel="noreferrer" className="inline-flex min-h-9 items-center gap-1.5 underline underline-offset-4">Open test store <ExternalLink className="h-3.5 w-3.5" /></a>
        <a href={origin} target="_blank" rel="noreferrer" className="inline-flex min-h-9 items-center gap-1.5 underline underline-offset-4">Open main store <ExternalLink className="h-3.5 w-3.5" /></a>
        <span className="text-muted-foreground" role="status">{saving === "saving" ? "Saving…" : saving === "saved" ? "Draft saved" : saving === "error" ? "Not saved. Change something to try again." : ""}</span>
        {canEdit && store.previous.at && <button className={`${btnDanger} ml-auto`} disabled={!!busy} onClick={() => void act("undo")}><Undo2 className="h-4 w-4" /> Undo last publish</button>}
      </div>
      <Tabs value={tab} onChange={setTab} options={[["pages", "Pages and photos"], ["products", "Products"]]} />

      {tab === "products" ? <Products store={store} origin={origin} reload={reload} /> : (
        <div className="grid gap-4 xl:grid-cols-[360px_minmax(0,1fr)]">
          <div className="min-w-0 space-y-3">
            <label className="relative block"><Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" /><input className={`${inputCls} pl-9`} value={find} onChange={(e) => setFind(e.target.value)} placeholder="Find any text or photo" aria-label="Find any text or photo" /></label>
            {!term && <select className={inputCls} value={page.id} onChange={(e) => open(e.target.value)} aria-label="Page">{CONTENT_PAGES.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}</select>}
            <div className="space-y-3 xl:max-h-[calc(100vh-20rem)] xl:overflow-y-auto xl:pr-1">
              {page.id === "opening" && !term && <button type="button" className={`${btnGhost} w-full`} onClick={() => post({ zk: "intro" })}><Play className="h-4 w-4" /> Play it in the preview</button>}
              {fields.map(({ f, where }) => <Row key={f.k} f={f} where={where} value={valueOf(draft, f.k)} changed={f.k in draft} disabled={!canEdit} products={store.products} onFocus={() => post({ zk: "show", k: f.k })} onChange={(v) => set(f.k, v)} onCover={f.k === "ub.video" ? (v) => set("ub.poster", v) : f.k === "film.video" ? (v) => set("film.poster", v) : undefined} />)}
              {fields.length === 0 && <p className="text-sm text-muted-foreground">Nothing found.</p>}
              <p className="text-xs text-muted-foreground">Product photos, names and prices are in <Link to="/admin/products" className="underline">Products</Link>. Category names are in <Link to="/admin/collections" className="underline">Collections</Link>.</p>
            </div>
          </div>
          <div className="order-first min-w-0 xl:order-none">
            <div className="mb-2 flex flex-wrap gap-2">
              <button type="button" className={btnGhost} aria-pressed={picking} onClick={() => setPicking(!picking)}><MousePointerClick className="h-4 w-4" /> {picking ? "Click to edit: on" : "Click to edit: off"}</button>
              <button type="button" className={btnGhost} aria-pressed={phone} onClick={() => setPhone(!phone)}>{phone ? <Laptop className="h-4 w-4" /> : <Smartphone className="h-4 w-4" />} {phone ? "Laptop view" : "Phone view"}</button>
            </div>
            <Preview frame={frame} phone={phone} src={`${origin}/?edit=1`} />
          </div>
        </div>
      )}
    </div>
  );
}

/** The real store in a frame, scaled so a laptop page fits. */
function Preview({ frame, phone, src }: { frame: React.RefObject<HTMLIFrameElement | null>; phone: boolean; src: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(0);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setW(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const width = phone || w < 560 ? 390 : 1280, height = width === 390 ? 780 : 800, k = Math.min(1, (w || width) / width);
  return (
    <div ref={box} className="overflow-hidden rounded-xl border border-border bg-muted" style={{ height: height * k }}>
      <iframe ref={frame} src={src} title="Store preview" style={{ width, height, transform: `scale(${k})`, transformOrigin: "0 0", marginLeft: Math.max(0, (w - width * k) / 2), border: 0 }} />
    </div>
  );
}

/** Photos are made smaller in the browser first, so pages stay fast. */
async function shrink(file: File) {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return file;
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, 1800 / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  c.getContext("2d")?.drawImage(bmp, 0, 0, c.width, c.height);
  const blob = await new Promise<Blob | null>((r) => c.toBlob(r, "image/webp", 0.85));
  return blob && blob.size < file.size ? new File([blob], file.name.replace(/\.[^.]+$/, ".webp"), { type: "image/webp" }) : file;
}

async function putPhoto(file: File) {
  const small = await shrink(file);
  if (small.size > 8 * 1024 * 1024) throw new Error("Photos must be under 8 MB");
  return (await adminUpload({ data: { folder: "files", file: { type: small.type, base64: await fileToBase64(small), name: small.name } } })).url;
}

/** A still from one second into the film. */
async function still(file: File) {
  const v = document.createElement("video"), url = URL.createObjectURL(file);
  try {
    v.muted = true; v.playsInline = true; v.preload = "auto"; v.src = url;
    const until = (e: string) => new Promise<void>((ok, no) => { v.addEventListener(e, () => ok(), { once: true }); v.addEventListener("error", () => no(new Error("film")), { once: true }); window.setTimeout(() => no(new Error("slow")), 8000); });
    await until("loadeddata");
    const seeked = until("seeked");
    v.currentTime = Math.min(1, (v.duration || 2) / 2);
    await seeked;
    const c = document.createElement("canvas");
    c.width = v.videoWidth; c.height = v.videoHeight;
    c.getContext("2d")?.drawImage(v, 0, 0);
    const blob = await new Promise<Blob | null>((r) => c.toBlob(r, "image/webp", 0.85));
    return blob ? new File([blob], "film-cover.webp", { type: "image/webp" }) : null;
  } finally { URL.revokeObjectURL(url); }
}

/** Makes a film small enough for phones, uploads it and takes its cover photo. */
async function putFilm(file: File, onStep: (text: string) => void) {
  if (!["video/mp4", "video/webm", "video/quicktime"].includes(file.type)) throw new Error("Choose an MP4, MOV or WebM film");
  if (file.size > MAX_SOURCE_BYTES) throw new Error("This film is too big. Use one under 700 MB.");
  const seconds = await readVideoDuration(file).catch(() => 0);
  const small = seconds > 0 ? await shrinkVideo(file, { start: 0, end: seconds, onProgress: (p) => onStep(`Making it smaller ${Math.round(p * 100)}%`) }) : null;
  const body = small && (small.video.size < file.size || file.type === "video/quicktime") ? new File([small.video], "film.mp4", { type: small.type }) : file;
  if (body.type !== "video/mp4" && body.type !== "video/webm") throw new Error("This browser can't read the film. Try an MP4.");
  if (body.size > 50 * 1024 * 1024) throw new Error("The film is still over 50 MB. Use a shorter one.");
  onStep("Uploading…");
  const cover = await still(body).catch(() => null);
  const slot = await adminFilmUpload({ data: { type: body.type as "video/mp4" | "video/webm" } });
  const { error } = await supabase.storage.from("product-images").uploadToSignedUrl(slot.path, slot.token, body, { contentType: body.type });
  if (error) throw new Error(/size|large/i.test(error.message) ? "This film is too big for your storage. Try a smaller one." : "Couldn't upload the film. Try again.");
  return { url: slot.url, cover: cover ? await putPhoto(cover).catch(() => "") : "" };
}

function Row({ f, where, value, changed, disabled, products, onFocus, onChange, onCover }: {
  f: ContentField; where: string; value: string; changed: boolean; disabled: boolean; products: StoreProduct[]; onFocus: () => void; onChange: (v: string) => void;
  /** Films: receives a still from the new film to use as its cover. */
  onCover?: ((v: string) => void) | undefined;
}) {
  const [up, setUp] = useState(false);
  const [step, setStep] = useState("");
  const pick = async (file: File | undefined) => {
    if (!file) return;
    setUp(true);
    try {
      if (f.type === "video") {
        const film = await putFilm(file, setStep);
        onChange(film.url);
        if (film.cover) onCover?.(film.cover);
      } else onChange(await putPhoto(file));
    } catch (e) { toast.error(e instanceof Error ? e.message : "Couldn't upload"); }
    finally { setUp(false); setStep(""); }
  };
  const common = { className: inputCls, value, disabled, onFocus, "aria-label": f.label };
  return (
    <div id={`f-${f.k}`} className="rounded-xl border border-border bg-background p-3">
      <div className="mb-1.5 flex min-h-7 items-center gap-2 text-xs font-medium text-muted-foreground">
        <span className="min-w-0 flex-1">{where && `${where}: `}{f.label}</span>
        {changed && !disabled && <button type="button" onClick={() => onChange(f.def)} className="inline-flex min-h-7 items-center gap-1 underline underline-offset-2"><RotateCcw className="h-3 w-3" /> Original</button>}
      </div>
      {f.type === "text" && <input {...common} onChange={(e) => onChange(e.target.value)} />}
      {f.type === "number" && <input {...common} type="number" min={0} onChange={(e) => onChange(e.target.value)} />}
      {f.type === "datetime" && <input {...common} type="datetime-local" onChange={(e) => onChange(e.target.value)} />}
      {f.type === "long" && <textarea {...common} rows={Math.min(14, Math.max(2, Math.ceil(value.length / 42), value.split("\n").length))} onChange={(e) => onChange(e.target.value)} />}
      {f.type === "intro" && <select {...common} onChange={(e) => onChange(e.target.value)}>{INTRO_MODES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>}
      {f.type === "tour" && <select {...common} onChange={(e) => onChange(e.target.value)}>{TOUR_MODES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>}
      {f.type === "switch" && <Toggle checked={value !== "0"} disabled={disabled} onChange={(v) => onChange(v ? "1" : "0")} label={value !== "0" ? "On" : "Off"} />}
      {f.type === "events" && <EventFilms value={value} disabled={disabled} onChange={onChange} putFilm={putFilm} />}
      {f.type === "products" && <PickProducts value={value} disabled={disabled} products={products} onChange={onChange} />}
      {(f.type === "image" || f.type === "video") && (
        <div className="flex items-center gap-3">
          {f.type === "image" ? <img src={photoUrl(value)} alt="" className="h-20 w-20 shrink-0 rounded-lg bg-neutral-400 object-contain" /> : <video src={photoUrl(value)} muted preload="metadata" className="h-20 w-28 shrink-0 rounded-lg bg-black object-cover" />}
          {!disabled && <label className={`${btnGhost} cursor-pointer`}>{up ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-4 w-4" />} {up ? step || "Uploading…" : f.type === "image" ? "Change photo" : "Change film"}<input type="file" className="sr-only" disabled={up} accept={f.type === "image" ? "image/*" : "video/mp4,video/webm,video/quicktime"} onFocus={onFocus} onChange={(e) => { void pick(e.target.files?.[0]); e.target.value = ""; }} /></label>}
        </div>
      )}
      {f.hint && <p className="mt-1.5 text-[11px] text-muted-foreground">{f.hint}</p>}
    </div>
  );
}

function PickProducts({ value, disabled, products, onChange }: { value: string; disabled: boolean; products: StoreProduct[]; onChange: (v: string) => void }) {
  const ids = value.split(",").filter(Boolean);
  return (
    <div className="space-y-1.5">
      {ids.map((id, i) => <div key={id} className="flex min-h-9 items-center gap-2 text-sm"><span className="min-w-0 flex-1 truncate">{products.find((p) => p.handle === id)?.title ?? `${id} (not in the store)`}</span>{!disabled && <>{i > 0 && <button type="button" className="min-h-9 px-2 text-xs underline" onClick={() => { const n = [...ids]; [n[i - 1], n[i]] = [n[i]!, n[i - 1]!]; onChange(n.join(",")); }}>Up</button>}<button type="button" className="min-h-9 px-2 text-xs underline" onClick={() => onChange(ids.filter((x) => x !== id).join(","))}>Remove</button></>}</div>)}
      {!disabled && <select className={inputCls} value="" aria-label="Add a product" onChange={(e) => e.target.value && onChange([...ids, e.target.value].join(","))}><option value="">Add a product…</option>{products.filter((p) => p.status === "active" && !ids.includes(p.handle)).map((p) => <option key={p.id} value={p.handle}>{p.title}</option>)}</select>}
    </div>
  );
}

function Products({ store, origin, reload }: { store: Store; origin: string; reload: () => void }) {
  const canEdit = useCanEdit("products");
  const [busy, setBusy] = useState("");
  const drafts = store.products.filter((p) => p.status === "draft");
  const move = async (p: StoreProduct, to: "off" | "test" | "live") => {
    if (to === "live" && !confirm(`Publish "${p.title}" to the main store?`)) return;
    setBusy(p.id);
    try { await adminTestProduct({ data: { id: p.id, to } }); toast.success(to === "test" ? "Now in the test store" : to === "live" ? "Now in the main store" : "Taken out of the test store"); reload(); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Couldn't change it"); }
    finally { setBusy(""); }
  };
  return (
    <Card title="New products waiting to go live" action={<Link to="/admin/products/$id" params={{ id: "new" }} className={btnGhost}>Add product</Link>}>
      <p className="mb-3 text-sm text-muted-foreground">Save a new product as Draft, show it in the <a href={`${origin}/test100`} target="_blank" rel="noreferrer" className="underline">test store</a>, then publish it. Test products can't be bought.</p>
      {!drafts.length ? <p className="text-sm text-muted-foreground">No draft products right now.</p> : (
        <ul className="divide-y divide-border">
          {drafts.map((p) => {
            const inTest = store.testProducts.includes(p.id);
            return (
              <li key={p.id} className="flex flex-wrap items-center gap-3 py-3">
                {p.image ? <img src={p.image} alt="" className="h-14 w-12 rounded-md object-cover" /> : <span className="h-14 w-12 rounded-md bg-muted" />}
                <Link to="/admin/products/$id" params={{ id: p.id }} className="min-w-40 flex-1 text-sm"><b className="block">{p.title}</b><span className="text-muted-foreground">{formatMoney(p.price)}</span></Link>
                {inTest ? <span className="inline-flex items-center gap-1 text-xs"><Check className="h-3.5 w-3.5" /> In test store</span> : <StatusBadge status="draft" />}
                {canEdit && <><button className={btnGhost} disabled={busy === p.id} onClick={() => void move(p, inTest ? "off" : "test")}>{inTest ? "Remove from Test" : "Publish to Test"}</button><button className={btn} disabled={busy === p.id} onClick={() => void move(p, "live")}>Publish to Main</button></>}
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
