import { createClient } from "@supabase/supabase-js";
import { supabaseAdmin as db } from "@/integrations/supabase/client.server";

const b64 = (b: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
export const randomText = (bytes = 32) => b64(crypto.getRandomValues(new Uint8Array(bytes)));
export const sha256 = async (s: string) => b64(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)));
/** Meets every password rule; nobody ever sees or types it. */
const secretWord = () => `Aa1!${randomText(36)}`;

/** The address people really used, also behind a hosting's proxy. */
export function originOf(request: Request) {
  const u = new URL(request.url), host = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim(), proto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
  return host && /^[a-z0-9.-]+(:\d+)?$/i.test(host) ? `${proto === "http" ? "http" : "https"}://${host}` : u.origin;
}
export const cookieOf = (request: Request, name: string) => new RegExp(`(?:^|;\\s*)${name}=([^;]*)`).exec(request.headers.get("cookie") ?? "")?.[1] ?? "";
export const cookie = (name: string, value: string, seconds: number, secure: boolean) => `${name}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${seconds}${secure ? "; Secure" : ""}`;

export type GoogleSays = { iss?: string; aud?: string; exp?: number; nonce?: string; email?: string; email_verified?: boolean | string; name?: string; picture?: string };
/** Google's answer counts only when it is for this store, fresh, for this very click, and Google has checked the address. */
export function trustGoogle(p: GoogleSays, clientId: string, nonce: string, now = Date.now()) {
  return (p.iss === "https://accounts.google.com" || p.iss === "accounts.google.com") && p.aud === clientId && (p.exp ?? 0) * 1000 > now && !!nonce && p.nonce === nonce && (p.email_verified === true || p.email_verified === "true") && !!p.email;
}
export function readToken(jwt: string): GoogleSays {
  const part = jwt.split(".")[1] ?? "";
  return JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(part.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0)))) as GoogleSays;
}

/** Someone whose email Google has confirmed gets a one-time ticket for that account; new people get an account first. */
export async function ticketForEmail(email: string, name?: string, picture?: string): Promise<string> {
  const mail = email.trim().toLowerCase();
  const made = await db.auth.admin.createUser({ email: mail, email_confirm: true, user_metadata: { ...(name ? { full_name: name, name, first_name: name.split(" ")[0], last_name: name.split(" ").slice(1).join(" ") } : {}), ...(picture ? { avatar_url: picture } : {}) } });
  if (made.error && !/registered|exists/i.test(`${made.error.message} ${made.error.code ?? ""}`)) throw new Error(made.error.message);
  const link = () => db.auth.admin.generateLink({ type: "magiclink", email: mail });
  let { data, error } = await link();
  if (error || !data.user) throw new Error(error?.message ?? "No ticket");
  if (!made.data.user && !data.user.email_confirmed_at) {
    // Somebody typed this address before without proving it: their password must not open the account now.
    const fix = await db.auth.admin.updateUserById(data.user.id, { password: secretWord(), email_confirm: true });
    if (fix.error) throw new Error(fix.error.message);
    ({ data, error } = await link());
    if (error || !data.user) throw new Error(error?.message ?? "No ticket");
  }
  return data.properties!.hashed_token;
}

/**
 * A session for a WhatsApp number whose code was right. The number is the account.
 * Its password is made from the server's own key, so nobody knows it, and signing in on a second phone keeps the first one signed in.
 */
export async function sessionForPhone(phone: string) {
  const digits = phone.replace(/\D/g, ""), word = `Aa1!${await sha256(`wa-login|${digits}|${process.env["SUPABASE_SERVICE_ROLE_KEY"] ?? ""}`)}`;
  const auth = createClient(process.env["SUPABASE_URL"]!, process.env["SUPABASE_PUBLISHABLE_KEY"]!, { auth: { persistSession: false, autoRefreshToken: false } }).auth;
  const enter = async () => (await auth.signInWithPassword({ phone: digits, password: word })).data.session;
  const find = async () => (await db.rpc("login_user_by_phone", { _phone: digits })).data as string | null;
  let id = await find();
  if (!id) {
    const { data, error } = await db.auth.admin.createUser({ phone: digits, phone_confirm: true, password: word, app_metadata: { whatsapp_checked: true } });
    if (error) { id = await find(); if (!id) throw new Error(error.message); } else id = data.user.id;
  }
  const { data: u, error: ue } = await db.auth.admin.getUserById(id);
  if (ue || !u.user) throw new Error(ue?.message ?? "No account");
  // Known to us: just enter. Otherwise somebody made this account before its number was ever checked, or the server's key changed.
  let session = u.user.app_metadata["whatsapp_checked"] ? await enter() : null;
  if (!session) {
    const { error } = await db.auth.admin.updateUserById(id, { password: word, phone_confirm: true, app_metadata: { whatsapp_checked: true } });
    if (error) throw new Error(error.message);
    session = await enter();
    if (!session) throw new Error("No session");
    // Whoever made that account is signed out everywhere.
    await auth.signOut({ scope: "others" });
  }
  return { access_token: session.access_token, refresh_token: session.refresh_token };
}
