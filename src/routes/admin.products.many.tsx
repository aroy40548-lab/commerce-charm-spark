import { useEffect, useRef, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, ImagePlus, Loader2, Merge, X } from "lucide-react";
import { toast } from "sonner";
import { adminListCollections, adminSaveProduct } from "@/lib/admin/products.functions";
import { adminTestProduct } from "@/lib/storeContent.functions";
import { SIZE_SETS, groupPhotos, uploadPhotos, type SizeSet } from "@/lib/photoPrep";
import { Card, Field, PageHeader, ReadOnlyNote, btn, btnGhost, inputCls, useCanEdit } from "@/components/admin/ui";

export const Route = createFileRoute("/admin/products/many")({ component: Many });

type Item = { key: string; title: string; price: string; files: File[]; views: string[]; state: "new" | "busy" | "done" | "failed"; id?: string; note?: string };

/** Many new products in one go: drop the photos, check names and prices, save them all as drafts or into the test store. */
function Many() {
  const canEdit = useCanEdit("products");
  const qc = useQueryClient();
  const collections = useQuery({ queryKey: ["admin-collections"], queryFn: () => adminListCollections() });
  const [items, setItems] = useState<Item[]>([]);
  const [shared, setShared] = useState({ price: "", mrp: "", collection: "", sizes: "S to XL" as SizeSet, stock: "0", place: "test" as "draft" | "test" });
  const [busy, setBusy] = useState(false);
  const [over, setOver] = useState(false);
  const urls = useRef<string[]>([]);
  useEffect(() => () => urls.current.forEach((u) => URL.revokeObjectURL(u)), []);
  useEffect(() => {
    if (!busy && !items.some((i) => i.state === "new")) return;
    const stay = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", stay);
    return () => window.removeEventListener("beforeunload", stay);
  }, [busy, items]);

  const add = (list: FileList | null) => {
    const files = Array.from(list ?? []).filter((f) => f.type.startsWith("image/"));
    if (!files.length) return;
    if (files.length > 200) { toast.error("Up to 200 photos at a time"); return; }
    setItems((cur) => [...cur, ...groupPhotos(files).map((g) => ({ key: crypto.randomUUID(), title: g.title, price: "", files: g.files, state: "new" as const, views: g.files.map((f) => { const u = URL.createObjectURL(f); urls.current.push(u); return u; }) }))]);
  };
  const patch = (key: string, p: Partial<Item>) => setItems((cur) => cur.map((i) => (i.key === key ? { ...i, ...p } : i)));
  const join = (n: number) => setItems((cur) => { const a = cur[n - 1]!, b = cur[n]!; return cur.flatMap((x, i) => (i === n ? [] : i === n - 1 ? [{ ...a, title: a.title || b.title, files: [...a.files, ...b.files], views: [...a.views, ...b.views] }] : [x])); });
  const open = items.filter((i) => i.state !== "done"), price = (i: Item) => Number(i.price || shared.price);
  const wrong = open.find((i) => !i.title.trim()) ? "Give every product a name." : open.find((i) => !(price(i) > 0)) ? "Give a price, for all or for each." : "";

  const saveAll = async () => {
    setBusy(true);
    let good = 0;
    for (const i of open) {
      patch(i.key, { state: "busy" });
      try {
        const photos = (await uploadPhotos(i.files, { onError: (m) => toast.error(m) })).filter((u): u is string => !!u);
        if (!photos.length) throw new Error("No photo arrived");
        const r = await adminSaveProduct({ data: {
          title: i.title.trim(), status: "draft", category_id: shared.collection || null, price: price(i), compare_at_price: shared.mrp ? Number(shared.mrp) : null,
          images: photos.map((url) => ({ url, alt: i.title.trim() })),
          variants: SIZE_SETS[shared.sizes].map((title) => ({ title, price: null, stock: Math.max(0, Math.floor(Number(shared.stock) || 0)) })),
        } });
        if (shared.place === "test") await adminTestProduct({ data: { id: r.id, to: "test" } });
        patch(i.key, { state: "done", id: r.id }); good++;
      } catch (e) { patch(i.key, { state: "failed", note: e instanceof Error ? e.message : "Didn't save" }); }
    }
    setBusy(false);
    void qc.invalidateQueries({ queryKey: ["admin-products"] });
    if (good) toast.success(`${good} product${good === 1 ? "" : "s"} saved ${shared.place === "test" ? "in the test store" : "as drafts"}`);
  };

  return (
    <div>
      <PageHeader back="/admin/products" title="Add many products" subtitle="Photos named skull-tee-1, skull-tee-2 become one product. Nothing shows in the main store until you publish it." />
      <ReadOnlyNote section="products" />
      {canEdit && (
        <div className="space-y-4">
          <label onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); add(e.dataTransfer.files); }}
            className={`grid min-h-36 cursor-pointer place-items-center rounded-xl border-2 border-dashed p-6 text-center text-sm ${over ? "border-foreground bg-muted" : "border-border bg-background"}`}>
            <span><ImagePlus className="mx-auto mb-2 h-6 w-6" /><b>Drop all photos here</b><br /><span className="text-muted-foreground">or tap to choose them</span></span>
            <input type="file" accept="image/*" multiple className="sr-only" disabled={busy} onChange={(e) => { add(e.target.files); e.target.value = ""; }} />
          </label>
          {items.length > 0 && (
            <>
              <Card title="Same for all">
                <fieldset disabled={busy} className="grid gap-3 sm:grid-cols-3">
                  <Field label="Price (₹)"><input type="number" min={1} value={shared.price} onChange={(e) => setShared({ ...shared, price: e.target.value })} className={inputCls} /></Field>
                  <Field label="Crossed-out price (₹)"><input type="number" min={0} value={shared.mrp} onChange={(e) => setShared({ ...shared, mrp: e.target.value })} className={inputCls} /></Field>
                  <Field label="Collection"><select value={shared.collection} onChange={(e) => setShared({ ...shared, collection: e.target.value })} className={inputCls}><option value="">None</option>{collections.data?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>
                  <Field label="Sizes"><select value={shared.sizes} onChange={(e) => setShared({ ...shared, sizes: e.target.value as SizeSet })} className={inputCls}>{Object.keys(SIZE_SETS).map((k) => <option key={k}>{k}</option>)}</select></Field>
                  <Field label="Stock of each size"><input type="number" min={0} value={shared.stock} onChange={(e) => setShared({ ...shared, stock: e.target.value })} className={inputCls} /></Field>
                  <Field label="Save to"><select value={shared.place} onChange={(e) => setShared({ ...shared, place: e.target.value as "draft" | "test" })} className={inputCls}><option value="test">Test store, to look first</option><option value="draft">Drafts, hidden</option></select></Field>
                </fieldset>
              </Card>
              <ul className="space-y-2">
                {items.map((i, n) => (
                  <li key={i.key} className="flex flex-wrap items-center gap-3 rounded-xl border border-border bg-background p-3 text-sm" data-item={i.state}>
                    <span className="flex gap-1">{i.views.slice(0, 4).map((u) => <img key={u} src={u} alt="" className="h-14 w-14 rounded-md bg-card object-contain" />)}{i.views.length > 4 && <span className="grid h-14 w-10 place-items-center text-xs text-muted-foreground">+{i.views.length - 4}</span>}</span>
                    {i.state === "done" ? <span className="flex min-w-0 flex-1 items-center gap-2"><Check className="h-4 w-4 text-emerald-600" /><Link to="/admin/products/$id" params={{ id: i.id! }} className="truncate font-medium underline underline-offset-2">{i.title}</Link></span> : (
                      <>
                        <input aria-label="Product name" value={i.title} disabled={busy} placeholder="Product name" onChange={(e) => patch(i.key, { title: e.target.value })} className={`${inputCls} min-w-40 flex-1`} />
                        <input aria-label="Price of this one" type="number" min={1} value={i.price} disabled={busy} placeholder={shared.price ? `₹${shared.price}` : "Price ₹"} onChange={(e) => patch(i.key, { price: e.target.value })} className={`${inputCls} !w-28`} />
                        {i.state === "busy" ? <Loader2 className="h-5 w-5 animate-spin" /> : <>
                          {n > 0 && items[n - 1]!.state !== "done" && <button type="button" disabled={busy} onClick={() => join(n)} title="Same product as the one above" aria-label="Join with the one above" className="grid h-9 w-9 place-items-center rounded-lg border border-border"><Merge className="h-4 w-4" /></button>}
                          <button type="button" disabled={busy} onClick={() => setItems((cur) => cur.filter((x) => x.key !== i.key))} aria-label="Leave out" className="grid h-9 w-9 place-items-center rounded-lg border border-border"><X className="h-4 w-4" /></button>
                        </>}
                      </>
                    )}
                    {i.state === "failed" && <p role="alert" className="w-full text-xs text-destructive">{i.note}. Press save to try again.</p>}
                  </li>
                ))}
              </ul>
              <div className="flex flex-wrap items-center gap-3">
                <button type="button" disabled={busy || !open.length || !!wrong} onClick={() => void saveAll()} className={btn}>{busy && <Loader2 className="h-4 w-4 animate-spin" />} Save {open.length || ""} product{open.length === 1 ? "" : "s"}</button>
                {items.some((i) => i.state === "done") && <a href="/test100" target="_blank" rel="noreferrer" className={btnGhost}>Open test store</a>}
                {wrong && open.length > 0 && <p className="text-sm text-muted-foreground">{wrong}</p>}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
