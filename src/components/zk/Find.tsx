import { useMemo, useState } from "react";
import { create } from "zustand";
import { useCategories } from "@/hooks/useProducts";
import { productInCategory } from "@/lib/catalog";
import { NO_FILTERS, SORTS, findItems, priceRange, sizeList, type Filters } from "@/lib/storeSearch";
import { money, useCats, type Item } from "@/components/zk/item";
import { openPanel } from "@/components/zk/ui";

/** What was typed and picked in the search popup, so it is still there when the shopper comes back from a piece. */
const useFind = create<{ q: string; f: Filters }>()(() => ({ q: "", f: NO_FILTERS }));

/** Results for a search, with what is needed to draw the filters. */
export function useFound(items: Item[], q: string, f: Filters, only?: string | undefined) {
  const { data: rows } = useCategories();
  return useMemo(() => {
    const inCat = (i: Item, name: string) => productInCategory(i.product, rows?.find((c) => c.name === name), name);
    return findItems(only ? items.filter((i) => inCat(i, only)) : items, q, f, inCat);
  }, [items, q, f, only, rows]);
}

const FilterIcon = () => <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h9M17 7h3M4 17h3M11 17h9" /><circle cx="15" cy="7" r="2" /><circle cx="9" cy="17" r="2" /></svg>;
const flip = (l: string[], v: string) => (l.includes(v) ? l.filter((x) => x !== v) : [...l, v]);

function Picks({ list, on, pick }: { list: ReadonlyArray<readonly [string, string]>; on: (k: string) => boolean; pick: (k: string) => void }) {
  return <div className="fd-r">{list.map(([k, n]) => <button type="button" key={k} className="chip" aria-pressed={on(k)} onClick={() => pick(k)}>{n}</button>)}</div>;
}

/** Search bar with the red filter button, the picked filters as chips, and the filter box (a sheet from the bottom on phones). */
export function FindBar({ items, count, q, setQ, f, setF, types = true, id = "q", focus = false }: {
  items: Item[]; count: number; q: string; setQ: (q: string) => void; f: Filters; setF: (f: Filters) => void; /** Off where the page has its own type buttons. */ types?: boolean; id?: string; focus?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const cats = useCats(items);
  const sizes = useMemo(() => sizeList(items), [items]);
  const { min, max } = useMemo(() => priceRange(items), [items]);
  const lo = Math.max(min, f.lo ?? min), hi = Math.min(max, f.hi ?? max), at = (v: number) => `${((v - min) / (max - min)) * 100}%`;
  const setLo = (v: number) => { const x = Math.min(v, hi - 500); setF({ ...f, lo: x <= min ? null : x }); };
  const setHi = (v: number) => { const x = Math.max(v, lo + 500); setF({ ...f, hi: x >= max ? null : x }); };
  const on: Array<[string, () => void]> = [
    ...f.cats.map((c): [string, () => void] => [c, () => setF({ ...f, cats: flip(f.cats, c) })]),
    ...f.sizes.map((s): [string, () => void] => [`Size ${s}`, () => setF({ ...f, sizes: flip(f.sizes, s) })]),
    ...(f.lo !== null || f.hi !== null ? [[`${money(lo)} to ${money(hi)}`, () => setF({ ...f, lo: null, hi: null })] as [string, () => void]] : []),
    ...(f.sort !== "new" ? [[SORTS.find(([k]) => k === f.sort)![1], () => setF({ ...f, sort: "new" })] as [string, () => void]] : []),
  ];
  return (
    <div className="fd">
      <div className="fd-b">
        <input id={id} type="search" enterKeyHint="search" autoFocus={focus} autoComplete="off" placeholder="Name, colour or type" aria-label="Search products" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); e.currentTarget.blur(); } }} />
        <button type="button" className="fd-o" aria-label={on.length ? `Filters, ${on.length} on` : "Filters"} aria-expanded={open} onClick={() => setOpen(!open)}><FilterIcon />{on.length > 0 && <b>{on.length}</b>}</button>
      </div>
      {open && (
        <>
          <div className="fd-s" onClick={() => setOpen(false)} />
          <div className="fd-x" role="group" aria-label="Filters" onKeyDown={(e) => { if (e.key === "Escape") { e.stopPropagation(); e.nativeEvent.stopImmediatePropagation(); setOpen(false); } }}>
            <div>
              <h4>Price</h4>
              <div className="fd-p">
                <i><i style={{ left: at(lo), right: `calc(100% - ${at(hi)})` }} /></i>
                <input type="range" min={min} max={max} step={100} value={lo} aria-label="Lowest price" aria-valuetext={money(lo)} onChange={(e) => setLo(Number(e.target.value))} />
                <input type="range" min={min} max={max} step={100} value={hi} aria-label="Highest price" aria-valuetext={money(hi)} onChange={(e) => setHi(Number(e.target.value))} />
              </div>
              <div className="fd-n"><span>{money(lo)}</span><span>{money(hi)}</span></div>
            </div>
            {types && <div><h4>Type</h4><Picks list={cats.map((c) => [c, c])} on={(c) => f.cats.includes(c)} pick={(c) => setF({ ...f, cats: flip(f.cats, c) })} /></div>}
            <div><h4>Size</h4><Picks list={sizes.map((s) => [s, s])} on={(s) => f.sizes.includes(s)} pick={(s) => setF({ ...f, sizes: flip(f.sizes, s) })} /></div>
            <div><h4>Sort by</h4><Picks list={SORTS} on={(k) => f.sort === k} pick={(k) => setF({ ...f, sort: k as Filters["sort"] })} /></div>
            <button type="button" className="btn r fd-d" onClick={() => setOpen(false)}>{count ? `Show ${count} ${count === 1 ? "piece" : "pieces"}` : "Nothing matches"}</button>
          </div>
        </>
      )}
      {on.length > 0 && (
        <div className="fd-r">
          {on.map(([n, off]) => <button type="button" key={n} className="chip" aria-pressed="true" aria-label={`Remove ${n}`} onClick={off}>{n} ×</button>)}
          {on.length > 1 && <button type="button" className="chip" onClick={() => setF(NO_FILTERS)}>Clear all</button>}
        </div>
      )}
    </div>
  );
}

/** The search popup of the store. */
export function SearchPanel({ items, loading }: { items: Item[]; loading: boolean }) {
  const { q, f } = useFind();
  const found = useFound(items, q, f);
  return (
    <div className="sbox">
      <h2 className="an fd-h">Find a piece</h2>
      <FindBar id="live" focus items={items} count={found.length} q={q} setQ={(v) => useFind.setState({ q: v })} f={f} setF={(v) => useFind.setState({ f: v })} />
      <p className="note" role="status">{loading ? "Loading…" : found.length === 1 ? "1 piece" : `${found.length} pieces`}</p>
      <div className="sres">
        {found.map((i) => <button type="button" key={i.id} onClick={() => openPanel({ kind: "product", id: i.id })}><img src={i.img} alt="" loading="lazy" decoding="async" /><span>{i.name}<br />{money(i.price)}{i.was > i.price && <s>{money(i.was)}</s>}</span></button>)}
      </div>
      {!loading && !found.length && <p className="note">Nothing matches. Widen the price or remove a filter.</p>}
    </div>
  );
}
