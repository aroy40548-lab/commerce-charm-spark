import { describe, expect, it } from "vitest";
import { banBody, banPage } from "@/lib/banPage";
import { areaOf, blockText, isActive, type Block } from "@/lib/blocks";

const b = (area: Block["area"], until: string | null = null): Block => ({ area, until, reason: "Spam comments." });

describe("blocks", () => {
  it("end by themselves", () => {
    const now = Date.parse("2027-01-01T00:00:00Z");
    expect(isActive({ until: "2027-01-02T00:00:00Z" }, now)).toBe(true);
    expect(isActive({ until: "2026-12-31T00:00:00Z" }, now)).toBe(false);
    expect(isActive({ until: null }, now)).toBe(true);
    expect(isActive(null, now)).toBe(false);
  });
  it("say what, until when (India time) and why", () => {
    const t = blockText(b("social", "2027-01-03T14:30:00Z"));
    expect(t).toMatch(/banned from ZANKYO Social until 3 January 2027.*8:00/);
    expect(t).toContain("Reason: Spam comments. Questions: help@zankyo.in");
    expect(blockText(b("store"))).toContain("banned from the ZANKYO Store permanently");
    expect(blockText(b("device"))).toContain("banned by the ZANKYO system permanently");
  });
  it("show only where they matter", () => {
    expect(["/social/new", "/reels", "/u/roy", "/p/1"].map(areaOf)).toEqual(["social", "social", "social", "social"]);
    expect(["/shop", "/product/x", "/checkout", "/drops"].map(areaOf)).toEqual(["store", "store", "store", "store"]);
    expect(areaOf("/affiliate")).toBe("affiliate");
    expect(["/", "/account", "/about", "/auth", "/pants", "/useful"].map(areaOf)).toEqual([null, null, null, null, null, null]);
  });
  it("each part has its own page with the ZANKYO email", () => {
    for (const [a, name] of [["social", "ZANKYO Social"], ["store", "the ZANKYO Store"], ["affiliate", "ZANKYO Affiliate"]] as const) {
      expect(banBody(b(a))).toContain(`You're banned from ${name}`);
      expect(banBody(b(a))).toContain("help@zankyo.in");
    }
    expect(banBody(b("device"))).toContain("<h1>You're banned</h1>");
  });
  it("a message can't put code on the ban page", () => {
    const h = banPage({ reason: `<img src=x onerror="alert(1)">`, until: null });
    expect(h).not.toContain("<img src=x");
    expect(h).toContain("&#60;img src=x");
    expect(h).toContain("permanent");
  });
});
