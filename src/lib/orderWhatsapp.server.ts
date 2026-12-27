const env = (k: string) => process.env[k]?.trim() ?? "";

const meta = () => !!(env("WHATSAPP_TOKEN") && env("WHATSAPP_PHONE_NUMBER_ID") && env("WHATSAPP_ORDER_TEMPLATE"));
const twilio = () => !!(env("TWILIO_ACCOUNT_SID") && env("TWILIO_AUTH_TOKEN") && env("TWILIO_WHATSAPP_FROM") && env("TWILIO_ORDER_CONTENT_SID"));
export const orderWhatsappReady = () => meta() || twilio();

/**
 * Sends one order update on WhatsApp, through Meta's own API or through Twilio, whichever is set up.
 * The approved template has three gaps: 1 = first name, 2 = order number, 3 = what happened.
 */
export async function sendOrderWhatsapp(phone: string, gaps: [string, string, string]) {
  // WhatsApp refuses line breaks and long runs of spaces inside a gap.
  const clean = gaps.map((g) => g.replace(/\s+/g, " ").trim().slice(0, 300) || "-");
  if (meta()) {
    const r = await fetch(`${env("WHATSAPP_API_URL") || "https://graph.facebook.com/v27.0"}/${env("WHATSAPP_PHONE_NUMBER_ID")}/messages`, {
      method: "POST", signal: AbortSignal.timeout(6000),
      headers: { Authorization: `Bearer ${env("WHATSAPP_TOKEN")}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        messaging_product: "whatsapp", recipient_type: "individual", to: phone.replace(/\D/g, ""), type: "template",
        template: { name: env("WHATSAPP_ORDER_TEMPLATE"), language: { code: env("WHATSAPP_TEMPLATE_LANG") || "en_US" }, components: [{ type: "body", parameters: clean.map((text) => ({ type: "text", text })) }] },
      }),
    });
    if (!r.ok) throw new Error(`WhatsApp ${r.status}`);
    return;
  }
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
