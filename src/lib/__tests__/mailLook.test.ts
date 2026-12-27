import { numberFromLink, trackingLink } from "@/lib/orderSteps";
import { describe, expect, it } from "vitest";
import { giftMail, orderMail, sampleOrder, teamMail, testMail, type OrderKind } from "@/lib/mailLook";

const KINDS: OrderKind[] = ["confirmed", "packed", "shipped", "out_for_delivery", "delivered", "cancelled", "refunded"];
describe("emails", () => {
  it("every step has its own picture, subject and words, and Gmail shows it whole", () => {
    const all = KINDS.map((k) => orderMail(sampleOrder, k));
    expect(new Set(all.map((m) => m.subject)).size).toBe(7);
    all.forEach((m, i) => {
      expect(m.html).toContain(`/email/${KINDS[i]}.jpg`); expect(m.html).toContain("₹6,008"); expect(m.text).toContain("Total: ₹6,008");
      expect(new TextEncoder().encode(m.html).length).toBeLessThan(100_000); // Gmail cuts at 102 KB
      expect(m.html).not.toMatch(/undefined|null|NaN|\[object/);
    });
  });
  it("nothing a customer types can become code or a bad link", () => {
    const bad = { ...sampleOrder, customer_name: '<img src=x onerror="a()">', cancel_reason: "<script>1</script>", tracking_url: "javascript:alert(1)", courier_name: '"><b>', shipping_address: { full_name: "<i>", address1: "<svg onload=1>", city: "x" }, order_items: [{ title: "<b>T</b>", variant_title: "<u>", quantity: 1, price: 1, image_url: "javascript:1" }] };
    for (const k of KINDS) expect(orderMail(bad, k).html).not.toMatch(/<script>1|javascript:|<svg|<img src=x|<b>T<|<u>|<i>/);
    expect(giftMail({ code: "ZKGIFT-ABCDEF0123456789", value: 500, message: "<b>hi</b>", fromName: "<i>", toName: "</p>" }).html).not.toMatch(/<b>hi|<i>|<\/p>,/);
    expect(teamMail({ name: "<b>", email: "<i>@x" }).html).not.toMatch(/<b>|<i>/);
  });
  it("says the right thing about money", () => {
    const cod = { ...sampleOrder, payment_method: "cod", paid_at: null };
    expect(orderMail(cod, "confirmed").text).toMatch(/pay in cash/);
    expect(orderMail(cod, "out_for_delivery").text).toMatch(/₹6,008 ready in cash/);
    expect(orderMail(sampleOrder, "out_for_delivery").text).not.toMatch(/cash/);
    expect(orderMail(cod, "cancelled").text).toMatch(/No money was taken/);
    expect(orderMail(sampleOrder, "cancelled").text).toMatch(/goes back/);
    expect(orderMail({ ...sampleOrder, donation: 0 }, "confirmed").html).not.toMatch(/Someone will eat/);
  });
  it("finds the number inside a pasted link", () => {
    expect(numberFromLink("https://shiprocket.co/tracking/1490812345678")).toBe("1490812345678");
    expect(numberFromLink("https://www.delhivery.com/track-v2/package/1490812345678?x=1")).toBe("1490812345678");
    expect(numberFromLink("https://www.xpressbees.com/shipment/tracking?awbNo=14344920033")).toBe("14344920033");
    for (const x of ["", "hello", "https://evil.com/tracking/1490812345678", "https://shiprocket.co/tracking/", "https://shiprocket.co.evil.com/tracking/1490812345678"]) expect(numberFromLink(x)).toBe("");
  });
  it("tracks with the courier's link only when there is one", () => {
    expect(orderMail({ ...sampleOrder, tracking_url: "https://track.in/1" }, "shipped").html).toContain('href="https://track.in/1"');
    expect(orderMail({ ...sampleOrder, tracking_url: null }, "shipped").html).toContain('href="https://zankyo.in/account"');
    expect(orderMail(sampleOrder, "shipped").html).toContain("1234567890"); expect(orderMail(sampleOrder, "packed").html).not.toContain("1234567890");
    expect(trackingLink("Delhivery", "149 081")).toBe("https://www.delhivery.com/track-v2/package/149081");
    expect(trackingLink("Blue Dart", "A&b=1")).toBe("https://www.bluedart.com/trackdartresultthirdparty?trackFor=0&trackNo=A%26b%3D1");
    expect(trackingLink("My cousin", "12")).toBeNull(); expect(trackingLink("Delhivery", "")).toBeNull();
    expect(testMail().subject).toMatch(/test/i);
  });
});
