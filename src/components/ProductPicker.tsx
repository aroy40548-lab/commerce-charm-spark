import { useMemo, useState } from "react";
import { Check, Search } from "lucide-react";
import { useProducts } from "@/hooks/useProducts";
import { formatMoney } from "@/lib/catalog";

export function ProductPicker({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  const products = useProducts();
  const [q, setQ] = useState("");
  const list = useMemo(() => {
    const all = (products.data ?? []).map((p) => p.node);
    const s = q.trim().toLowerCase();
    const found = s ? all.filter((p) => p.title.toLowerCase().includes(s)) : all;
    // Tagged pieces stay in front, so it is always clear what is attached.
    return [...all.filter((p) => value.includes(p.id)), ...found.filter((p) => !value.includes(p.id)).slice(0, 40)];
  }, [products.data, q, value]);
  const toggle = (id: string) => onChange(value.includes(id) ? value.filter((x) => x !== id) : value.length >= 5 ? value : [...value, id]);

  return (
    <section aria-label="Tag products">
      <div className="flex items-center justify-between gap-3">
        <p className="zk-label text-[11px]">Tag products</p>
        <span className="flex items-center gap-1" aria-label={`${value.length} of 5 tagged`}>{[0, 1, 2, 3, 4].map((i) => <i key={i} className={`h-3 w-2 -skew-x-[24deg] transition-colors duration-200 ${i < value.length ? "bg-accent" : "bg-muted-foreground/30"}`} />)}</span>
      </div>
      <div className="relative mt-3">
        <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search products" aria-label="Search products to tag" className="min-h-12 w-full rounded-2xl border border-border bg-muted/30 pl-11 pr-4 text-base outline-none transition-colors placeholder:text-muted-foreground focus:border-accent" />
      </div>
      <div className="mobile-scroll-hint mt-3 flex snap-x gap-2.5 overflow-x-auto p-1">
        {list.map((p) => {
          const on = value.includes(p.id);
          return (
            <button key={p.id} type="button" onClick={() => toggle(p.id)} aria-pressed={on} disabled={!on && value.length >= 5} className={`group w-28 shrink-0 snap-start overflow-hidden rounded-2xl text-left transition-[transform,box-shadow,opacity] duration-200 active:scale-95 disabled:opacity-40 ${on ? "shadow-[0_0_0_2px_var(--accent)]" : "shadow-[0_0_0_1px_var(--border)]"}`}>
              <span className="relative block aspect-[4/5] overflow-hidden bg-muted">
                {p.images.edges[0] && <img src={p.images.edges[0].node.url} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" />}
                {on && <span className="zk-pop absolute right-1.5 top-1.5 grid h-7 w-7 place-items-center rounded-full bg-accent text-accent-foreground"><Check className="h-4 w-4" strokeWidth={3} /></span>}
              </span>
              <span className="block p-2"><span className="line-clamp-2 min-h-8 text-xs font-semibold leading-4">{p.title}</span><span className="mt-1 block text-xs text-muted-foreground">{formatMoney(p.priceRange.minVariantPrice.amount)}</span></span>
            </button>
          );
        })}
        {!list.length && <p className="py-6 text-sm text-muted-foreground">{products.isLoading ? "Loading products…" : "No product matches."}</p>}
      </div>
    </section>
  );
}
