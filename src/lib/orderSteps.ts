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

/** The courier's own page for this parcel, when only the name and the number were typed in. */
export function trackingLink(courier: string | null | undefined, awb: string | null | undefined): string | null {
  const c = (courier ?? "").toLowerCase().replace(/[^a-z]/g, ""), n = encodeURIComponent((awb ?? "").replace(/\s/g, ""));
  if (!n) return null;
  if (c.includes("delhivery")) return `https://www.delhivery.com/track-v2/package/${n}`;
  if (c.includes("bluedart")) return `https://www.bluedart.com/trackdartresultthirdparty?trackFor=0&trackNo=${n}`;
  if (c.includes("xpressbees")) return `https://www.xpressbees.com/shipment/tracking?awbNo=${n}`;
  if (c.includes("ekart")) return `https://ekartlogistics.com/shipmenttrack/${n}`;
  if (c.includes("shiprocket")) return `https://shiprocket.co/tracking/${n}`;
  if (c.includes("dtdc")) return `https://www.dtdc.com/track-your-shipment/?awb=${n}`;
  return null;
}

/** The couriers to pick from; the first one is chosen when nothing was picked. */
export const COURIERS = ["Shiprocket", "Delhivery", "Blue Dart", "DTDC", "Ekart", "XpressBees", "India Post", "Self delivery"];

/** Which courier a pasted tracking link belongs to, "" when we don't know the site. */
export function courierFromLink(link: string): string {
  try {
    const h = new URL(link.trim()).hostname, sites: Record<string, string> = { "shiprocket.co": "Shiprocket", "shiprocket.in": "Shiprocket", "delhivery.com": "Delhivery", "bluedart.com": "Blue Dart", "dtdc.com": "DTDC", "dtdc.in": "DTDC", "ekartlogistics.com": "Ekart", "xpressbees.com": "XpressBees", "indiapost.gov.in": "India Post" };
    return Object.entries(sites).find(([s]) => h === s || h.endsWith(`.${s}`))?.[1] ?? "";
  } catch { return ""; }
}

/** The tracking number inside a courier's link, so pasting the link is enough. */
export function numberFromLink(link: string | null | undefined): string {
  if (!link) return "";
  try {
    const u = new URL(link);
    if (!/(^|\.)(shiprocket\.(co|in)|delhivery\.com|ekartlogistics\.com|xpressbees\.com|bluedart\.com|dtdc\.com)$/.test(u.hostname)) return "";
    const q = u.searchParams.get("awb") ?? u.searchParams.get("awbNo") ?? u.searchParams.get("trackNo") ?? "", last = u.pathname.split("/").filter(Boolean).at(-1) ?? "";
    return [q, last].find((x) => /^(?=.*\d{5})[A-Za-z0-9-]{8,30}$/.test(x)) ?? "";
  } catch { return ""; }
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
