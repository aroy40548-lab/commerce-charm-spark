import { useEffect, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { GiftCard, inr } from "@/components/gift/GiftCard";
import { saveGift } from "@/components/zk/coupon";
import { ALL } from "@/components/zk/item";
import { peekGiftCard } from "@/lib/giftCards.functions";
import "@/styles/gift.css";

/** Where the link in the gift email leads. The code is behind the #, so it never lands in server logs or in other sites' statistics. */
export const Route = createFileRoute("/gift-card_/open")({
  ssr: false,
  head: () => ({ meta: [{ title: "Open your gift card | ZANKYO" }, { name: "robots", content: "noindex" }, { name: "referrer", content: "no-referrer" }] }),
  component: OpenGift,
});

function OpenGift() {
  const [code] = useState(() => { try { return decodeURIComponent(window.location.hash.slice(1)); } catch { return ""; } });
  const [open, setOpen] = useState(false), [back, setBack] = useState(false);
  const navigate = useNavigate();
  const q = useQuery({ queryKey: ["gift", code], queryFn: () => peekGiftCard({ data: { code } }), retry: false, staleTime: Infinity });
  const g = q.data;
  // The message first, then the front with the amount.
  useEffect(() => { if (!g?.message) return; setBack(true); const t = window.setTimeout(() => setBack(false), 3800); return () => window.clearTimeout(t); }, [g]);
  if (q.isLoading) return <div className="page on gift-open"><p role="status">Getting your card</p></div>;
  if (!g) return <div className="page on gift-open"><h1 className="an">No card here</h1><p>{q.error instanceof Error ? q.error.message : "This link is incomplete, or the card isn't valid anymore. Copy the whole link from your email, or write to help@zankyo.in."}</p><Link className="btn" to="/shop" search={ALL}>Go to the shop</Link></div>;
  return (
    <div className="page on gift-open">
      <h1 className="an">{open ? `₹${inr(g.left)} to spend` : g.from ? `From ${g.from}` : "It's for you"}</h1>
      <GiftCard face={{ amount: g.value, finish: g.finish, to: g.to, from: g.from, message: g.message }} back={back} code={g.code} open={open} onTap={() => { setBack(false); setOpen(true); }} />
      <div className="gift-acts gift">
        {!open ? <button type="button" className="gift-pay" onClick={() => { setBack(false); setOpen(true); }}>Cut it open</button> : <>
          {g.left > 0 ? <button type="button" className="gift-pay" onClick={() => { saveGift(g.code); toast.success("The card is ready at checkout"); void navigate({ to: "/shop", search: ALL }); }}>Shop with it</button> : <p>This card is used up.</p>}
          <button type="button" className="gift-line" onClick={() => void navigator.clipboard.writeText(g.code).then(() => toast.success("Code copied"))}>Copy the code</button>
        </>}
      </div>
    </div>
  );
}
