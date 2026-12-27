/** One line: money that came in, cash a courier still has to bring, money that went back, or an order that was cancelled before any money moved. */
export type Txn = {
  at: string; type: "Received" | "To collect" | "Refund" | "Cancelled"; what: string; orderId: string | null; customer: string; phone: string; email: string;
  method: string; ref: string; goods: number; discount: number; shipping: number; codFee: number; club: number; giftCard: number; meal?: number; amount: number; status: string;
  address: string; items: string; pieces: number; orderedAt: string; paidAt: string | null; shippedAt: string | null; deliveredAt: string | null; stoppedAt: string | null; reason: string; courier: string; tracking: string;
};
export type What = "all" | "received" | "collect" | "refunds" | "cancelled";
export type Stage = "all" | "toship" | "shipped" | "delivered" | "cancelled" | "refunded";
export const stageName = (s: string) => ({ paid: "Paid, to ship", confirmed: "COD, to ship", shipped: "Shipped", delivered: "Delivered", cancelled: "Cancelled", refunded: "Returned or refunded", active: "Active pass", expired: "Ended pass", pending: "Waiting" })[s] ?? s;
export type How = "all" | "online" | "cod" | "other";

export const methodName = (m: string) => ({ razorpay: "Online (Razorpay)", cod: "Cash on delivery", gift_card: "Gift card", manual: "Paid by hand" })[m] ?? m;
const howOf = (method: string): How => (method.startsWith("Online") ? "online" : method.startsWith("Cash") ? "cod" : "other");
const inStage = (s: string, stage: Stage) => stage === "all" || (stage === "toship" ? s === "paid" || s === "confirmed" : s === stage);
export const pick = (rows: Txn[], what: What, how: How, stage: Stage = "all") =>
  rows.filter((r) => (what === "all" || r.type === { received: "Received", collect: "To collect", refunds: "Refund", cancelled: "Cancelled" }[what]) && (how === "all" || howOf(r.method) === how) && inStage(r.status, stage));

/** Refunds are kept as minus amounts, so the lines add up. Cash still with the courier is not counted as received. */
export function totals(rows: Txn[]) {
  const sum = (t: Txn["type"]) => rows.filter((r) => r.type === t).reduce((s, r) => s + r.amount, 0);
  const received = sum("Received"), refunded = Math.abs(sum("Refund")), collect = sum("To collect");
  // Meals: only money that really came in, without orders that were paid back.
  const meals = rows.reduce((s, r) => s + (r.type === "Received" ? r.meal ?? 0 : r.type === "Refund" ? -(r.meal ?? 0) : 0), 0);
  const by = new Map<string, number>();
  for (const r of rows) if (r.type === "Received") by.set(r.method, (by.get(r.method) ?? 0) + r.amount);
  return { received, refunded, net: received - refunded, collect, meals, count: rows.length, methods: [...by].sort((a, b) => b[1] - a[1]) };
}
