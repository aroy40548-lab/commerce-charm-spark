import { describe, expect, it, vi } from "vitest";
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: {} }));
import { cleanConn, googleReady, whatsappLoginReady } from "@/lib/connections";
import { cookieOf, originOf, trustGoogle } from "@/lib/ownLogin.server";

const now = Date.parse("2027-01-01T00:00:00Z"), good = { iss: "https://accounts.google.com", aud: "me", exp: now / 1000 + 60, nonce: "n", email: "a@b.in", email_verified: true };
describe("own sign-in", () => {
  it("believes Google only for this store, this click and a checked address", () => {
    expect(trustGoogle(good, "me", "n", now)).toBe(true);
    for (const bad of [{ aud: "other" }, { iss: "https://evil.com" }, { exp: now / 1000 - 1 }, { nonce: "x" }, { email_verified: false }, { email: "" }]) expect(trustGoogle({ ...good, ...bad }, "me", "n", now)).toBe(false);
    expect(trustGoogle({ ...good, nonce: "" }, "me", "", now)).toBe(false);
  });
  it("uses the address people see, but never a strange one", () => {
    expect(originOf(new Request("http://10.0.0.1/x", { headers: { "x-forwarded-host": "zankyo.in", "x-forwarded-proto": "https" } }))).toBe("https://zankyo.in");
    expect(originOf(new Request("https://zankyo.in/x", { headers: { "x-forwarded-host": "evil.com/a@" } }))).toBe("https://zankyo.in");
  });
  it("reads exactly its own cookie", () => {
    const r = new Request("https://z.in", { headers: { cookie: "a=1; xzk_g=no; zk_g=yes.1" } });
    expect(cookieOf(r, "zk_g")).toBe("yes.1");
  });
  it("checks keys before saving and knows what is ready", () => {
    expect(() => cleanConn({ GOOGLE_CLIENT_ID: "hello" })).toThrow(/googleusercontent/);
    expect(() => cleanConn({ WHATSAPP_PHONE_NUMBER_ID: "+91 98765" })).toThrow(/digits/);
    expect(() => cleanConn({ EMAIL_FROM: "x\nBcc: y@z.in" })).toThrow();
    const { set, drop } = cleanConn({ GOOGLE_CLIENT_ID: " 1-a.apps.googleusercontent.com ", GOOGLE_CLIENT_SECRET: "GOCSPX-abcdefghij", RESEND_API_KEY: "", STRANGE: "x" });
    expect(googleReady(set)).toBe(true); expect(whatsappLoginReady(set)).toBe(false); expect(drop).toEqual(["RESEND_API_KEY"]); expect(Object.keys(set)).toHaveLength(2);
  });
});
