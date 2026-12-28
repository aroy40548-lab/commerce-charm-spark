import { describe, expect, it } from "vitest";
import { COURIERS, courierFromLink, courierStep, stepOf, updateLine } from "@/lib/orderSteps";

describe("order steps", () => {
  it("reads the courier's words", () => {
    expect(courierStep("OUT FOR DELIVERY")).toBe("out_for_delivery");
    expect(courierStep("Delivered")).toBe("delivered");
    for (const t of ["Undelivered", "RTO Delivered", "Not delivered - door locked", "In Transit", "Delivery failed", "", null]) expect(courierStep(t)).toBeNull();
  });
  it("knows how far an order is", () => {
    expect(stepOf({ status: "paid" })).toBe(0);
    expect(stepOf({ status: "confirmed", tracking_status: "Packed" })).toBe(1);
    expect(stepOf({ status: "shipped", tracking_status: "In Transit" })).toBe(2);
    expect(stepOf({ status: "shipped", tracking_status: "Out For Delivery" })).toBe(3);
    expect(stepOf({ status: "delivered" })).toBe(4);
    for (const status of ["pending", "cancelled", "refunded"]) expect(stepOf({ status })).toBe(-1);
  });
  it("asks for cash only when it is still to be paid", () => {
    const b = { number: "ZK1", amount: "₹1,500" };
    expect(updateLine("out_for_delivery", { ...b, cod: true })).toContain("keep ₹1,500 ready");
    expect(updateLine("out_for_delivery", { ...b, cod: false })).not.toContain("₹");
    expect(updateLine("shipped", { ...b, cod: false, courier: "Delhivery", awb: "123" })).toBe("it is on the way with Delhivery, tracking no. 123.");
  });
});

describe("courier from a pasted link", () => {
  it("knows the couriers and never guesses", () => {
    expect(COURIERS[0]).toBe("Shiprocket");
    expect(courierFromLink("https://shiprocket.co/tracking/123")).toBe("Shiprocket");
    expect(courierFromLink(" https://www.delhivery.com/track-v2/package/1 ")).toBe("Delhivery");
    expect(courierFromLink("https://www.bluedart.com/x")).toBe("Blue Dart");
    for (const x of ["", "delhivery", "https://notdelhivery.com/1", "https://delhivery.com.evil.in/1"]) expect(courierFromLink(x)).toBe("");
  });
});
