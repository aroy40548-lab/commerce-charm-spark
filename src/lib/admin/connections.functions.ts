import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { FIELDS, cleanConn, googleReady, whatsappLoginReady, whatsappOrdersReady } from "@/lib/connections";
import { toE164 } from "@/lib/phone";

/** Keys open the owner's accounts, so only the owner may see or change this page. */
async function owner(context: unknown) {
  const g = await import("./guard.server");
  const me = await g.requireStaff(context as never);
  if (!me.isOwner) throw new Error("Only the store owner can open this page.");
  return { me, g, db: g.db };
}

/** What is saved. Secrets never leave the server; only their last four characters do. */
export const adminConnections = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { me, db } = await owner(context);
    const { conn } = await import("@/lib/connections.server");
    const [c, { error }] = await Promise.all([conn(), db.from("app_secrets").select("connections").eq("id", 1).maybeSingle()]);
    return {
      ready: !error, email: me.email,
      fields: FIELDS.map((f) => { const v = c[f.key]; return { key: f.key, saved: !!v, shown: !v ? "" : f.secret ? `ends with ${v.slice(-4)}` : v }; }),
      google: googleReady(c), whatsappLogin: whatsappLoginReady(c), whatsappOrders: whatsappOrdersReady(c), ownMail: !!c.RESEND_API_KEY,
    };
  });

export const adminSaveConnections = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.record(z.string().max(60), z.string().max(700)).parse(d))
  .handler(async ({ data, context }) => {
    const { db, g } = await owner(context), { set, drop } = cleanConn(data);
    const { data: row, error: e0 } = await db.from("app_secrets").select("connections").eq("id", 1).maybeSingle();
    if (e0) throw new Error("Database update pending. Run safety.sql first.");
    const next = { ...((row?.connections ?? {}) as Record<string, string>), ...set };
    for (const k of drop) delete next[k];
    const { error } = await db.from("app_secrets").upsert({ id: 1, connections: next, updated_at: new Date().toISOString() });
    if (error) throw new Error("Couldn't save the keys. Please try again.");
    const { forget } = await import("@/lib/remember.server");
    forget("conn:"); forget("settings:signin");
    await g.logStaff(context as never, "Changed logins and messages", [...Object.keys(set), ...drop.map((k) => `${k} removed`)].join(", "));
    return { ok: true };
  });

/** Really sends one message, or asks Google whether it knows the client, and says what came back. */
export const adminTestConnection = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ what: z.enum(["google", "login", "order", "email"]), phone: z.string().max(30).default("") }).parse(d))
  .handler(async ({ data, context }): Promise<{ ok: boolean; message: string }> => {
    const { me } = await owner(context);
    const { conn, sendTemplate } = await import("@/lib/connections.server"), c = await conn();
    if (!(await (await import("@/lib/turns.server")).takeTurn("conn-test", me.userId, 10, 600))) return { ok: false, message: "That was a lot of tests. Please wait ten minutes." };
    try {
      if (data.what === "google") {
        if (!googleReady(c)) return { ok: false, message: "Save the client ID and the secret first." };
        // A made-up code: Google complains about the code when ID and secret are right, and about the client when they are not.
        const r = await fetch(process.env["GOOGLE_TOKEN_URL"] ?? "https://oauth2.googleapis.com/token", { method: "POST", signal: AbortSignal.timeout(10_000), headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ code: "test", client_id: c.GOOGLE_CLIENT_ID!, client_secret: c.GOOGLE_CLIENT_SECRET!, redirect_uri: "https://zankyo.in/api/public/google-back", grant_type: "authorization_code" }) });
        const e = ((await r.json().catch(() => ({}))) as { error?: string }).error;
        if (e === "invalid_grant") return { ok: true, message: "Google knows this ID and secret. Now sign in once yourself, in a private window." };
        return { ok: false, message: e === "invalid_client" ? "Google doesn't know this ID and secret together. Copy both again." : e === "redirect_uri_mismatch" ? "ID and secret are right, but the return address isn't in Google yet. Add the address shown here." : `Google says: ${e ?? r.status}` };
      }
      if (data.what === "email") {
        if (!me.email) return { ok: false, message: "Your own account has no email address." };
        const sent = await (await import("@/lib/mailOut.server")).mailOut({ to: me.email, subject: "ZANKYO test email", html: "<p>This is a test from your ZANKYO admin. Order emails work.</p>", text: "This is a test from your ZANKYO admin. Order emails work.", id: `test-${crypto.randomUUID()}` });
        return sent ? { ok: true, message: `Sent to ${me.email}. Look in the inbox, and in spam.` } : { ok: false, message: "No mail is set up yet. Save a Resend key here." };
      }
      const to = toE164(data.phone);
      if (!to) return { ok: false, message: "Enter your WhatsApp number first." };
      if (data.what === "login") {
        if (!whatsappLoginReady(c)) return { ok: false, message: "Save the token, the phone number ID and the login template first." };
        await sendTemplate(c, to, c.WHATSAPP_TEMPLATE!, ["123456"], "123456");
      } else {
        if (!whatsappOrdersReady(c)) return { ok: false, message: "Save the token, the phone number ID and the order template first." };
        await sendTemplate(c, to, c.WHATSAPP_ORDER_TEMPLATE!, ["Test", "ZK0000", "this is a test. Order messages work."]);
      }
      return { ok: true, message: `Meta took the message for ${to}. It should arrive in a few seconds.` };
    } catch (e) { return { ok: false, message: e instanceof Error ? e.message : "The test failed" }; }
  });
