import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { toE164 } from "@/lib/phone";
import { whatsappLoginReady } from "@/lib/connections";

const indian = (v: string) => { const p = toE164(v); return p && p.startsWith("+91") ? p : null; };
async function hashOf(phone: string, code: string) {
  const { sha256 } = await import("./ownLogin.server");
  // Mixed with the server's own key, so the table alone never gives a code away.
  return sha256(`${phone}|${code}|${process.env["SUPABASE_SERVICE_ROLE_KEY"] ?? ""}`);
}

/** Sends a 6-digit code on WhatsApp from the store's own number. */
export const sendLoginCode = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ phone: z.string().max(30) }).parse(d))
  .handler(async ({ data }): Promise<{ ok: true; to: string } | { ok: false; message: string }> => {
    const phone = indian(data.phone);
    if (!phone) return { ok: false, message: "Enter a 10-digit Indian mobile number." };
    const { conn, sendTemplate } = await import("./connections.server"), c = await conn();
    if (!whatsappLoginReady(c)) return { ok: false, message: "WhatsApp sign-in isn't set up yet. Please use another way." };
    // Every message costs the store money, so one number, one visitor and everybody together have a limit.
    const { takeTurn } = await import("./turns.server"), who = await (await import("./clientHash.server")).clientHash("wa-login");
    if (!(await takeTurn("wa", phone, 1, 55))) return { ok: false, message: "Please wait a minute before asking for another code." };
    if (!(await takeTurn("wa", phone, 6, 3600)) || !(await takeTurn("wa-from", who, 12, 3600)) || !(await takeTurn("wa-all", "store", 400, 3600))) return { ok: false, message: "Too many codes were asked for. Please try again in an hour, or use another way." };
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const n = new Uint32Array(1); do crypto.getRandomValues(n); while (n[0]! >= 4_294_000_000);
    const code = String(n[0]! % 1_000_000).padStart(6, "0");
    const { error } = await db.from("login_codes").upsert({ phone, hash: await hashOf(phone, code), tries: 0, expires_at: new Date(Date.now() + 10 * 60_000).toISOString() });
    if (error) { console.error("login code", error.message); return { ok: false, message: "WhatsApp sign-in isn't ready yet. Please use another way." }; }
    try { await sendTemplate(c, phone, c.WHATSAPP_TEMPLATE!, [code], code); }
    catch (e) { console.error("login code", `…${phone.slice(-4)}`, e instanceof Error ? e.message : e); return { ok: false, message: "We couldn't send a WhatsApp code. Check the number or use another way to sign in." }; }
    return { ok: true, to: phone };
  });

/** The right code gives a session. Five wrong tries and the code is dead. */
export const checkLoginCode = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ phone: z.string().max(30), code: z.string().regex(/^\d{6}$/) }).parse(d))
  .handler(async ({ data }): Promise<{ ok: true; access_token: string; refresh_token: string } | { ok: false; message: string }> => {
    const phone = indian(data.phone), wrong = { ok: false as const, message: "That code didn't work. Check it or send a new one." };
    if (!phone) return wrong;
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const { data: right, error } = await db.rpc("use_login_code", { _phone: phone, _hash: await hashOf(phone, data.code) });
    if (error || right !== true) return wrong;
    try { return { ok: true, ...(await (await import("./ownLogin.server")).sessionForPhone(phone)) }; }
    catch (e) { console.error("whatsapp session", e instanceof Error ? e.message : e); return { ok: false, message: "The code was right, but signing in failed. Please try again or use another way." }; }
  });

/** Hands over the one-time ticket that Google sign-in left in a cookie only the server can read. */
export const takeTicket = createServerFn({ method: "POST" }).handler(async (): Promise<{ ticket: string; next: string } | null> => {
  const { getCookie, setCookie } = await import("@tanstack/react-start/server");
  const [ticket, next] = (getCookie("zk_in") ?? "").split("|");
  setCookie("zk_in", "", { path: "/", httpOnly: true, sameSite: "lax", maxAge: 0 });
  const { safeNext } = await import("./safeNext");
  // The cookie reader may have decoded it already.
  let to = next ?? ""; try { to = decodeURIComponent(to); } catch { /* it had a plain % */ }
  return ticket ? { ticket, next: safeNext(to) ?? "/account" } : null;
});
