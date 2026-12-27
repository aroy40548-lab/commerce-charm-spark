import { conn } from "./connections.server";

/** Sends one store email: with the owner's own Resend account when its key is saved, else the hosting's mail. False = no mail is set up. */
export async function mailOut(m: { to: string; subject: string; html: string; text: string; id: string }): Promise<boolean> {
  const c = await conn();
  if (c.RESEND_API_KEY) {
    const r = await fetch(`${process.env["RESEND_API_URL"]?.trim() || "https://api.resend.com"}/emails`, {
      method: "POST", signal: AbortSignal.timeout(10_000),
      headers: { Authorization: `Bearer ${c.RESEND_API_KEY}`, "Content-Type": "application/json", "Idempotency-Key": m.id },
      body: JSON.stringify({ from: c.EMAIL_FROM || "ZANKYO <orders@zankyo.in>", to: [m.to], reply_to: "help@zankyo.in", subject: m.subject, html: m.html, text: m.text }),
    });
    if (!r.ok) { const e = (await r.json().catch(() => ({}))) as { message?: string }; throw new Error(`Resend says: ${(e.message ?? `error ${r.status}`).slice(0, 200)}`); }
    return true;
  }
  const apiKey = process.env["LOVABLE_API_KEY"];
  if (!apiKey) return false;
  const { sendLovableEmail } = await import("@lovable.dev/email-js");
  await sendLovableEmail(
    { to: m.to, from: "ZANKYO <orders@notify.zankyo.in>", sender_domain: "notify.zankyo.in", subject: m.subject, html: m.html, text: m.text, purpose: "transactional", reply_to: "help@zankyo.in", idempotency_key: m.id },
    { apiKey, sendUrl: process.env["LOVABLE_SEND_URL"] },
  );
  return true;
}
