import { describe, expect, it } from "vitest";
import { bookingNo, handBookingSchema, pairsTaken, prebookSchema, prebookTerms, stageSchema } from "../prebook";
import { prebookMail } from "../mailLook";

describe("pre-book terms", () => {
  it("starts with 2,500, 1,000 now, opening 2 January India time", () => {
    const t = prebookTerms({});
    expect([t.price, t.now, t.later, t.front, t.taking, t.countFrom]).toEqual([2500, 1000, 1500, true, true, 10]);
    expect(new Date(t.opens).toISOString()).toBe("2027-01-01T18:30:00.000Z");
  });
  it("never asks more now than the full price, and ignores nonsense", () => {
    expect(prebookTerms({ "pre.price": "800", "pre.now": "1000" })).toMatchObject({ price: 800, now: 800, later: 0 });
    expect(prebookTerms({ "pre.price": "abc", "pre.now": "-5" })).toMatchObject({ price: 2500, now: 1000 });
    expect(prebookTerms({}).early).toEqual({ price: 1999, pairs: 20 });
    expect([prebookTerms({ "pre.pairs": "0" }).early, prebookTerms({ "pre.pairs": "x" }).early, prebookTerms({ "pre.early": "2600" }).early]).toEqual([null, null, null]);
    expect(prebookTerms({ "pre.count": "0" }).countFrom).toBe(0);
  });
});
describe("pre-book form", () => {
  it("cleans the number and refuses unknown sizes", () => {
    expect(prebookSchema.parse({ size: "32", name: " Riya ", phone: "98765 43210" })).toEqual({ size: "32", name: "Riya", phone: "+919876543210" });
    expect(prebookSchema.safeParse({ size: "33", name: "Riya", phone: "9876543210" }).success).toBe(false);
  });
  it("a hand booking needs money and how it was paid", () => {
    expect(handBookingSchema.safeParse({ size: "32", name: "Dev", phone: "9876543210", email: "", paid: 0, how: "UPI" }).success).toBe(false);
    expect(handBookingSchema.safeParse({ size: "32", name: "Dev", phone: "9876543210", email: "", paid: 1000, how: "UPI" }).success).toBe(true);
  });
});
it("mail shows the same booking number and what is left, and escapes names", () => {
  const id = "a1b2c3d4-0000-4000-8000-000000000000", m = prebookMail({ id, name: "<b>Riya</b>", size: "32", price: 2500, paid: 1000 }, "paid");
  expect(m.html).toContain(bookingNo(id)); expect(m.text).toContain("₹1,500"); expect(m.html).not.toContain("<b>Riya</b>");
});

it("steps: only known steps, and only safe tracking links", () => {
  const id = "a1b2c3d4-0000-4000-8000-000000000000", ok = (x: object) => stageSchema.safeParse({ id, stage: "shipped", ...x }).success;
  expect([ok({}), ok({ track: "" }), ok({ track: "https://x.in/1" }), ok({ track: "javascript:alert(1)" }), ok({ track: "http://x.in" }), ok({ stage: "lost" })]).toEqual([true, true, true, false, false, false]);
  const b = { id, name: "Riya", size: "32", price: 2500, paid: 1000 };
  expect(prebookMail({ ...b, track: "https://x.in/1" }, "shipped").html).toContain("https://x.in/1");
  expect(prebookMail(b, "delivered").subject).toBe(`Delivered: booking ${bookingNo(id)}`);
});

it("first pairs: paid ones count, others who are paying hold a place for 10 minutes, one place per person", () => {
  const now = Date.parse("2027-01-02T00:10:00Z"), at = (min: number) => new Date(now - min * 60_000).toISOString(), r = (id: string, user_id: string, status: string, min: number) => ({ id, user_id, status, created_at: at(min) });
  const rows = [r("a", "1", "paid", 99), r("b", "2", "refunding", 99), r("c", "3", "refunded", 99), r("d", "4", "pending", 2), r("e", "4", "pending", 1), r("f", "5", "pending", 11), r("g", "6", "pending", 1)];
  expect(pairsTaken(rows, null, now)).toBe(4);
  expect(pairsTaken(rows, "4", now)).toBe(3);
  // Two presses at the same moment: only one of them is before the other.
  const same = [r("x", "7", "pending", 1), r("y", "8", "pending", 1)];
  expect([pairsTaken(same, "7", now, same[0]), pairsTaken(same, "8", now, same[1])]).toEqual([0, 1]);
});
