import { giftMail, orderMail } from "./mailLook";
import { mailOut } from "./mailOut.server";
import type { UpdateKind } from "./orderSteps";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

// Best effort: an email failure must never break checkout or fulfilment. The answer goes into the order's timeline.
export async function sendOrderEmail(orderId: string, kind: UpdateKind): Promise<"sent" | "not set up" | "failed" | "no address"> {
  try {
    const { data: o } = await supabaseAdmin.from("orders").select("*, order_items(*)").eq("id", orderId).single();
    if (!o?.email) return "no address";
    return (await mailOut({ to: o.email, ...orderMail(o, kind), id: `${o.id}-${kind}` })) ? "sent" : "not set up";
  } catch (e) {
    console.error("order email failed", kind, orderId, e);
    return "failed";
  }
}

/** The code of a new gift card, sent to the person it is for. `open` adds the button that cuts the card open on the website. */
export async function sendGiftCardEmail(g: { to: string; code: string; value: number; expires: string | null; open?: boolean; toName?: string; fromName?: string; message?: string }): Promise<"sent" | "not set up" | "failed"> {
  try {
    const { giftLink } = await import("./giftCards");
    const until = g.expires ? new Date(g.expires).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata" }) : "";
    const mail = giftMail({ code: g.code, value: g.value, until, ...(g.open ? { link: giftLink(g.code) } : {}), ...(g.toName ? { toName: g.toName } : {}), ...(g.fromName ? { fromName: g.fromName } : {}), ...(g.message ? { message: g.message } : {}) });
    return (await mailOut({ to: g.to, ...mail, id: `gift-${g.code}` })) ? "sent" : "not set up";
  } catch (e) {
    console.error("gift card email failed", e instanceof Error ? e.message : e);
    return "failed";
  }
}
