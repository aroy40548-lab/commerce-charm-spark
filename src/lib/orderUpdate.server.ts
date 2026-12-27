import { supabaseAdmin as db } from "@/integrations/supabase/client.server";
import { sendOrderEmail } from "./email.server";
import { loadFeatures } from "./features.server";
import { updateLine, type UpdateKind } from "./orderSteps";
import { orderWhatsappReady, sendOrderWhatsapp } from "./orderWhatsapp.server";
import { toE164 } from "./phone";

const inr = (n: number) => `₹${Math.round(n).toLocaleString("en-IN")}`;

/**
 * Tells the customer what happened to their order: by email, on WhatsApp and under the bell, as switched on in Admin → Settings → Features.
 * Each step is told once. A message that fails never stops the order; the admin sees it in the order's timeline.
 */
export async function orderUpdate(orderId: string, kind: UpdateKind) {
  try {
    const { data: o } = await db.from("orders").select("*").eq("id", orderId).single();
    if (!o) return;
    const mark = `told_${kind}`;
    const { data: before } = await db.from("order_events").select("id").eq("order_id", o.id).eq("kind", mark).limit(1);
    if (before?.length) return;
    const on = await loadFeatures();
    const number = `ZK${o.order_number}`;
    const line = updateLine(kind, { number, cod: o.payment_method === "cod" && !o.paid_at, courier: o.courier_name, awb: o.awb_code, reason: o.cancel_reason, amount: inr(Number(o.total)) });
    const first = (o.customer_name || "there").trim().split(/\s+/)[0]!;
    const phone = toE164(o.phone ?? "");

    const email = async () => (!on.order_email ? "switched off" : !o.email ? "no address" : await sendOrderEmail(o.id, kind));
    const whatsapp = async () => {
      if (!on.order_whatsapp) return "switched off";
      if (!(await orderWhatsappReady())) return "not set up";
      if (!phone) return "no number";
      try { await sendOrderWhatsapp(phone, [first, number, line]); return "sent"; }
      catch (e) { console.error("order whatsapp", kind, o.id, e instanceof Error ? e.message : e); return "failed"; }
    };
    const bell = async () => { if (o.user_id) await db.from("notifications").insert({ user_id: o.user_id, kind: "order", body: `Order ${number}: ${line}`, link: "/account" }); };
    const [mail, chat] = await Promise.all([email(), whatsapp(), bell()]);
    await db.from("order_events").insert({ order_id: o.id, kind: mark, actor: "system", message: `Customer told (${kind.replace(/_/g, " ")}): email ${mail}, WhatsApp ${chat}` });
  } catch (e) {
    console.error("order update failed", kind, orderId, e);
  }
}
