import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { AFFILIATE_QUERY, shareLink } from "@/components/zk/share";
import { Price, useSaved } from "@/components/ProductCard";
import { useProductExtras } from "@/components/ProductExtras";
import { useAuth } from "@/hooks/useAuth";
import { openClub, openTryOnLock, useMembership, useTryOnAccess } from "@/hooks/useMembership";
import { useFeatures } from "@/hooks/useFeatures";
import { getMyAffiliate } from "@/lib/affiliate.functions";
import { getCheckoutConfig } from "@/lib/checkout.functions";
import { openDecartTryOn } from "@/lib/decart";
import { detectZone } from "@/lib/tryon";
import { PhotoTryOnModal } from "@/components/PhotoTryOnModal";
import { memberOff, memberPrice } from "@/lib/membership";
import { money, shippingLine, toItem, type Item } from "@/components/zk/item";
import { Gallery } from "@/components/zk/Gallery";
import { SizePicker } from "@/components/zk/SizePicker";
import { addToBag, closePanel, openPanel, zkToast } from "@/components/zk/ui";

/** Standard shipping price, so promises on the page always match checkout. */
export function useShipping() {
  return useQuery({ queryKey: ["checkout-config"], queryFn: () => getCheckoutConfig(), staleTime: 5 * 60_000 }).data?.standard ?? null;
}

/** "What this piece costs with a pass" / "what you save as a member". */
function ClubBox({ price }: { price: number }) {
  const club = useMembership();
  if (!club.ready) return null;
  if (club.member) {
    const t = club.member.tier, o = Math.min(memberOff(club.member), price);
    if (club.member.piecesLeft === 0) return <div className="cbox on"><b className="mono">★ {t.name}</b><p className="note">You have used all {t.monthlyPieces} member prices of this month. They come back with your next month.</p></div>;
    if (o <= 0) return null;
    return <div className="cbox on"><b className="mono">★ {t.name} member price</b><div className="pp">{money(price - o)}<s>{money(price)}</s></div><p className="note">You save {money(o)} on this piece, applied automatically at checkout.{club.member.piecesLeft != null && ` ${club.member.piecesLeft} of ${t.monthlyPieces} left this month.`}</p></div>;
  }
  const t = club.headline;
  if (!club.live || !t || t.discountPerItem <= 0) return null;
  const unlock = club.tiers.filter((x) => x.discountPerItem >= t.discountPerItem).sort((a, b) => a.price - b.price);
  const best = unlock[0] ?? t;
  return (
    <div className="cbox">
      <b className="mono">★ ZANKYO Club member pricing</b>
      <div className="pp">{money(memberPrice(price, t.discountPerItem))}<s>{money(price)}</s></div>
      <p className="note">
        Save {money(Math.min(t.discountPerItem, price))} on this piece right now with <b>{/zankyo/i.test(best.name) ? best.name : `ZANKYO ${best.name}`}</b>{best.monthlyPieces !== null && ` (up to ${best.monthlyPieces} pieces a month)`}.
        {unlock.length > 1 && <> Unlock with {unlock.map((x) => `${x.name} (${money(x.price)})`).join(" or ")}.</>}
      </p>
      <button type="button" className="btn o cbtn" onClick={() => openClub(best.id)}>Get pass &amp; save now — {money(best.price)}</button>
    </div>
  );
}

