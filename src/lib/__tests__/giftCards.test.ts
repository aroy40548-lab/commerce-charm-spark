import { describe, expect, it } from "vitest";
import { GIFT_CODE, giftLink, giftOrderSchema } from "@/lib/giftCards";

const ok = { amount: 100, finish: "steel", forMe: false, toEmail: "a@b.in", toName: "", fromName: "", message: "" };
describe("gift cards", () => {
  it("takes whole rupees from 100 up, without an upper limit that anybody would notice", () => {
    for (const amount of [100, 777, 250_000, 5_000_000]) expect(giftOrderSchema.safeParse({ ...ok, amount }).success).toBe(true);
    for (const amount of [99, 0, -500, 100.5, NaN, Infinity, "500"]) expect(giftOrderSchema.safeParse({ ...ok, amount }).success).toBe(false);
  });
  it("refuses strange emails, finishes and long messages", () => {
    for (const x of [{ toEmail: "a@b.in\nBcc: c@d.in" }, { finish: "gold" }, { message: "x".repeat(141) }]) expect(giftOrderSchema.safeParse({ ...ok, ...x }).success).toBe(false);
  });
  it("keeps the code behind the #", () => { expect(new URL(giftLink("ZKGIFT-ABCDEF0123456789")).pathname).toBe("/gift-card/open"); expect(GIFT_CODE.test("ZKGIFT-ABCDEF0123456789")).toBe(true); });
});
