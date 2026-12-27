import { memberOff } from "@/lib/membership";
import { Link } from "@tanstack/react-router";
import { useWishlistStore } from "@/stores/wishlistStore";
import { ClubPriceTag } from "@/components/club/ClubPrice";
import { useMembership } from "@/hooks/useMembership";
import type { Variant } from "@/lib/catalog";
import { money, off, type Item } from "@/components/zk/item";
import { addToBag, openPanel, zkToast } from "@/components/zk/ui";

/** Opens the product popup; ctrl/cmd/middle click still opens the product page in a new tab. */
export function ItemLink({ item, className, label, children }: { item: Item; className?: string; label?: string; children: React.ReactNode }) {
  return (
    <Link
      to="/product/$handle" params={{ handle: item.id }} preload={false} className={className} aria-label={label}
      onClick={(e) => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; e.preventDefault(); openPanel({ kind: "product", id: item.id }); }}
    >
      {children}
    </Link>
  );
}

export function Price({ item, variant }: { item: Item; variant?: Variant | undefined }) {
  const { member } = useMembership();
  const price = variant ? Number(variant.price.amount) : item.price;
  if (member && memberOff(member) > 0) return <div className="pp"><ClubPriceTag amount={price} /></div>;
  return <div className="pp">{money(price)}{item.was > price && <><s>{money(item.was)}</s><em>-{Math.round((1 - price / item.was) * 100)}%</em></>}</div>;
}

export function useSaved(item: Item) {
  const saved = useWishlistStore((s) => s.items.some((i) => i.handle === item.id));
  const toggle = useWishlistStore((s) => s.toggle);
  return { saved, toggle: () => toggle({ handle: item.id, title: item.name, image: item.img || null, price: String(item.price), currencyCode: "INR" }) };
}

export function ProductCard({ item }: { item: Item }) {
  const { saved, toggle } = useSaved(item);
  const gone = item.stock < 1;
  const badge = gone ? ["SOLD OUT", "bdg k"] : item.tags.includes("vault") ? ["VAULT", "bdg k"] : item.tags.includes("new") ? ["NEW", "bdg"] : null;
  return (
    <article className="pc nocut" data-off={off(item) || undefined}>
      <span className="idx mono">{item.no}</span>
      {badge && <span className={badge[1]}>{badge[0]}</span>}
      <button type="button" className="heart" onClick={toggle} aria-pressed={saved} aria-label="Save">{saved ? "♥" : "♡"}</button>
      <ItemLink item={item} className="pimg" label={`View ${item.name}`}><img loading="lazy" decoding="async" src={item.img} alt={item.name} /></ItemLink>
      <div className="pi">
        <div className="pn">{item.name}</div>
        <Price item={item} />
        <div className="qs" role="group" aria-label="Quick add size">
          {item.sizes.map((v) => (
            <button
              key={v.id} type="button" className={v.availableForSale ? "" : "sold"} aria-label={v.availableForSale ? `Add size ${v.title} to bag` : `Size ${v.title} is sold out`}
              onClick={async (e) => {
                if (!v.availableForSale) { zkToast("Sold out"); return; }
                const photo = e.currentTarget.closest(".pc")?.querySelector<HTMLImageElement>(".pimg img");
                if (await addToBag(item, v, photo)) zkToast(`Added ${item.name} · ${v.title}`);
              }}
            >
              {v.title}
            </button>
          ))}
        </div>
      </div>
    </article>
  );
}

export function ProductGrid({ items, empty }: { items: Item[]; empty?: string }) {
  return <div className="pgrid">{items.length ? items.map((i) => <ProductCard key={i.id} item={i} />) : empty && <p className="empty">{empty}</p>}</div>;
}
