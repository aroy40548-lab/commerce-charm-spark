import { whatsappOrdersReady } from "./connections";
import { conn, sendTemplate } from "./connections.server";

const env = (k: string) => process.env[k]?.trim() ?? "";

const twilio = () => !!(env("TWILIO_ACCOUNT_SID") && env("TWILIO_AUTH_TOKEN") && env("TWILIO_WHATSAPP_FROM") && env("TWILIO_ORDER_CONTENT_SID"));
export const orderWhatsappReady = async () => whatsappOrdersReady(await conn()) || twilio();

/**
 * Sends one order update on WhatsApp, through Meta's own API or through Twilio, whichever is set up.
 * The approved template has three gaps: 1 = first name, 2 = order number, 3 = what happened.
 */
export async function sendOrderWhatsapp(phone: string, gaps: [string, string, string]) {
  // WhatsApp refuses line breaks and long runs of spaces inside a gap.
  const clean = gaps.map((g) => g.replace(/\s+/g, " ").trim().slice(0, 300) || "-");
  const c = await conn();
  if (whatsappOrdersReady(c)) return sendTemplate(c, phone, c.WHATSAPP_ORDER_TEMPLATE!, clean);
  const sid = env("TWILIO_ACCOUNT_SID");
  const r = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
    method: "POST", signal: AbortSignal.timeout(6000),
    headers: { Authorization: `Basic ${btoa(`${sid}:${env("TWILIO_AUTH_TOKEN")}`)}`, "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      To: `whatsapp:${phone}`, From: `whatsapp:${env("TWILIO_WHATSAPP_FROM").replace(/^whatsapp:/, "")}`, ContentSid: env("TWILIO_ORDER_CONTENT_SID"),
      ContentVariables: JSON.stringify({ 1: clean[0], 2: clean[1], 3: clean[2] }),
    }),
  });
  if (!r.ok) throw new Error(`Twilio ${r.status}`);
}
