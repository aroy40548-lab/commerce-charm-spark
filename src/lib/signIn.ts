import { createServerFn } from "@tanstack/react-start";

/** ownGoogle and ownWhatsapp: with the owner's own accounts, saved in Admin → Logins and messages. */
export type SignInWays = { google: boolean; whatsapp: boolean; ownGoogle?: boolean; ownWhatsapp?: boolean };

async function withOwn(w: SignInWays): Promise<SignInWays> {
  const [{ conn }, { googleReady, whatsappLoginReady }] = await Promise.all([import("./connections.server"), import("./connections")]);
  const c = await conn(), ownGoogle = googleReady(c), ownWhatsapp = whatsappLoginReady(c);
  return { ...w, google: w.google || ownGoogle, whatsapp: w.whatsapp || ownWhatsapp, ownGoogle, ownWhatsapp };
}
type Settings = { external?: Record<string, boolean>; phone_autoconfirm?: boolean; sms_provider?: string };

/**
 * WhatsApp codes need three things: the switch in Admin → Settings → Features, phone sign-in through Twilio,
 * and "Auto-confirm SMS" switched OFF. With auto-confirm on, anyone could sign in as somebody else's number without a code.
 */
export function waysFrom(s: Settings, whatsappSwitch: boolean): SignInWays {
  const on = s.external ?? {};
  return {
    google: on["google"] !== false,
    whatsapp: whatsappSwitch && on["phone"] === true && s.phone_autoconfirm === false && /^twilio/.test(s.sms_provider ?? ""),
  };
}

async function load(): Promise<SignInWays> {
  const { featureOn } = await import("./features.server");
  const r = await fetch(`${process.env["SUPABASE_URL"]}/auth/v1/settings`, { headers: { apikey: process.env["SUPABASE_PUBLISHABLE_KEY"] ?? "" }, signal: AbortSignal.timeout(5000) });
  if (!r.ok) throw new Error(String(r.status));
  return withOwn(waysFrom((await r.json()) as Settings, await featureOn("whatsapp_login")));
}

/** The sign-in ways that really work right now. If the check fails, Google stays. */
export const getSignInWays = createServerFn({ method: "GET" }).handler(async (): Promise<SignInWays> => {
  try { return await (await import("./remember.server")).remember("settings:signin", 30_000, load); }
  catch (e) { console.error("sign-in settings", e); return withOwn({ google: true, whatsapp: false }); }
});
