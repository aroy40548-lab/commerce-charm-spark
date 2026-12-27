import { describe, expect, it } from "vitest";
import { makePdf } from "@/lib/export/pdf";
import { makeXlsx } from "@/lib/export/xlsx";
import { pick, totals, type Txn } from "@/lib/payments";
import { bounds, spanLabel, spanOf } from "@/lib/period";

const line = (type: Txn["type"], amount: number, method = "Online (Razorpay)"): Txn => ({ at: "2026-12-27T10:00:00Z", type, what: "ZK1", orderId: "1", customer: "=1+1", phone: "", email: "", method, ref: "", goods: 0, discount: 0, shipping: 0, codFee: 0, club: 0, giftCard: 0, amount, status: type === "Refund" ? "refunded" : "paid", address: "", items: "", pieces: 1, orderedAt: "2026-12-27T10:00:00Z", paidAt: null, shippedAt: null, deliveredAt: null, stoppedAt: null, reason: "", courier: "", tracking: "" });

describe("time spans in India time", () => {
  const late = Date.parse("2027-01-31T19:00:00Z"); // 1 February, 00:30 in India
  it("today, months and the financial year", () => {
    expect(spanOf("today", undefined, late)).toEqual({ from: "2027-02-01", to: "2027-02-01" });
    expect(spanOf("7", undefined, late).from).toBe("2027-01-26");
    expect(spanOf("last-month", undefined, late)).toEqual({ from: "2027-01-01", to: "2027-01-31" });
    expect(spanOf("fy", undefined, late).from).toBe("2026-04-01");
    expect(spanOf("last-fy", undefined, late)).toEqual({ from: "2025-04-01", to: "2026-03-31" });
    expect(spanOf("all", undefined, late)).toEqual({ from: null, to: null });
  });
  it("own dates, also typed the wrong way round", () => {
    expect(spanOf("custom", { from: "2027-02-10", to: "2027-02-01" })).toEqual({ from: "2027-02-01", to: "2027-02-10" });
    expect(bounds({ from: "2027-02-01", to: "2027-02-01" })).toEqual({ start: "2027-01-31T18:30:00.000Z", end: "2027-02-01T18:30:00.000Z" });
    expect(spanLabel({ from: null, to: null })).toBe("Everything so far");
  });
});

describe("payments", () => {
  const rows = [line("Received", 1500), line("Received", 999.5, "Cash on delivery"), line("Refund", -500), line("To collect", 700, "Cash on delivery")];
  it("adds up, and cash with the courier is not received yet", () => expect(totals(rows)).toMatchObject({ received: 2499.5, refunded: 500, net: 1999.5, collect: 700, count: 4 }));
  it("filters", () => { expect(pick(rows, "refunds", "all")).toHaveLength(1); expect(pick(rows, "all", "cod")).toHaveLength(2); expect(pick(rows, "all", "all", "refunded")).toHaveLength(1); expect(pick(rows, "all", "all", "toship")).toHaveLength(3); });
  it("Excel keeps a name that looks like a formula as text", () => {
    const s = new TextDecoder().decode(makeXlsx([{ name: "A", head: ["Name"], widths: [10], rows: [["=1+1 & <b>"]] }]));
    expect(s).toContain("=1+1 &amp; &lt;b&gt;</t>");
    expect(s).not.toContain("<f>");
    expect(s.startsWith("PK")).toBe(true);
  });
  it("PDF points at every page", () => {
    const s = new TextDecoder("latin1").decode(makePdf([1, 2].map(() => ({ jpeg: new Uint8Array([255, 216, 255, 217]), w: 1, h: 1 })), [842, 595]));
    expect(s).toContain("/Count 2");
    const at = Number(/startxref\n(\d+)/.exec(s)![1]);
    expect(s.slice(at, at + 4)).toBe("xref");
  });
});
