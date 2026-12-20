import { createFileRoute } from "@tanstack/react-router";

// Razorpay → Settings → Webhooks: https://zankyo.in/api/public/razorpay-webhook
// (events: payment.captured, order.paid). Catches payments whose browser tab closed early.
export const Route = createFileRoute("/api/public/razorpay-webhook")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const body = await request.text();
        const sig = request.headers.get("x-razorpay-signature") ?? "";
        const { paymentMatches, verifyWebhookSignature } = await import("@/lib/store.server");
        if (!verifyWebhookSignature(body, sig)) return new Response("Invalid signature", { status: 401 });
        const evt = JSON.parse(body);
        const payment = evt?.payload?.payment?.entity;
        if ((evt.event === "payment.captured" || evt.event === "order.paid") && payment?.order_id) {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const { data: o } = await supabaseAdmin.from("orders").select("id, status, total").eq("razorpay_order_id", payment.order_id).maybeSingle();
          if (o && !paymentMatches(payment, payment.order_id, Number(o.total))) {
            await supabaseAdmin.from("order_events").insert({ order_id: o.id, kind: "note", message: `A payment of ₹${Number(payment.amount) / 100} arrived, but this order costs ₹${o.total}. It was not marked as paid.`, actor: "system" });
          } else if (o) {
            await supabaseAdmin.rpc("commit_order", { _order_id: o.id, _payment_id: payment.id, _status: "paid" });
            if (o.status === "pending") {
              const { sendOrderEmail } = await import("@/lib/email.server");
              await sendOrderEmail(o.id, "confirmed");
            }
          } else {
            // A ZANKYO Club pass bought on its own (tab closed before we confirmed it).
            const { data: m } = await supabaseAdmin.from("user_memberships").select("id, amount").eq("razorpay_order_id", payment.order_id).maybeSingle();
            if (m && paymentMatches(payment, payment.order_id, Number(m.amount))) await supabaseAdmin.rpc("activate_membership", { _membership_id: m.id, _payment_id: payment.id });
          }
        }
        return new Response("ok");
      },
    },
  },
});
