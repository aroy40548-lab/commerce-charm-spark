import { useRef, useState } from "react";
import { FileSpreadsheet, Loader2, Upload } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { adminApplySheet, adminSheet } from "@/lib/admin/products.functions";
import { HEAD, compare } from "@/lib/productSheet";
import { btn, btnGhost, useAction } from "@/components/admin/ui";

const KEYS = ["admin-inventory", "admin-products", "admin-product", "admin-dashboard"];
type Found = ReturnType<typeof compare>;

/** All products to Excel, change them there, and bring them back with a preview first. */
export function SheetTools({ canEdit }: { canEdit: boolean }) {
  const { busy, run } = useAction();
  const file = useRef<HTMLInputElement>(null);
  const [found, setFound] = useState<Found | null>(null);
  const out = () => run("out", async () => {
    const [rows, { makeXlsx }, { save }] = await Promise.all([adminSheet(), import("@/lib/export/xlsx"), import("@/lib/export/pdf")]);
    save(makeXlsx([{ name: "Products", head: HEAD, widths: [38, 36, 10, 20, 11, 11, 9, 11, 20], rows: rows.map((r) => [r.id, r.product, r.size, r.sku, r.price, r.mrp, r.stock, r.status, r.collection]) }]), `ZANKYO products ${new Date().toISOString().slice(0, 10)}.xlsx`, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
  }, "Excel file saved");
  const read = (f: File | undefined) => { if (f) void run("in", async () => { const { readSheet } = await import("@/lib/export/readSheet"); const [rows, store] = await Promise.all([readSheet(f), adminSheet()]); setFound(compare(rows, store)); }); };
  const apply = async () => {
    if (!found) return;
    const ok = await run("save", async () => {
      const rows = found.changes.map((c) => ({ id: c.line.id, ...c.next }));
      for (let i = 0; i < rows.length; i += 200) await adminApplySheet({ data: { rows: rows.slice(i, i + 200), fresh: [] } });
      for (let i = 0; i < found.fresh.length; i += 20) await adminApplySheet({ data: { rows: [], fresh: found.fresh.slice(i, i + 20) } });
      return true;
    }, "The sheet is in the store", KEYS);
    if (ok) setFound(null);
  };
  const n = (found?.changes.length ?? 0) + (found?.fresh.length ?? 0);
  return (
    <>
      <button type="button" disabled={!!busy} onClick={() => void out()} className={btnGhost}>{busy === "out" ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileSpreadsheet className="h-4 w-4" />} Excel</button>
      {canEdit && <button type="button" disabled={!!busy} onClick={() => file.current?.click()} className={btnGhost}>{busy === "in" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />} Import</button>}
      <input ref={file} type="file" accept=".xlsx,.csv" className="hidden" data-sheet onChange={(e) => { read(e.target.files?.[0]); e.target.value = ""; }} />
      <Dialog open={!!found} onOpenChange={(o) => { if (!o) setFound(null); }}>
        <DialogContent className="max-h-[85svh] overflow-y-auto sm:max-w-xl">
          <DialogTitle className="text-xl font-extrabold">{n ? `${found!.changes.length} size${found!.changes.length === 1 ? "" : "s"} change, ${found!.fresh.length} new product${found!.fresh.length === 1 ? "" : "s"}` : "Nothing is different"}</DialogTitle>
          <DialogDescription>{n ? "Nothing is saved yet. New products come in as drafts." : "The sheet says the same as the store."}</DialogDescription>
          {found && found.problems.length > 0 && <div role="alert" className="rounded-lg bg-destructive/10 p-3 text-sm"><b>{found.problems.length} row{found.problems.length === 1 ? "" : "s"} left out</b><ul>{found.problems.slice(0, 6).map((p) => <li key={p}>{p}</li>)}</ul>{found.problems.length > 6 && <p>And {found.problems.length - 6} more.</p>}</div>}
          <ul className="max-h-72 divide-y divide-border overflow-auto text-sm" data-changes>
            {found?.changes.slice(0, 100).map((c) => <li key={c.line.id} className="py-2"><b>{c.line.product}, {c.line.size}</b><span className="block text-muted-foreground">{c.what.join(", ")}</span></li>)}
            {found?.fresh.slice(0, 50).map((f) => <li key={f.product} className="py-2"><b>New: {f.product}</b><span className="block text-muted-foreground">{f.sizes.map((s) => s.size).join(", ")}, from ₹{Math.min(...f.sizes.map((s) => s.price))}</span></li>)}
          </ul>
          <div className="flex gap-2"><button type="button" disabled={!n || !!busy} onClick={() => void apply()} className={btn}>{busy === "save" && <Loader2 className="h-4 w-4 animate-spin" />} Put into the store</button><button type="button" onClick={() => setFound(null)} className={btnGhost}>Leave it</button></div>
        </DialogContent>
      </Dialog>
    </>
  );
}
