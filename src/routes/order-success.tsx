import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ThankYou } from "@/components/ThankYou";
import { readThanks } from "@/lib/thanks";
import "@/styles/gift.css";
import { useCartStore } from "@/stores/cartStore";

type SuccessSearch = { order?: string | undefined };

export const Route = createFileRoute("/order-success")({
  ssr: false,
  validateSearch: (s: Record<string, unknown>): SuccessSearch => ({
    order: typeof s["order"] === "string" && /^ZK\d+$/.test(s["order"]) ? s["order"] : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Order confirmed — ZANKYO" },
      { name: "description", content: "Your ZANKYO order is confirmed." },
      { property: "og:title", content: "Order confirmed — ZANKYO" },
      { property: "og:description", content: "Thanks for shopping with ZANKYO." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: OrderSuccess,
});

function OrderSuccess() {
  const { order } = Route.useSearch(), [thanks] = useState(readThanks);
  useEffect(() => { useCartStore.getState().clearCart(); }, []);
  return (
    <ThankYou name={thanks.name} meal={thanks.meal}>
      <p className="text-base leading-7">{order && <b>Order {order}. </b>}We're packing your order now. You'll get an email with your order details, and another one with tracking once it ships.</p>
      <Link to="/account" className="gift-pay">Track my order</Link>
      <Link to="/shop" search={{ q: undefined, category: undefined }} className="flex min-h-11 items-center underline underline-offset-4">Continue shopping</Link>
    </ThankYou>
  );
}
