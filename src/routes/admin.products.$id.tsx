import { useEffect, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, Check, Copy, ExternalLink, ImagePlus, Loader2, Plus, Star, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import {
  adminDeleteProduct, adminDuplicateProduct, adminGetProduct, adminListCollections, adminSaveProduct,
} from "@/lib/admin/products.functions";
import { ProductExtras } from "@/components/admin/ProductExtras";
import { SizeChartEditor } from "@/components/admin/SizeChartEditor";
import { SIZE_SETS, uploadPhotos, type SizeSet } from "@/lib/photoPrep";
import { adminTestProduct } from "@/lib/storeContent.functions";
import { cleanChart, parseSizeChart, type SizeChart } from "@/lib/sizeChart";
import { Card, Field, PageHeader, ReadOnlyNote, Spinner, btn, btnDanger, btnGhost, inputCls, useAction, useCanEdit } from "@/components/admin/ui";

export const Route = createFileRoute("/admin/products/$id")({ component: ProductPage });

type Variant = { id?: string; title: string; sku: string; price: string; compare_at_price: string; stock: number; was?: number };
type Place = "draft" | "test" | "active" | "archived";
type Form = {
  title: string; handle: string; description: string; place: Place; category_id: string | null;
  product_type: string; tags: string; price: string; compare_at_price: string; option_name: string;
  seo_title: string; seo_description: string; images: Array<{ url: string; alt: string }>; variants: Variant[];
};

const BLANK: Form = {
  title: "", handle: "", description: "", place: "draft", category_id: null, product_type: "", tags: "", price: "", compare_at_price: "",
  option_name: "Size", seo_title: "", seo_description: "", images: [],
  variants: ["S", "M", "L", "XL"].map((t) => ({ title: t, sku: "", price: "", compare_at_price: "", stock: 0 })),
};

function ProductPage() {
  const { id } = Route.useParams();
  const isNew = id === "new";
  const navigate = useNavigate();
  const canEdit = useCanEdit("products");
  const { busy, run } = useAction();
  const product = useQuery({ queryKey: ["admin-product", id], enabled: !isNew, queryFn: () => adminGetProduct({ data: { id } }) });
  const collections = useQuery({ queryKey: ["admin-collections"], queryFn: () => adminListCollections() });
  const [f, setF] = useState<Form | null>(isNew ? BLANK : null);
  const [uploading, setUploading] = useState(0);
  const [chart, setChartOnly] = useState<SizeChart | null>(null);
  const [dirty, setDirty] = useState(false);
  const [over, setOver] = useState(false);
  const [drag, setDrag] = useState<number | null>(null);
  const [allStock, setAllStock] = useState("");
  const setChart: typeof setChartOnly = (v) => { setDirty(true); setChartOnly(v); };
  // Closing the tab with unsaved work asks first.
  useEffect(() => {
    if (!dirty) return;
    const stay = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", stay);
    return () => window.removeEventListener("beforeunload", stay);
  }, [dirty]);

  useEffect(() => {
    const p = product.data;
    if (!p) return;
    const s = (n: number | null) => (n == null ? "" : String(n));
    setF({
      title: p.title, handle: p.handle, description: p.description, place: p.inTest ? "test" : (p.status as Place), category_id: p.category_id,
      product_type: p.product_type, tags: p.tags.join(", "), price: s(p.price), compare_at_price: s(p.compare_at_price), option_name: p.option_name,
      seo_title: p.seo_title ?? "", seo_description: p.seo_description ?? "",
      images: p.product_images.map((i) => ({ url: i.url, alt: i.alt ?? "" })),
      variants: p.product_variants.map((v) => ({ id: v.id, title: v.title, sku: v.sku ?? "", price: s(v.price), compare_at_price: s(v.compare_at_price), stock: v.stock, was: v.stock })),
    });
    setDirty(false);
    setChartOnly(parseSizeChart((p as { size_chart?: unknown }).size_chart));
  }, [product.data]);

  if (!f) return <Spinner />;
  const set = <K extends keyof Form>(k: K, v: Form[K]) => { setDirty(true); setF((cur) => (cur ? { ...cur, [k]: v } : cur)); };
  const setVariant = (i: number, patch: Partial<Variant>) => set("variants", f.variants.map((v, j) => (j === i ? { ...v, ...patch } : v)));
  const num = (s: string) => (s.trim() === "" ? null : Number(s));

  const upload = async (files: FileList | File[] | null) => {
    const list = Array.from(files ?? []);
    if (!list.length) return;
    setUploading((n) => n + list.length);
    const urls = await uploadPhotos(list, { onDone: () => setUploading((n) => n - 1), onError: (m) => toast.error(m) });
    const added = urls.flatMap((url) => (url ? [{ url, alt: f.title }] : []));
    if (added.length) { setDirty(true); setF((cur) => (cur ? { ...cur, images: [...cur.images, ...added] } : cur)); }
  };
  const place = (from: number, to: number) => { const l = [...f.images], [x] = l.splice(from, 1); l.splice(to, 0, x!); set("images", l); };

  const move = (i: number, d: number) => {
    const imgs = [...f.images];
    const [x] = imgs.splice(i, 1);
    imgs.splice(i + d, 0, x!);
    set("images", imgs);
  };

  const missing = [
    [f.images.length > 0, "At least one photo"], [Number(f.price) > 0, "A price"], [f.variants.some((v) => Number(v.stock) > 0), "Stock for at least one size"],
    [!!f.category_id, "A collection, so shoppers find it"], [f.description.trim().length >= 20, "A description"], [!!chart, "A size chart"],
  ] as Array<[boolean, string]>;
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (f.place === "active" && missing.slice(0, 3).some(([ok]) => !ok) && !confirm(`Still missing: ${missing.filter(([ok]) => !ok).map(([, t]) => t.toLowerCase()).join(", ")}.\n\nShow it in the main store anyway?`)) return;
    const res = await run("save", async () => {
      const r = await adminSaveProduct({
      data: {
        ...(isNew ? {} : { id }),
        title: f.title, handle: f.handle, description: f.description, status: f.place === "test" ? "draft" : f.place, category_id: f.category_id,
        product_type: f.product_type, tags: f.tags.split(",").map((t) => t.trim()).filter(Boolean),
        price: Number(f.price || 0), compare_at_price: num(f.compare_at_price), option_name: f.option_name,
        seo_title: f.seo_title || null, seo_description: f.seo_description || null,
        images: f.images.map((i) => ({ url: i.url, alt: i.alt || null })),
        variants: f.variants.map((v) => ({ ...(v.id ? { id: v.id } : {}), title: v.title, sku: v.sku || null, price: num(v.price), compare_at_price: num(v.compare_at_price), stock: Number(v.stock) || 0, ...(v.was !== undefined ? { was: v.was } : {}) })),
        size_chart: cleanChart(chart),
      },
      });
      const wasTest = !!product.data?.inTest;
      if ((f.place === "test") !== wasTest) await adminTestProduct({ data: { id: r.id, to: f.place === "test" ? "test" : "off" } });
      return r;
    }, f.place === "test" ? "Saved in the test store only" : f.place === "active" ? "Saved in the main store" : "Product saved", ["admin-products", "admin-product", "products", "product", "categories", "product-extras"]);
    if (res) setDirty(false);
    if (res && isNew) navigate({ to: "/admin/products/$id", params: { id: res.id }, replace: true });
  };

  return (
    <form onSubmit={save}>
      <PageHeader
        back="/admin/products"
        title={isNew ? "Add product" : f.title || "Product"}
        action={
          <>
            {!isNew && f.place === "test" && product.data?.inTest && <a href={`/test100?to=${encodeURIComponent(`/product/${f.handle}`)}`} target="_blank" rel="noreferrer" className={btnGhost}><ExternalLink className="h-4 w-4" /> See in test store</a>}
            {!isNew && f.place === "active" && <a href={`/product/${f.handle}`} target="_blank" rel="noreferrer" className={btnGhost}><ExternalLink className="h-4 w-4" /> View</a>}
            {!isNew && canEdit && (
              <button type="button" disabled={!!busy} className={btnGhost} onClick={async () => {
                const r = await run("dup", () => adminDuplicateProduct({ data: { id } }), "Duplicated as a draft", ["admin-products"]);
                if (r) navigate({ to: "/admin/products/$id", params: { id: r.id } });
              }}><Copy className="h-4 w-4" /> Duplicate</button>
            )}
            {canEdit && <button disabled={!!busy || uploading > 0} className={btn}>{busy === "save" && <Loader2 className="h-4 w-4 animate-spin" />} {f.place === "test" ? "Save to test store" : f.place === "active" ? "Save to main store" : "Save"}</button>}
          </>
        }
      />
      <ReadOnlyNote section="products" />
      <fieldset disabled={!canEdit} className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="space-y-4">
          <Card>
            <div className="space-y-3">
              <Field label="Title"><input required value={f.title} onChange={(e) => set("title", e.target.value)} placeholder="Chaos Skull Tee" className={inputCls} /></Field>
              <Field label="Description"><textarea value={f.description} onChange={(e) => set("description", e.target.value)} rows={6} className={inputCls} /></Field>
            </div>
          </Card>

          <Card title="Photos" action={uploading > 0 && <span className="flex items-center gap-1 text-xs text-muted-foreground"><Loader2 className="h-3 w-3 animate-spin" /> Uploading {uploading}…</span>}>
            <div className={`grid grid-cols-3 gap-2 rounded-lg sm:grid-cols-5 ${over ? "outline-dashed outline-2 outline-offset-4 outline-foreground" : ""}`} data-photos tabIndex={-1}
              onDragOver={(e) => { if (canEdit && e.dataTransfer.types.includes("Files")) { e.preventDefault(); setOver(true); } }} onDragLeave={() => setOver(false)}
              onDrop={(e) => { if (!canEdit || !e.dataTransfer.files.length) return; e.preventDefault(); setOver(false); void upload(e.dataTransfer.files); }}
              onPaste={(e) => { if (canEdit && e.clipboardData.files.length) { e.preventDefault(); void upload(e.clipboardData.files); } }}>
              {f.images.map((img, i) => (
                <div key={img.url + i} draggable={canEdit} onDragStart={(e) => { setDrag(i); e.dataTransfer.effectAllowed = "move"; }} onDragEnd={() => setDrag(null)}
                  onDragOver={(e) => { if (drag !== null) e.preventDefault(); }} onDrop={(e) => { if (drag === null) return; e.preventDefault(); e.stopPropagation(); if (drag !== i) place(drag, i); setDrag(null); }}
                  className={`group relative overflow-hidden rounded-lg border bg-card ${i === 0 ? "col-span-2 row-span-2" : ""} ${drag === i ? "border-foreground opacity-40" : "border-border"} ${canEdit ? "cursor-grab" : ""}`}>
                  <img src={img.url} alt="" draggable={false} className="aspect-square w-full object-contain" />
                  {i === 0 && <span className="absolute left-1 top-1 rounded bg-background/90 px-1.5 py-0.5 text-[11px] font-medium">Main photo</span>}
                  {canEdit && (
                    <div className="absolute inset-x-1 bottom-1 flex justify-center gap-1">
                      {i > 0 && <button type="button" onClick={() => place(i, 0)} aria-label="Make main photo" title="Make main photo" className="grid h-7 w-7 place-items-center rounded bg-background/90"><Star className="h-3.5 w-3.5" /></button>}
                      {i > 0 && <button type="button" onClick={() => move(i, -1)} aria-label="Move earlier" className="grid h-7 w-7 place-items-center rounded bg-background/90"><ArrowUp className="h-3.5 w-3.5 -rotate-90" /></button>}
                      {i < f.images.length - 1 && <button type="button" onClick={() => move(i, 1)} aria-label="Move later" className="grid h-7 w-7 place-items-center rounded bg-background/90"><ArrowDown className="h-3.5 w-3.5 -rotate-90" /></button>}
                      <button type="button" onClick={() => set("images", f.images.filter((_, j) => j !== i))} aria-label="Remove photo" className="grid h-7 w-7 place-items-center rounded bg-background/90 text-destructive"><X className="h-3.5 w-3.5" /></button>
                    </div>
                  )}
                </div>
              ))}
              {canEdit && (
                <label className="grid aspect-square cursor-pointer place-items-center rounded-lg border border-dashed border-border text-muted-foreground hover:bg-muted/50">
                  <span className="flex flex-col items-center gap-1 text-xs"><ImagePlus className="h-5 w-5" /> Add photos</span>
                  <input type="file" accept="image/*" multiple className="hidden" onChange={(e) => { void upload(e.target.files); e.target.value = ""; }} />
                </label>
              )}
            </div>
            <p className="mt-2 text-[11px] text-muted-foreground">Drop photos here, or paste them. Drag to change the order; the star makes one the main photo. Big photos are made light by themselves.</p>
          </Card>

          <Card title="Pricing">
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Price (₹)"><input required type="number" min={0} step="1" value={f.price} onChange={(e) => set("price", e.target.value)} className={inputCls} /></Field>
              <Field label="Compare-at price (₹)" hint="Shown crossed out, e.g. MRP"><input type="number" min={0} step="1" value={f.compare_at_price} onChange={(e) => set("compare_at_price", e.target.value)} className={inputCls} /></Field>
            </div>
          </Card>

          <Card title="Variants & stock">
            <div className="sm:w-48"><Field label="Option name"><input value={f.option_name} onChange={(e) => set("option_name", e.target.value)} className={inputCls} /></Field></div>
            {canEdit && (
              <div className="mt-3 flex flex-wrap items-end gap-2">
                <div className="flex flex-wrap gap-1.5" role="group" aria-label="Ready size sets">
                  {(Object.keys(SIZE_SETS) as SizeSet[]).map((k) => <button key={k} type="button" className="min-h-9 rounded-lg border border-border px-3 text-xs hover:bg-muted" onClick={() => {
                    // Sizes that are already there keep their stock, price and history.
                    set("variants", SIZE_SETS[k].map((t) => f.variants.find((v) => v.title.trim().toLowerCase() === t.toLowerCase()) ?? { title: t, sku: "", price: "", compare_at_price: "", stock: 0 }));
                  }}>{k}</button>)}
                </div>
                <span className="ml-auto flex items-center gap-2 text-xs">Same stock for all <input type="number" min={0} aria-label="Same stock for all sizes" value={allStock} onChange={(e) => { setAllStock(e.target.value); if (e.target.value !== "") set("variants", f.variants.map((v) => ({ ...v, stock: Math.max(0, Math.floor(Number(e.target.value))) }))); }} className={`${inputCls} !w-20`} /></span>
              </div>
            )}
            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[520px] text-sm">
                <thead className="text-left text-xs text-muted-foreground">
                  <tr><th className="pb-2 pr-2">{f.option_name || "Option"}</th><th className="pb-2 pr-2">Stock</th><th className="pb-2 pr-2">Price override</th><th className="pb-2 pr-2">SKU</th><th /></tr>
                </thead>
                <tbody>
                  {f.variants.map((v, i) => (
                    <tr key={v.id ?? i}>
                      <td className="py-1 pr-2"><input required value={v.title} onChange={(e) => setVariant(i, { title: e.target.value })} className={inputCls} /></td>
                      <td className="py-1 pr-2"><input type="number" min={0} value={v.stock} onChange={(e) => setVariant(i, { stock: Number(e.target.value) })} className={`${inputCls} w-24`} /></td>
                      <td className="py-1 pr-2"><input type="number" min={0} value={v.price} placeholder={f.price || "—"} onChange={(e) => setVariant(i, { price: e.target.value })} className={`${inputCls} w-28`} /></td>
                      <td className="py-1 pr-2"><input value={v.sku} onChange={(e) => setVariant(i, { sku: e.target.value })} className={inputCls} /></td>
                      <td className="py-1">{f.variants.length > 1 && <button type="button" onClick={() => set("variants", f.variants.filter((_, j) => j !== i))} aria-label="Remove variant" className="grid h-9 w-9 place-items-center text-muted-foreground"><Trash2 className="h-4 w-4" /></button>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {canEdit && <button type="button" onClick={() => set("variants", [...f.variants, { title: "", sku: "", price: "", compare_at_price: "", stock: 0 }])} className={`${btnGhost} mt-2`}><Plus className="h-4 w-4" /> Add variant</button>}
          </Card>

          <SizeChartEditor chart={chart} setChart={setChart} sizes={f.variants.map((v) => v.title.trim()).filter(Boolean)} canEdit={canEdit} />

          {!isNew && product.data && (
            <ProductExtras id={id} canEdit={canEdit}
              initialPaired={(product.data as { paired_product_ids?: string[] }).paired_product_ids ?? []}
              initialBundle={(product.data as { bundle_discount_percent?: number | null }).bundle_discount_percent ?? null} />
          )}
          <Card title="Search engine listing">
            <div className="space-y-3">
              <Field label="URL handle" hint={`zankyo.in/product/${f.handle || "(from title)"}`}><input value={f.handle} onChange={(e) => set("handle", e.target.value)} className={inputCls} /></Field>
              <Field label="Page title"><input value={f.seo_title} onChange={(e) => set("seo_title", e.target.value)} placeholder={f.title} className={inputCls} /></Field>
              <Field label="Meta description"><textarea value={f.seo_description} onChange={(e) => set("seo_description", e.target.value)} rows={2} className={inputCls} /></Field>
            </div>
          </Card>
        </div>

        <div className="space-y-4">
          <Card title="Where to show it">
            <div className="space-y-1.5" role="radiogroup" aria-label="Where to show it">
              {([["draft", "Nowhere yet", "Saved as a draft, only here in the admin."], ["test", "Test store", "Only browsers that opened the test store see it. Try it there first."], ["active", "Main store", "Every shopper sees it and can buy it."], ["archived", "Archive", "Taken out of the store, kept for later."]] as const).map(([v, l, h]) => (
                <label key={v} className={`flex cursor-pointer gap-3 rounded-lg border p-3 text-sm ${f.place === v ? "border-foreground" : "border-border"}`}>
                  <input type="radio" name="place" value={v} checked={f.place === v} onChange={() => set("place", v)} className="mt-0.5 h-4 w-4" />
                  <span><b className="block font-semibold">{l}</b><span className="text-xs text-muted-foreground">{h}</span></span>
                </label>
              ))}
            </div>
          </Card>
          <Card title="Ready for the store?">
            <ul className="space-y-1.5 text-sm">{missing.map(([ok, t]) => <li key={t} className={`flex items-start gap-2 ${ok ? "text-muted-foreground" : ""}`}>{ok ? <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" /> : <X className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />}{t}</li>)}</ul>
          </Card>
          <Card title="Organisation">
            <div className="space-y-3">
              <Field label="Collection">
                <select value={f.category_id ?? ""} onChange={(e) => set("category_id", e.target.value || null)} className={inputCls}>
                  <option value="">None</option>
                  {collections.data?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </Field>
              <Field label="Product type"><input value={f.product_type} onChange={(e) => set("product_type", e.target.value)} placeholder="T-shirt" className={inputCls} /></Field>
              <Field label="Tags" hint="Comma separated"><input value={f.tags} onChange={(e) => set("tags", e.target.value)} placeholder="y2k, oversized" className={inputCls} /></Field>
            </div>
          </Card>
          {!isNew && canEdit && (
            <button type="button" disabled={!!busy} className={`${btnDanger} w-full`} onClick={async () => {
              if (!confirm("Delete this product for good? Past orders keep their details. Tip: Archive instead to hide it.")) return;
              if (await run("del", () => adminDeleteProduct({ data: { id } }), "Product deleted", ["admin-products"])) navigate({ to: "/admin/products" });
            }}><Trash2 className="h-4 w-4" /> Delete product</button>
          )}
        </div>
      </fieldset>
    </form>
  );
}
