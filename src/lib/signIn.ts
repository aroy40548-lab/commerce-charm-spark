import { createServerFn } from "@tanstack/react-start";

export type SignInWays = { google: boolean; whatsapp: boolean; email: boolean };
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
    email: on["email"] !== false,
  };
}

async function load(): Promise<SignInWays> {
  const { featureOn } = await import("./features.server");
  const r = await fetch(`${process.env["SUPABASE_URL"]}/auth/v1/settings`, { headers: { apikey: process.env["SUPABASE_PUBLISHABLE_KEY"] ?? "" }, signal: AbortSignal.timeout(5000) });
  if (!r.ok) throw new Error(String(r.status));
  return waysFrom((await r.json()) as Settings, await featureOn("whatsapp_login"));
}

/** The sign-in ways that really work right now. If the check fails, Google and email stay. */
export const getSignInWays = createServerFn({ method: "GET" }).handler(async (): Promise<SignInWays> => {
  try { return await (await import("./remember.server")).remember("settings:signin", 30_000, load); }
  catch (e) { console.error("sign-in settings", e); return { google: true, whatsapp: false, email: true }; }
});
