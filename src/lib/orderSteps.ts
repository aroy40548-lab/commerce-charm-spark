/** The way of an order, the same for the customer, the admin and the messages. */
export const STEPS = ["Order placed", "Packed", "Shipped", "Out for delivery", "Delivered"] as const;
export type UpdateKind = "confirmed" | "packed" | "shipped" | "out_for_delivery" | "delivered" | "cancelled" | "refunded";

/** What a courier's own words mean for us. Failed tries and returns are shown as they are, without a message. */
export function courierStep(text: string | null | undefined): "out_for_delivery" | "delivered" | null {
  const t = (text ?? "").toLowerCase();
  if (/undelivered|not delivered|rto|return|cancel|lost|damaged|fail/.test(t)) return null;
  if (/out for delivery/.test(t)) return "out_for_delivery";
  return /\bdelivered\b/.test(t) ? "delivered" : null;
}

/** 0 to 4 = the last step reached; -1 when the order stopped (cancelled, refunded) or isn't paid yet. */
export function stepOf(o: { status: string; tracking_status?: string | null }) {
  if (o.status === "delivered") return 4;
  if (o.status === "shipped") return courierStep(o.tracking_status) === "out_for_delivery" ? 3 : 2;
  if (o.status === "paid" || o.status === "confirmed") return o.tracking_status === "Packed" ? 1 : 0;
  return -1;
}

type Bits = { number: string; cod: boolean; courier?: string | null; awb?: string | null; reason?: string | null; amount: string };
/** One short sentence per step, used in WhatsApp and in the bell. */
export function updateLine(kind: UpdateKind, b: Bits): string {
  switch (kind) {
    case "confirmed": return b.cod ? `we have your order. Pay ${b.amount} in cash when it arrives.` : `we have your order and your payment of ${b.amount}.`;
    case "packed": return "it is packed and waits for the courier.";
    case "shipped": return `it is on the way${b.courier ? ` with ${b.courier}` : ""}${b.awb ? `, tracking no. ${b.awb}` : ""}.`;
    case "out_for_delivery": return `it is out for delivery and reaches you today.${b.cod ? ` Please keep ${b.amount} ready.` : ""}`;
    case "delivered": return "it was delivered. Enjoy your fit!";
    case "cancelled": return `it was cancelled.${b.reason ? ` Reason: ${b.reason}.` : ""}`;
    case "refunded": return `your refund of ${b.amount} is on its way. Banks can take 5 to 7 working days.`;
  }
}
