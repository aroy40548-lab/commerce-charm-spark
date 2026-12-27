import { supabaseAdmin as db } from "@/integrations/supabase/client.server";
import { FIELDS, type Conn } from "./connections";
import { remember } from "./remember.server";

/** The saved keys; a key in the hosting's own secrets is used when nothing is saved in the admin. Never send these to a browser. */
export async function conn(): Promise<Conn> {
  const saved = await remember("conn:all", 30_000, async () => {
    const { data, error } = await db.from("app_secrets").select("connections").eq("id", 1).maybeSingle();
    // Before the database update there is no such column.
    if (error) return {} as Record<string, unknown>;
    return (data?.connections ?? {}) as Record<string, unknown>;
  });
  const out: Conn = {};
  for (const f of FIELDS) {
    const v = saved[f.key];
    const value = typeof v === "string" && v ? v : process.env[f.key]?.trim();
    if (value) out[f.key] = value;
  }
  return out;
}

/** One WhatsApp template message through Meta's own API. The error says what Meta said, for the test button. */
export async function sendTemplate(c: Conn, to: string, name: string, texts: string[], button?: string) {
  const parameters = (l: string[]) => l.map((text) => ({ type: "text", text }));
  const r = await fetch(`${process.env["WHATSAPP_API_URL"]?.trim() || "https://graph.facebook.com/v27.0"}/${c.WHATSAPP_PHONE_NUMBER_ID}/messages`, {
    method: "POST", signal: AbortSignal.timeout(8000),
    headers: { Authorization: `Bearer ${c.WHATSAPP_TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      messaging_product: "whatsapp", recipient_type: "individual", to: to.replace(/\D/g, ""), type: "template",
      template: { name, language: { code: c.WHATSAPP_TEMPLATE_LANG || "en" }, components: [{ type: "body", parameters: parameters(texts) }, ...(button ? [{ type: "button", sub_type: "url", index: "0", parameters: parameters([button]) }] : [])] },
    }),
  });
  if (r.ok) return;
  const e = ((await r.json().catch(() => ({}))) as { error?: { code?: number; message?: string } }).error;
  throw new Error(`WhatsApp says: ${(e?.message ?? `error ${r.status}`).slice(0, 200)}${e?.code ? ` (code ${e.code})` : ""}`);
}
