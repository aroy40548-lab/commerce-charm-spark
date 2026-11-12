import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Loader2, X } from "lucide-react";
import { adminListProducts, adminSaveProductExtras } from "@/lib/admin/products.functions";
import { Card, btn, inputCls, useAction } from "@/components/admin/ui";

export function ProductExtras({ id, initialPaired, initialBundle = null, canEdit }: {
  id: string; initialPaired: string[]; initialBundle?: number | null; canEdit: boolean;
}) {
  const { busy, run } = useAction();
  const products = useQuery({ queryKey: ["admin-products", "all", ""], queryFn: () => adminListProducts({ data: { status: "all", q: "" } }) });
  const [paired, setPaired] = useState<string[]>(initialPaired);
  const [bundle, setBundle] = useState<string>(initialBundle == null ? "" : String(initialBundle));
  useEffect(() => { setPaired(initialPaired); }, [initialPaired]);

  const save = () => run("extras", () => adminSaveProductExtras({ data: { id, paired_product_ids: paired, bundle_discount_percent: bundle === "" ? null : Number(bundle) } }), "Outfit saved", ["product-extras", "admin-product"]);
  const others = (products.data ?? []).filter((p) => p.id !== id);

  return (
    <>
      <Card title="Complete the fit" action={<span className="text-xs text-muted-foreground">{paired.length}/8</span>}>
        <p className="mb-2 text-xs text-muted-foreground">Pick pieces that go with this product. They show under it on the product page and auto-link both ways (tee ⇄ jeans ⇄ cap).</p>
        <label className="mb-3 block text-xs text-muted-foreground">Bundle discount for this fit (%) — leave empty to use the store-wide bundle %
          <input type="number" min={0} max={90} value={bundle} disabled={!canEdit} onChange={(e) => setBundle(e.target.value)} placeholder="Store default" className={`${inputCls} mt-1`} />
        </label>
        <div className="flex flex-wrap gap-2">
          {paired.map((pid) => { const p = others.find((x) => x.id === pid); return (
            <span key={pid} className="flex items-center gap-2 rounded-full border border-border py-1 pl-1 pr-2 text-xs">
              {p?.image && <img src={p.image} alt="" className="h-6 w-6 rounded-full object-cover" />}{p?.title ?? "…"}
              <button type="button" aria-label="Remove" onClick={() => setPaired(paired.filter((x) => x !== pid))}><X className="h-3 w-3" /></button>
            </span>
          ); })}
        </div>
        {paired.length < 8 && (
          <select value="" disabled={!canEdit} onChange={(e) => e.target.value && setPaired([...paired, e.target.value])} className={`${inputCls} mt-3`}>
            <option value="">+ Add a product…</option>
            {others.filter((p) => !paired.includes(p.id)).map((p) => <option key={p.id} value={p.id}>{p.title}{p.status !== "active" ? ` (${p.status})` : ""}</option>)}
          </select>
        )}
      </Card>
      {canEdit && <button type="button" onClick={save} disabled={!!busy} className={btn}>{busy === "extras" && <Loader2 className="h-4 w-4 animate-spin" />} Save outfit</button>}
    </>
  );
}
