import { useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { History, Loader2, Search } from "lucide-react";
import { toast } from "sonner";
import { SheetTools } from "@/components/admin/SheetTools";
import { adminBulkEdit, adminBulkSizes, adminInventory, adminStockHistory } from "@/lib/admin/products.functions";
import { changed, planBulk, type BulkChange } from "@/lib/bulkEdit";
import { Empty, Field, PageHeader, ReadOnlyNote, Spinner, Tabs, btn, btnGhost, dateTime, inr, inputCls, useAction, useCanEdit } from "@/components/admin/ui";

type Filter = "all" | "low" | "out";
export const Route = createFileRoute("/admin/inventory")({
  validateSearch: (s: Record<string, unknown>): { filter?: Filter | undefined } => ({
    filter: ["low", "out"].includes(String(s["filter"])) ? (s["filter"] as Filter) : undefined,
  }),
  component: Inventory,
});

const KEYS = ["admin-inventory", "admin-dashboard", "admin-products", "admin-product"];
type Row = Awaited<ReturnType<typeof adminInventory>>["rows"][number];

function Inventory() {
  const { filter = "all" } = Route.useSearch();
  const navigate = useNavigate({ from: "/admin/inventory" });
  const [q, setQ] = useState("");
  const [history, setHistory] = useState<string | null>(null);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const canEdit = useCanEdit("products");
  const res = useQuery({ queryKey: ["admin-inventory", filter, q], queryFn: () => adminInventory({ data: { filter, q } }) });
  const rows = [...(res.data?.rows ?? [])].sort((a, b) => a.product.localeCompare(b.product));
  // Only what is on screen can be changed, so a search never hides something that is still ticked.
  const chosen = rows.filter((r) => picked.has(r.id)), all = rows.length > 0 && chosen.length === rows.length;
  const tick = (ids: string[], on: boolean) => setPicked((cur) => { const n = new Set(cur); ids.forEach((i) => (on ? n.add(i) : n.delete(i))); return n; });

  return (
    <div className={chosen.length ? "pb-72 lg:pb-52" : ""}>
      <PageHeader title="Inventory" subtitle="Change one size right here, or tick several (or all) and change them together." action={<SheetTools canEdit={canEdit} />} />
      <ReadOnlyNote section="products" />
      <Tabs value={filter} onChange={(v) => navigate({ search: { filter: v === "all" ? undefined : v } })} options={[["all", "All"], ["low", `Low stock${res.data ? ` (${res.data.threshold} or less)` : ""}`], ["out", "Sold out"]]} />
      <div className="relative mb-3">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search products" className={`${inputCls} pl-9`} />
      </div>
      {res.isLoading ? <Spinner /> : !rows.length ? <Empty>Nothing here.</Empty> : (
        <div className="overflow-x-auto rounded-xl border border-border bg-background">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-left text-xs text-muted-foreground">
              <tr>
                {canEdit && <th className="w-10 px-3 py-2.5"><input type="checkbox" className="h-4 w-4" aria-label="Select all" checked={all} ref={(e) => { if (e) e.indeterminate = chosen.length > 0 && !all; }} onChange={(e) => tick(rows.map((r) => r.id), e.target.checked)} /></th>}
                <th className="px-3 py-2.5">{chosen.length ? `${chosen.length} of ${rows.length} selected` : `${rows.length} sizes`}</th><th className="px-2 py-2.5">Price ₹</th><th className="px-2 py-2.5">Stock</th><th className="hidden w-10 sm:table-cell" />
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {rows.map((v, i) => {
                const start = rows[i - 1]?.productId !== v.productId, mates = rows.filter((r) => r.productId === v.productId).map((r) => r.id);
                return (
                  <tr key={v.id} className={picked.has(v.id) ? "bg-muted/50" : ""}>
                    {canEdit && <td className="px-3 py-2"><input type="checkbox" className="h-4 w-4" aria-label={`Select ${v.product} ${v.title}`} checked={picked.has(v.id)} onChange={(e) => tick([v.id], e.target.checked)} /></td>}
                    <td className="px-3 py-2">
                      <div className="flex items-center gap-3">
                        {v.image ? <img src={v.image} alt="" className="hidden h-10 w-10 shrink-0 rounded-md object-cover sm:block" /> : <div className="hidden h-10 w-10 shrink-0 rounded-md bg-muted sm:block" />}
                        <div className="min-w-0">
                          <Link to="/admin/products/$id" params={{ id: v.productId }} className="block font-medium">{v.product}</Link>
                          <span className="text-xs text-muted-foreground">{v.title}{v.sku ? `, ${v.sku}` : ""}{v.status !== "active" ? `, ${v.status}` : ""}</span>
                          {start && canEdit && mates.length > 1 && <button type="button" onClick={() => tick(mates, !mates.every((m) => picked.has(m)))} className="ml-2 whitespace-nowrap text-xs underline underline-offset-2">{mates.every((m) => picked.has(m)) ? "Unselect" : "Select"} all sizes</button>}
                        </div>
                      </div>
                      {history === v.id && <StockHistory variantId={v.id} />}
                    </td>
                    <td className="px-1 py-2 sm:px-2"><Cell key={`p${v.price}`} v={v} what="price" disabled={!canEdit} /></td>
                    <td className="px-1 py-2 sm:px-2"><Cell key={`s${v.stock}`} v={v} what="stock" disabled={!canEdit} low={v.stock <= (res.data?.threshold ?? 3)} /></td>
                    <td className="hidden px-1 sm:table-cell"><button onClick={() => setHistory(history === v.id ? null : v.id)} aria-label="Stock history" className="grid h-9 w-9 place-items-center rounded-lg text-muted-foreground"><History className="h-4 w-4" /></button></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {canEdit && chosen.length > 0 && <Together rows={chosen} done={() => setPicked(new Set())} />}
    </div>
  );
}

/** One number in the table: type, press Enter. */
function Cell({ v, what, disabled, low }: { v: Row; what: "price" | "stock"; disabled: boolean; low?: boolean }) {
  const now = v[what];
  const [val, setVal] = useState(String(now));
  const { busy, run } = useAction();
  const save = () => {
    const n = Number(val);
    if (val.trim() === "" || !Number.isInteger(n) || n < (what === "price" ? 1 : 0) || n === now) { setVal(String(now)); return; }
    void run("s", () => adminBulkEdit({ data: { ids: [v.id], [what]: { mode: "set", value: n } } }), what === "price" ? "Price changed" : "Stock changed", KEYS).then((r) => { if (!r) setVal(String(now)); });
  };
  return <input type="number" min={what === "price" ? 1 : 0} value={val} disabled={disabled || !!busy} aria-label={`${what === "price" ? "Price" : "Stock"} of ${v.product} ${v.title}`} onChange={(e) => setVal(e.target.value)} onBlur={save} onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }} className={`${inputCls} w-[4.6rem] !px-2 text-right sm:w-full sm:min-w-20 ${what === "stock" ? (now === 0 ? "border-destructive/50 text-destructive" : low ? "border-amber-500/60" : "") : ""}`} />;
}

/** The bar at the bottom for all ticked sizes, with a preview before anything is saved. */
function Together({ rows, done }: { rows: Row[]; done: () => void }) {
  const { busy, run } = useAction();
  const [price, setPrice] = useState({ mode: "", value: "" });
  const [mrp, setMrp] = useState({ mode: "", value: "" });
  const [stock, setStock] = useState({ mode: "", value: "" });
  const [size, setSize] = useState({ mode: "", title: "", stock: "" });
  const products = new Set(rows.map((r) => r.productId)).size;
  const sizes = async () => {
    const mode = size.mode as "rename" | "add" | "remove";
    if (mode === "remove" && !confirm(`Take away ${rows.length} size${rows.length === 1 ? "" : "s"} for good? Old orders keep their details.`)) return;
    const r = await run("size", () => adminBulkSizes({ data: { ids: rows.map((x) => x.id), mode, title: size.title, stock: Math.max(0, Math.floor(Number(size.stock) || 0)) } }), undefined, KEYS);
    if (!r) return;
    toast[r.done ? "success" : "error"](`${r.done} done${r.skipped ? `, ${r.skipped} left out (${mode === "remove" ? "a product keeps at least one size" : "that size is already there"})` : ""}`);
    setSize({ mode: "", title: "", stock: "" }); done();
  };
  const num = (s: string) => (s.trim() === "" || !Number.isFinite(Number(s)) ? null : Number(s));
  const less = (m: string) => m.startsWith("-");
  const change: BulkChange = {};
  const p = num(price.value), m = num(mrp.value), s = num(stock.value);
  if (price.mode && p !== null) change.price = { mode: price.mode.replace("-", "") as "set" | "add" | "percent", value: less(price.mode) ? -Math.abs(p) : p };
  if (mrp.mode === "clear") change.mrp = { mode: "clear", value: 0 };
  else if (mrp.mode && m !== null) change.mrp = { mode: "set", value: m };
  if (stock.mode && s !== null) change.stock = { mode: stock.mode.replace("-", "") as "set" | "add", value: less(stock.mode) ? -Math.abs(s) : s };
  const ready = !!(change.price || change.mrp || change.stock);
  const plan = ready ? planBulk(rows, change).filter(changed) : [], name = new Map(rows.map((r) => [r.id, `${r.product} ${r.title}`]));
  const box = "grid grid-cols-[minmax(0,1fr)_96px] gap-2";
  const apply = async () => {
    if (!confirm(`Change ${plan.length} size${plan.length === 1 ? "" : "s"} now? This shows in the store at once.`)) return;
    if (await run("bulk", () => adminBulkEdit({ data: { ids: rows.map((r) => r.id), ...change } }), `${plan.length} changed`, KEYS)) done();
  };
  return (
    <div className="fixed inset-x-0 bottom-14 z-40 max-h-[70svh] overflow-auto border-t border-border bg-background p-4 shadow-2xl lg:bottom-0 lg:left-60" role="region" aria-label="Change selected sizes">
      <div className="mx-auto max-w-6xl">
        <div className="mb-3 flex items-center justify-between gap-3"><p className="text-sm font-semibold">Change {rows.length} selected size{rows.length === 1 ? "" : "s"}</p><button type="button" onClick={done} className="min-h-9 text-sm underline underline-offset-4">Clear selection</button></div>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Field label="Price"><span className={box}><select aria-label="Price change" value={price.mode} onChange={(e) => setPrice({ ...price, mode: e.target.value })} className={inputCls}><option value="">Leave as it is</option><option value="set">Set to ₹</option><option value="add">Raise by ₹</option><option value="-add">Lower by ₹</option><option value="percent">Raise by %</option><option value="-percent">Lower by %</option></select><input type="number" min={0} aria-label="Price amount" disabled={!price.mode} value={price.value} onChange={(e) => setPrice({ ...price, value: e.target.value })} className={inputCls} /></span></Field>
          <Field label="Crossed-out price (MRP)"><span className={box}><select aria-label="MRP change" value={mrp.mode} onChange={(e) => setMrp({ ...mrp, mode: e.target.value })} className={inputCls}><option value="">Leave as it is</option><option value="set">Set to ₹</option><option value="clear">Remove</option></select><input type="number" min={0} aria-label="MRP amount" disabled={mrp.mode !== "set"} value={mrp.value} onChange={(e) => setMrp({ ...mrp, value: e.target.value })} className={inputCls} /></span></Field>
          <Field label="Stock"><span className={box}><select aria-label="Stock change" value={stock.mode} onChange={(e) => setStock({ ...stock, mode: e.target.value })} className={inputCls}><option value="">Leave as it is</option><option value="set">Set to</option><option value="add">Add</option><option value="-add">Take away</option></select><input type="number" min={0} step={1} aria-label="Stock amount" disabled={!stock.mode} value={stock.value} onChange={(e) => setStock({ ...stock, value: e.target.value })} className={inputCls} /></span></Field>
          <Field label="Sizes"><span className="flex flex-wrap gap-2 sm:flex-nowrap"><select aria-label="Size change" value={size.mode} onChange={(e) => setSize({ ...size, mode: e.target.value })} className={inputCls}><option value="">Leave as they are</option><option value="add">Add a size to {products} product{products === 1 ? "" : "s"}</option><option value="rename">Rename to</option><option value="remove">Take these away</option></select>
            {(size.mode === "add" || size.mode === "rename") && <input aria-label="Size name" value={size.title} onChange={(e) => setSize({ ...size, title: e.target.value })} placeholder="XXL" maxLength={60} className={`${inputCls} !w-20`} />}
            {size.mode === "add" && <input type="number" min={0} aria-label="Stock of the new size" value={size.stock} onChange={(e) => setSize({ ...size, stock: e.target.value })} placeholder="Stock" className={`${inputCls} !w-20`} />}</span></Field>
        </div>
        {size.mode && <div className="mt-3 flex items-center justify-between gap-3 rounded-lg bg-muted px-3 py-2 text-sm"><span>{size.mode === "add" ? `Products that already have this size are left as they are.` : size.mode === "rename" ? "Each chosen size gets this name." : "Chosen sizes go away."}</span><button type="button" disabled={!!busy || (size.mode !== "remove" && !size.title.trim())} onClick={() => void sizes()} className={btn}>{busy === "size" && <Loader2 className="h-4 w-4 animate-spin" />} {size.mode === "add" ? "Add size" : size.mode === "rename" ? "Rename" : "Take away"}</button></div>}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <p className="min-w-0 flex-1 text-xs leading-5 text-muted-foreground" data-preview>
            {!ready ? "Choose what to change. You see the result here first." : !plan.length ? "Nothing would change." : <>{plan.slice(0, 2).map((x) => `${name.get(x.id)}: ${[x.newPrice !== x.price ? `${inr(x.price)} to ${inr(x.newPrice)}` : "", x.newMrp !== x.mrp ? `MRP ${x.newMrp === null ? "removed" : inr(x.newMrp)}` : "", x.newStock !== x.stock ? `stock ${x.stock} to ${x.newStock}` : ""].filter(Boolean).join(", ")}`).join(". ")}{plan.length > 2 ? `. And ${plan.length - 2} more.` : ""}</>}
          </p>
          <div className="flex gap-2"><button type="button" onClick={done} className={btnGhost}>Cancel</button><button type="button" disabled={!plan.length || !!busy} onClick={() => void apply()} className={btn}>{busy && <Loader2 className="h-4 w-4 animate-spin" />} Change {plan.length || ""}</button></div>
        </div>
      </div>
    </div>
  );
}

function StockHistory({ variantId }: { variantId: string }) {
  const q = useQuery({ queryKey: ["stock-history", variantId], queryFn: () => adminStockHistory({ data: { variantId } }) });
  if (q.isLoading) return <p className="mt-2 text-xs text-muted-foreground">Loading…</p>;
  if (!q.data?.length) return <p className="mt-2 text-xs text-muted-foreground">No changes recorded yet.</p>;
  return (
    <ul className="mt-2 space-y-1 rounded-lg bg-muted/50 p-2 text-xs">
      {q.data.map((h) => (
        <li key={h.id} className="flex gap-2">
          <span className={`w-10 font-semibold ${h.delta > 0 ? "text-emerald-700 dark:text-emerald-300" : "text-destructive"}`}>{h.delta > 0 ? `+${h.delta}` : h.delta}</span>
          <span className="min-w-0 flex-1 truncate">{h.reason}, now {h.stock_after}</span>
          <span className="text-muted-foreground">{dateTime(h.created_at)}{h.actor && h.actor !== "system" ? `, ${h.actor}` : ""}</span>
        </li>
      ))}
    </ul>
  );
}
