import { createHmac } from "crypto";
import { describe, expect, it, vi } from "vitest";
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: {} }));
import { codesWait, everyLabel, planPeriod } from "@/lib/membership";
import { verifyPaymentSignature, verifySubscriptionSignature } from "@/lib/store.server";

describe("Club by autopay", () => {
  it("codes wait until the member pieces are used", () => {
    const t = { discountPerItem: 300 };
    expect(codesWait(t, 5)).toMatch(/5 member-price pieces.*they are used/);
    expect(codesWait(t, 1)).toMatch(/1 member-price piece this.*it is used/);
    expect(codesWait(t, 0)).toBeNull();
    expect(codesWait(t, null)).toMatch(/every piece/);
    expect(codesWait({ discountPerItem: 0 }, 5)).toBeNull();
  });
  it("turns the length of a pass into a payment rhythm", () => {
    expect(planPeriod(30)).toEqual({ period: "monthly", interval: 1 });
    expect(planPeriod(90)).toEqual({ period: "monthly", interval: 3 });
    expect(planPeriod(365)).toEqual({ period: "yearly", interval: 1 });
    expect(planPeriod(3)).toEqual({ period: "daily", interval: 7 });
    expect(everyLabel(30)).toBe("every month"); expect(everyLabel(90)).toBe("every 3 months");
  });
  it("accepts only Razorpay's own signature, and not an order's", () => {
    process.env["RAZORPAY_KEY_ID"] = "rzp_test_x"; process.env["RAZORPAY_KEY_SECRET"] = "s3cret";
    const good = createHmac("sha256", "s3cret").update("pay_1|sub_1").digest("hex");
    expect(verifySubscriptionSignature("sub_1", "pay_1", good)).toBe(true);
    expect(verifySubscriptionSignature("sub_2", "pay_1", good)).toBe(false);
    expect(verifySubscriptionSignature("sub_1", "pay_1", "")).toBe(false);
    expect(verifyPaymentSignature("sub_1", "pay_1", good)).toBe(false);
  });
});
