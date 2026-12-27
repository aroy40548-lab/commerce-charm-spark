import { mailOut } from "./mailOut.server";
import type { UpdateKind } from "./orderSteps";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

const inr = (n: number) => `₹${Math.round(n).toLocaleString("en-IN")}`;
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

// Best effort: an email failure must never break checkout or fulfilment. The answer goes into the order's timeline.
export async function sendOrderEmail(orderId: string, kind: UpdateKind): Promise<"sent" | "not set up" | "failed" | "no address"> {
  try {
    const { data: o } = await supabaseAdmin.from("orders").select("*, order_items(*)").eq("id", orderId).single();
    if (!o?.email) return "no address";
    const no = `ZK${o.order_number}`;
    const heading = {
      confirmed: `Thanks for your order ${no}`,
      packed: `Your order ${no} is packed`,
      shipped: `Your order ${no} is on the way`,
      out_for_delivery: `Your order ${no} arrives today`,
      delivered: `Your order ${no} was delivered`,
      cancelled: `Your order ${no} was cancelled`,
      refunded: `Your refund for order ${no}`,
    }[kind];
    const intro = {
      confirmed: o.payment_method === "cod" ? "We've got your cash-on-delivery order and we're packing it now." : "Payment received. We're packing your order now.",
      shipped: `Courier: ${esc(o.courier_name ?? "our delivery partner")}${o.awb_code ? ` · Tracking no. ${esc(o.awb_code)}` : ""}.`,
      packed: "It is packed and waits for the courier. We'll write again when it leaves.",
      out_for_delivery: `It is out for delivery.${o.payment_method === "cod" && !o.paid_at ? ` Please keep ${inr(Number(o.total))} ready in cash.` : ""}`,
      refunded: `${inr(Number(o.total))} is on its way back to you. Banks can take 5 to 7 working days.`,
      delivered: "Enjoy your fit! You can now leave a photo review on the product page.",
      cancelled: o.cancel_reason ? `Reason: ${esc(o.cancel_reason)}. Any payment will be refunded to the original method.` : "Any payment will be refunded to the original method.",
    }[kind];
    const rows = o.order_items
      .map((i) => `<tr><td style="padding:6px 0">${esc(i.title)}${i.variant_title ? ` (${esc(i.variant_title)})` : ""} × ${i.quantity}</td><td align="right">${inr(Number(i.price) * i.quantity)}</td></tr>`)
      .join("");
    const track = o.tracking_url ? `<p><a href="${esc(o.tracking_url)}" style="background:#000;color:#fff;padding:12px 20px;border-radius:8px;text-decoration:none">Track shipment</a></p>` : "";
    const html = `<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#111">
      <h2>${heading}</h2><p style="color:#555">${intro}</p>${track}
      <table width="100%" style="border-top:1px solid #eee;margin-top:16px;font-size:14px">${rows}
      <tr><td style="padding-top:10px;border-top:1px solid #eee"><b>Total</b></td><td align="right" style="padding-top:10px;border-top:1px solid #eee"><b>${inr(Number(o.total))}</b></td></tr></table>
      <p style="color:#999;font-size:12px;margin-top:24px">See all your orders at https://zankyo.in/account · Questions? Reply to help@zankyo.in</p></div>`;
    if (!(await mailOut({ to: o.email, subject: heading, html, text: `${heading}\n${intro}\nTotal ${inr(Number(o.total))}`, id: `${o.id}-${kind}` }))) return "not set up";
    return "sent";
  } catch (e) {
    console.error("order email failed", kind, orderId, e);
    return "failed";
  }
}

/** The code of a new gift card, sent to the person it is for. `open` adds the button that cuts the card open on the website. */
export async function sendGiftCardEmail(g: { to: string; code: string; value: number; expires: string | null; open?: boolean; toName?: string; fromName?: string; message?: string }): Promise<"sent" | "not set up" | "failed"> {
  try {
    const { giftLink } = await import("./giftCards");
    const until = g.expires ? ` It works until ${new Date(g.expires).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata" })}.` : "";
    const heading = g.fromName ? `${g.fromName} sent you a ZANKYO gift card: ${inr(g.value)}` : `Your ZANKYO gift card: ${inr(g.value)}`, link = giftLink(g.code);
    const how = `Type the code into "Gift card" at checkout on zankyo.in. What you don't use stays on the card.${until} Anyone who has the code can use it, so keep it safe.`;
    const words = g.message ? `<p style="font-size:19px;line-height:1.5;margin:0 0 20px">${esc(g.message)}</p>` : "";
    const button = g.open ? `<p style="margin:0 0 22px"><a href="${link}" style="display:inline-block;background:#c8141d;color:#fff;padding:16px 28px;text-decoration:none;font-weight:bold">Cut the card open</a></p>` : "";
    const html = `<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#111"><h2>${esc(heading)}</h2>${g.toName ? `<p>Hi ${esc(g.toName)},</p>` : ""}${words}${button}<p style="background:#111;color:#fff;padding:18px;font-size:17px;word-break:break-all"><b>${esc(g.code)}</b></p><p style="color:#555">${how}</p><p style="color:#999;font-size:12px;margin-top:24px">Questions? Write to help@zankyo.in</p></div>`;
    return (await mailOut({ to: g.to, subject: heading, html, text: `${heading}\n${g.message ?? ""}\n${g.code}\n${g.open ? `${link}\n` : ""}${how}`, id: `gift-${g.code}` })) ? "sent" : "not set up";
  } catch (e) {
    console.error("gift card email failed", e instanceof Error ? e.message : e);
    return "failed";
  }
}
