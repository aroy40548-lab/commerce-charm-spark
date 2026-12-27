import { describe, expect, it } from "vitest";
import { mergeFeatures } from "@/lib/features";
import { toE164 } from "@/lib/phone";
import { waysFrom } from "@/lib/signIn";

const live = { external: { google: true, email: true, phone: true }, phone_autoconfirm: false, sms_provider: "twilio" };

describe("sign-in ways", () => {
  it("offers WhatsApp only when it is switched on and codes are really checked", () => {
    expect(waysFrom(live, true)).toEqual({ google: true, whatsapp: true, email: true });
    expect(waysFrom(live, false).whatsapp).toBe(false);
    expect(waysFrom({ ...live, phone_autoconfirm: true }, true).whatsapp).toBe(false);
    expect(waysFrom({ ...live, sms_provider: "vonage" }, true).whatsapp).toBe(false);
    expect(waysFrom({ external: live.external, sms_provider: "twilio" }, true).whatsapp).toBe(false);
  });
  it("the switch starts off, the others stay on", () => {
    expect(mergeFeatures({}).whatsapp_login).toBe(false);
    expect(mergeFeatures({ whatsapp_login: true }).whatsapp_login).toBe(true);
    expect(mergeFeatures({}).social).toBe(true);
  });
  it("reads Indian numbers however they are typed", () => {
    for (const n of ["9876543210", "098765-43210", "+91 98765 43210", "0091 9876543210"]) expect(toE164(n)).toBe("+919876543210");
    for (const n of ["", "12345", "1234567890"]) expect(toE164(n)).toBeNull();
  });
});
