/** The keys of the owner's own Google, WhatsApp and mail accounts. Saved in Admin → Logins and messages. */
export const FIELDS = [
  { key: "GOOGLE_CLIENT_ID", group: "google", label: "Client ID", secret: false, ok: /^[\w-]+\.apps\.googleusercontent\.com$/, wrong: "The Google client ID ends with .apps.googleusercontent.com" },
  { key: "GOOGLE_CLIENT_SECRET", group: "google", label: "Client secret", secret: true, ok: /^\S{10,200}$/, wrong: "The Google client secret looks wrong" },
  { key: "WHATSAPP_TOKEN", group: "whatsapp", label: "Permanent token", secret: true, ok: /^\S{20,600}$/, wrong: "The WhatsApp token looks wrong" },
  { key: "WHATSAPP_PHONE_NUMBER_ID", group: "whatsapp", label: "Phone number ID", secret: false, ok: /^\d{8,25}$/, wrong: "The phone number ID has only digits. It is not the phone number" },
  { key: "WHATSAPP_TEMPLATE", group: "whatsapp", label: "Login template name", secret: false, ok: /^[a-z0-9_]{1,120}$/, wrong: "Template names have small letters, numbers and _" },
  { key: "WHATSAPP_ORDER_TEMPLATE", group: "whatsapp", label: "Order template name", secret: false, ok: /^[a-z0-9_]{1,120}$/, wrong: "Template names have small letters, numbers and _" },
  { key: "WHATSAPP_TEMPLATE_LANG", group: "whatsapp", label: "Template language", secret: false, ok: /^[a-z]{2}(_[A-Z]{2})?$/, wrong: "The language looks like en or en_US" },
  { key: "RESEND_API_KEY", group: "email", label: "Resend API key", secret: true, ok: /^re_\S{10,200}$/, wrong: "A Resend key starts with re_" },
  { key: "EMAIL_FROM", group: "email", label: "Send from", secret: false, ok: /^([^<>@]{1,60} <[^\s<>@]+@[^\s<>@]+\.[^\s<>@]+>|[^\s<>@]+@[^\s<>@]+\.[^\s<>@]+)$/, wrong: "Write it like: ZANKYO <orders@zankyo.in>" },
] as const;
export type ConnKey = (typeof FIELDS)[number]["key"];
export type Conn = Partial<Record<ConnKey, string>>;

export const googleReady = (c: Conn) => !!(c.GOOGLE_CLIENT_ID && c.GOOGLE_CLIENT_SECRET);
export const whatsappLoginReady = (c: Conn) => !!(c.WHATSAPP_TOKEN && c.WHATSAPP_PHONE_NUMBER_ID && c.WHATSAPP_TEMPLATE);
export const whatsappOrdersReady = (c: Conn) => !!(c.WHATSAPP_TOKEN && c.WHATSAPP_PHONE_NUMBER_ID && c.WHATSAPP_ORDER_TEMPLATE);

/** Checks what was typed. Empty means: remove. */
export function cleanConn(input: Record<string, string>): { set: Conn; drop: ConnKey[] } {
  const set: Conn = {}, drop: ConnKey[] = [];
  for (const f of FIELDS) {
    if (!(f.key in input)) continue;
    const v = input[f.key]!.trim();
    if (!v) { drop.push(f.key); continue; }
    if (!f.ok.test(v)) throw new Error(f.wrong);
    set[f.key] = v;
  }
  return { set, drop };
}