/** Product details: the same block is used in the popup and on /product/<name>. */
export function ProductPanel({ item, items, page = false }: { item: Item; items: Item[]; page?: boolean }) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const features = useFeatures();
  const tryOn = useTryOnAccess();
  const { saved, toggle } = useSaved(item);
  const extras = useProductExtras(item.id);
  const ship = useShipping();
  const partner = useQuery({ ...AFFILIATE_QUERY, queryFn: () => getMyAffiliate(), enabled: !!user });
  const only = item.sizes.length === 1 ? item.sizes[0]?.id ?? null : null;
  const [sizeId, setSizeId] = useState<string | null>(only);
  const [shake, setShake] = useState(0);
  const [photoTry, setPhotoTry] = useState(false);
  const size = item.sizes.find((v) => v.id === sizeId);
  const gone = item.stock < 1;
  const left = size ? size.quantityAvailable : item.stock;
  const price = size ? Number(size.price.amount) : item.price;

  const paired = (extras.data?.paired ?? []).map((p) => items.find((i) => i.id === p.node.handle) ?? toItem(p, 0));
  const related = paired.length ? paired.slice(0, 3)
    : items.filter((x) => x.id !== item.id && x.cat !== item.cat && x.tags.some((t) => item.tags.includes(t) && ["shadows", "genz"].includes(t))).slice(0, 3);

  const add = async (buy: boolean, from: HTMLElement) => {
    if (!size) {
      setShake((n) => n + 1);
      zkToast("Pick a size first");
      from.closest(".pd")?.querySelector(".sizes")?.scrollIntoView({ block: "nearest", behavior: "smooth" });
      return;
    }
    const photo = from.closest(".pd")?.querySelector<HTMLImageElement>(".gal .main");
    if (!(await addToBag(item, size, buy ? null : photo))) return;
    closePanel();
    if (buy) void navigate({ to: "/checkout" });
    else zkToast("Added to bag");
  };
  const tryIt = () => {
    if (tryOn.locked) { openTryOnLock(); return; }
    if (openDecartTryOn(item.img)) return;
    // Widget not ready: fall back to AI photo fitting, but only if that is switched on.
    if (features.ai_photo_tryon) setPhotoTry(true);
    else zkToast("Live try-on is still loading. Try again in a moment.");
  };

  return (
    <div className="pd">
      <Gallery key={item.id} photos={item.photos} name={item.name} />
      <div>
        <span className="mono" style={{ background: "var(--z-red)", color: "var(--z-on)", padding: "3px 8px" }}>{item.no} / {item.cat}</span>
        {page ? <h1 className="an pd-t">{item.name}</h1> : <h2 className="an">{item.name}</h2>}
        <Price item={item} variant={size} />
        <ClubBox price={price} />
        <p className="note" style={{ margin: "10px 0" }}>{item.desc} Inclusive of taxes.</p>
        <SizePicker label={item.product.node.options[0]?.name ?? "Size"} sizes={item.sizes} value={sizeId} onPick={setSizeId} chart={extras.data?.sizeChart ?? null} shake={shake} />
        <p className="note" style={{ margin: "10px 0" }}>{left < 1 ? "Sold out" : left < (size ? 3 : 6) ? `Only ${left} left` : "In stock"}{ship && ` · ${shippingLine(ship)}`}</p>
        <div className="buy">
          <button type="button" className="btn" disabled={gone} onClick={(e) => void add(false, e.currentTarget)}>Add to bag</button>
          <button type="button" className="btn r" disabled={gone} onClick={(e) => void add(true, e.currentTarget)}>Buy now</button>
        </div>
        <div className="row" style={{ marginTop: 14 }}>
          <button type="button" className="btn o sm" onClick={toggle}>{saved ? "♥ Saved" : "♡ Save"}</button>
          <button type="button" className="btn o sm" onClick={() => void shareLink(item, partner.data?.affiliate.status === "active" ? partner.data.affiliate.code : null)}>{partner.data?.affiliate.status === "active" ? "Copy my partner link" : "Share link"}</button>
          {!page && features.reviews && <button type="button" className="btn o sm" onClick={() => { closePanel(); void navigate({ to: "/product/$handle", params: { handle: item.id }, hash: "reviews" }); }}>Reviews</button>}
          {page && features.decart_tryon && !tryOn.hidden && <button type="button" className="btn o sm" disabled={!tryOn.ready} onClick={tryIt}>Virtual try-on (AI)</button>}
          {page && features.ai_photo_tryon && <button type="button" className="btn o sm" onClick={() => setPhotoTry(true)}>Photo fitting (AI)</button>}
        </div>
        {page && features.ai_photo_tryon && (
          <PhotoTryOnModal
            open={photoTry} onOpenChange={setPhotoTry} garment={item.img || null} title={item.name} productId={item.product.node.id}
            zone={detectZone({ title: item.name, productType: item.cat, tags: item.product.node.tags })}
            sizes={item.sizes.map((v) => ({ id: v.id, title: v.title, available: v.availableForSale }))}
            selectedId={sizeId} onSelect={setSizeId} adding={false}
            onAdd={() => { if (!size) { zkToast("Pick a size first"); return; } void addToBag(item, size).then((ok) => { if (ok) { setPhotoTry(false); openPanel({ kind: "bag" }); } }); }}
          />
        )}
        {related.length > 0 && <>
          <b className="mono" style={{ display: "block", marginTop: 20 }}>Complete the fit</b>
          <div className="mini">{related.map((x) => <button type="button" key={x.id} onClick={() => openPanel({ kind: "product", id: x.id })} aria-label={x.name}><img src={x.img} alt="" /><span>{money(x.price)}</span></button>)}</div>
        </>}
      </div>
    </div>
  );
}
