import { describe, expect, it } from "vitest";
import { indiaYear } from "@/components/Footer";

describe("copyright year", () => {
  it("changes at midnight in India", () => {
    expect(indiaYear(Date.parse("2026-12-31T23:59:59+05:30"))).toBe(2026);
    expect(indiaYear(Date.parse("2027-01-01T00:00:00+05:30"))).toBe(2027);
    expect(indiaYear(Date.parse("2031-06-01T00:00:00+05:30"))).toBe(2031);
  });
});
