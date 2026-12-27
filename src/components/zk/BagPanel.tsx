import { useMemo, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { openClub, useMembership } from "@/hooks/useMembership";
import { quoteCheckout } from "@/lib/checkout.functions";
import { bestNudge, codesWait, memberDiscount } from "@/lib/membership";
import { useCartStore } from "@/stores/cartStore";
import { useWishlistStore } from "@/stores/wishlistStore";
import { useShipping } from "@/components/zk/ProductPanel";
import { ALL, money, shippingLine, type Item } from "@/components/zk/item";
import { closePanel, openPanel, zkToast } from "@/components/zk/ui";
import { Price } from "@/components/ProductCard";
import { T } from "@/components/zk/content";
import { readCoupon, saveCoupon } from "@/components/zk/coupon";

const big = { fontSize: 52, marginBottom: 10 } as const;

export function BagPanel() {
  const { items, updateQuantity, removeItem } = useCartStore();
  const navigate = useNavigate();
  const { user } = useAuth();
  const club = useMembership();
  const ship = useShipping();
  const [code, setCode] = useState(readCoupon);
  const lines = useMemo(() => items.map((i) => ({ variantId: i.variantId, quantity: i.quantity })), [items]);
  // Signed-in shoppers see the exact price from the server; everyone else sees the same sum before the code.
  const quote = useQuery({
    queryKey: ["quote", lines, code || null, null, "standard", "razorpay", user?.id],
    enabled: !!user && lines.length > 0, retry: false,
    queryFn: () => quoteCheckout({ data: { lines, code: code || null, giftCard: null, shipping: "standard", payment: "razorpay" } }),
  });
  if (!items.length) return <><h2 className="an" style={big}>Your bag</h2><p><T k="bag.empty" /> <Link to="/shop" search={ALL} onClick={closePanel}><b>Shop now →</b></Link></p></>;

  const q = quote.data;
  const bag = items.map((i) => ({ price: Number(i.price.amount), quantity: i.quantity }));
  const sub = q?.subtotal ?? bag.reduce((t, i) => t + i.price * i.quantity, 0);
  const member = q?.memberDiscount ?? (club.member ? memberDiscount(bag, club.member.tier.discountPerItem, club.member.piecesLeft) : 0);
  const bundle = q?.bundleDiscount ?? 0;
  const codeOff = q ? Math.max(0, q.discount - bundle - (q.memberDiscount ?? 0)) : 0;
  const fee = q ? q.shipping : ship ? (ship.fee <= 0 || (ship.freeOver > 0 && sub >= ship.freeOver) ? 0 : ship.fee) : null;
  const locked = q ? q.codesLocked : club.member ? codesWait(club.member.tier, club.member.piecesLeft) : null;
  const nudge = club.ready && !club.member && club.live && !q?.discountCode ? bestNudge(club.tiers, bag) : null;

  return (
    <>
      <h2 className="an" style={big}>Your bag</h2>
      <p className="note">{shippingLine(ship)}</p>
      {items.map((i) => (
        <div className="li" key={i.variantId}>
          <img src={i.product.node.images.edges[0]?.node.url} alt="" />
          <div><b>{i.product.node.title}</b><br /><small>{i.selectedOptions[0]?.name ?? "Size"} {i.variantTitle}</small><br />{money(Number(i.price.amount))}{" "}
            <button type="button" data-q="" onClick={() => void updateQuantity(i.variantId, i.quantity - 1)} aria-label="Less">−</button>{i.quantity}<button type="button" data-q="" onClick={() => void updateQuantity(i.variantId, i.quantity + 1)} aria-label="More">+</button></div>
          <div className="r"><button type="button" data-rm="" onClick={() => void removeItem(i.variantId)}>Remove</button></div>
        </div>
      ))}
      {locked ? <p className="note" data-locked style={{ margin: "14px 0" }}>{locked}</p> : <form id="cpn" className="row" style={{ margin: "14px 0", flexWrap: "nowrap" }} onSubmit={(e) => {
        e.preventDefault();
        const c = String(new FormData(e.currentTarget).get("c") ?? "").trim().toUpperCase();
        saveCoupon(c); setCode(c);
        zkToast(!c ? "Coupon removed" : user ? "Checking your code…" : "Code saved for checkout");
      }}>
        <input name="c" placeholder="Coupon code" defaultValue={code} aria-label="Coupon" autoCapitalize="characters" style={{ flex: 1, background: "var(--z-paper)", border: "1px solid var(--z-line)", padding: "11px 13px" }} />
        <button className="btn sm o">Apply</button>
      </form>}
      {q?.discountError && <p className="note" role="alert">{q.discountError}</p>}
      {code && !locked && !user && <p className="note">{code} is checked when you sign in at checkout.</p>}
      {nudge && <p className="note">★ <button type="button" className="lnk" onClick={() => openClub(nudge.tier.id)}>Join ZANKYO Club</button> and save {money(nudge.saving)} on this bag.</p>}
      <div className="sum">
        <span>Subtotal</span><span>{money(sub)}</span>
        {bundle > 0 && <><span>Bundle discount</span><span>−{money(bundle)}</span></>}
        {member > 0 && <><span>★ Club · {club.member?.tier.name}</span><span>−{money(member)}</span></>}
        {codeOff > 0 && <><span>{q?.discountCode}</span><span>−{money(codeOff)}</span></>}
        <span>Shipping</span><span>{fee === null ? "At checkout" : fee ? money(fee) : "Free"}</span>
        <span className="t">Total</span><span className="t">{money(q?.total ?? sub - member + (fee ?? 0))}</span>
      </div>
      <button type="button" className="btn r" style={{ width: "100%" }} onClick={() => { closePanel(); void navigate({ to: "/checkout" }); }}>Checkout</button>
    </>
  );
}

export function WishPanel({ items }: { items: Item[] }) {
  const saved = useWishlistStore((s) => s.items);
  const remove = useWishlistStore((s) => s.remove);
  return (
    <>
      <h2 className="an" style={big}>Saved</h2>
      {saved.length ? saved.map((w) => {
        const item = items.find((i) => i.id === w.handle);
        return (
          <div className="li" key={w.handle}>
            {w.image && <img src={item?.img ?? w.image} alt="" />}
            <div><b>{w.title}</b><br />{item ? <Price item={item} /> : <small>Not available right now</small>}</div>
            <div className="r">{item && <><button type="button" data-open="" onClick={() => openPanel({ kind: "product", id: item.id })}>Choose size</button><br /></>}<button type="button" data-wish="" onClick={() => remove(w.handle)}>Remove</button></div>
          </div>
        );
      }) : <p>Tap ♡ on a piece to save it here.</p>}
    </>
  );
}
