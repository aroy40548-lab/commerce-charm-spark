import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { GiftStudio, type GiftBought, type GiftOrder } from "@/components/gift/GiftStudio";
import { inr } from "@/components/gift/GiftCard";
import { sendCard } from "@/components/gift/send";
import { SignInPanel } from "@/components/SignInPanel";
import { useAuth } from "@/hooks/useAuth";
import { confirmGiftCard, myGiftCards, startGiftCard } from "@/lib/giftCards.functions";
import { giftLink } from "@/lib/giftCards";
import { loadRazorpay, type RazorpayResponse } from "@/lib/razorpayCheckout";

export const Route = createFileRoute("/gift-card")({
  head: () => ({
    meta: [
      { title: "Gift card | ZANKYO" },
      { name: "description", content: "Give a ZANKYO gift card of any amount from ₹100. It arrives by email right after the payment." },
      { property: "og:title", content: "ZANKYO gift card" },
      { property: "og:description", content: "Any amount from ₹100, with your own message." },
      { property: "og:url", content: "https://zankyo.in/gift-card" },
    ],
    links: [{ rel: "canonical", href: "https://zankyo.in/gift-card" }],
  }),
  component: GiftCardPage,
});

function GiftCardPage() {
  const { user } = useAuth(), qc = useQueryClient();
  const cards = useQuery({ queryKey: ["my-gift-cards", user?.id], enabled: !!user, queryFn: () => myGiftCards() });

  const pay = async (order: GiftOrder): Promise<GiftBought | null> => {
    const start = await startGiftCard({ data: order });
    if (!(await loadRazorpay()) || !window.Razorpay) throw new Error("Couldn't load the payment window. Check your connection and try again.");
    const Rzp = window.Razorpay;
    return new Promise((resolve, reject) => {
      const r = new Rzp({
        key: start.keyId, amount: start.amount, currency: "INR", name: "ZANKYO", description: "Gift card", order_id: start.razorpayOrderId, prefill: { email: start.email }, theme: { color: "#111111" },
        handler: (p: RazorpayResponse) => void confirmGiftCard({ data: p }).then(({ code }) => { void qc.invalidateQueries({ queryKey: ["my-gift-cards"] }); resolve({ code, sentTo: start.sentTo }); })
          .catch(() => reject(new Error("We couldn't confirm the payment here. If money was taken, the code comes by email, or write to help@zankyo.in."))),
        modal: { ondismiss: () => resolve(null) },
      });
      r.on("payment.failed", () => toast.error("Payment failed. Please try again or use another method."));
      r.open();
    });
  };

  return (
    <div className="page on">
      <GiftStudio email={user?.email ?? ""} ready={!!user} signIn={<SignInPanel />} onPay={pay} linkFor={giftLink} />
      {!!cards.data?.length && (
        <section className="gift-cards"><h2 className="an">Cards you bought</h2>
          <ul>{cards.data.map((c) => (
            <li key={c.id}><b>₹{inr(c.amount)}</b><span>For {c.to}. {c.left === c.amount ? "Not used yet." : c.left > 0 ? `₹${inr(c.left)} left.` : "Used up."}</span>
              <div><button type="button" onClick={() => void navigator.clipboard.writeText(c.code).then(() => toast.success("Code copied"))}>Copy code</button>
              {c.left > 0 && <button type="button" onClick={() => void sendCard(c.face, c.code, giftLink(c.code))}>Send the card</button>}</div></li>
          ))}</ul>
        </section>
      )}
    </div>
  );
}
