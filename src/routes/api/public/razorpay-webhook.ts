import { createFileRoute } from "@tanstack/react-router";

// Razorpay → Settings → Webhooks: https://zankyo.in/api/public/razorpay-webhook
// (events: payment.captured, order.paid, and for Club autopay subscription.charged, .pending, .halted, .cancelled, .completed).
// Catches payments whose browser tab closed early, and every monthly Club payment.
export const Route = createFileRoute("/api/public/razorpay-webhook")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const body = await request.text();
        const sig = request.headers.get("x-razorpay-signature") ?? "";
        const { paymentMatches, verifyWebhookSignature } = await import("@/lib/store.server");
        if (!verifyWebhookSignature(body, sig)) return new Response("Invalid signature", { status: 401 });
        const evt = JSON.parse(body);
        const payment = evt?.payload?.payment?.entity, sub = evt?.payload?.subscription?.entity;
        if (String(evt.event).startsWith("subscription.")) {
          if (!sub?.id) return new Response("ok");
          if (evt.event === "subscription.charged" && payment?.id && payment.status === "captured") {
            const { saveCharge } = await import("@/lib/clubPay.server");
            if (!(await saveCharge(sub.id, payment, sub.current_start, sub.current_end))) console.error("club payment not used", sub.id, payment.id);
          }
          const now = { "subscription.pending": "pending", "subscription.halted": "halted", "subscription.cancelled": "cancelled", "subscription.completed": "completed" }[String(evt.event)];
          if (now) {
            const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
            await supabaseAdmin.from("club_subscriptions").update({ status: now }).eq("subscription_id", sub.id).neq("status", "cancelled");
          }
          return new Response("ok");
        }
        if ((evt.event === "payment.captured" || evt.event === "order.paid") && payment?.order_id) {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const { data: o } = await supabaseAdmin.from("orders").select("id, status, total").eq("razorpay_order_id", payment.order_id).maybeSingle();
          if (o && !paymentMatches(payment, payment.order_id, Number(o.total))) {
            await supabaseAdmin.from("order_events").insert({ order_id: o.id, kind: "note", message: `A payment of ₹${Number(payment.amount) / 100} arrived, but this order costs ₹${o.total}. It was not marked as paid.`, actor: "system" });
          } else if (o) {
            await supabaseAdmin.rpc("commit_order", { _order_id: o.id, _payment_id: payment.id, _status: "paid" });
            if (o.status === "pending") {
              const { orderUpdate } = await import("@/lib/orderUpdate.server");
              await orderUpdate(o.id, "confirmed");
            }
          } else {
            // A ZANKYO Club pass bought on its own (tab closed before we confirmed it).
            const { data: m } = await supabaseAdmin.from("user_memberships").select("id, amount").eq("razorpay_order_id", payment.order_id).maybeSingle();
            if (m && paymentMatches(payment, payment.order_id, Number(m.amount))) await supabaseAdmin.rpc("activate_membership", { _membership_id: m.id, _payment_id: payment.id });
            // A pre-booking or a gift card. An error makes Razorpay send its message again.
            if (!m && !(await (await import("@/lib/prebook.server")).prebookPaid(payment.order_id, payment))) await (await import("@/lib/giftCards.server")).issueGift(payment.order_id, payment);
          }
        }
        return new Response("ok");
      },
    },
  },
});
