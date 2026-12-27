import { supabaseAdmin as db } from "@/integrations/supabase/client.server";
import { courierStep } from "./orderSteps";

/** Saves what the courier says, and tells the customer when it is out for delivery or delivered. */
export async function courierUpdate(o: { id: string; status: string; payment_method: string; paid_at: string | null }, text: string) {
  const step = courierStep(text), now = new Date().toISOString();
  if (o.status !== "shipped") return step;
  const done = step === "delivered";
  await db.from("orders").update({
    tracking_status: text.slice(0, 120),
    ...(done ? { status: "delivered", delivered_at: now, ...(o.payment_method === "cod" && !o.paid_at ? { paid_at: now } : {}) } : {}),
  }).eq("id", o.id);
  if (!step) return step;
  if (done) await db.from("order_events").insert({ order_id: o.id, kind: "delivered", actor: "system", message: "Delivered (courier update)" });
  await (await import("./orderUpdate.server")).orderUpdate(o.id, step);
  return step;
}
