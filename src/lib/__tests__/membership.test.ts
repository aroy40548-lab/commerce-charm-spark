import { dropOpensFor } from "@/lib/membership";
import {  describe, expect, it } from "vitest";
import {type PublicTier, bestNudge, daysUntil, dropOpensAt, durationLabel, earlyLabel, headlineTier, liveBadge, memberDiscount, memberPrice, monthStart, piecesUsed, programStatus, tryOnMembersOnly, tryOnMode } from "@/lib/membership";
import { featureForPath, mergeFeatures } from "@/lib/features";

const tier = (o: Partial<PublicTier>): PublicTier => ({
  id: o.slug ?? "x", slug: "x", name: "X", badge: "silver", price: 99, durationDays: 90, discountPerItem: 150, monthlyPieces: null,
  affiliateRate: null, earlyDropHours: 0, feedBoost: 1, freeShipping: true, vaultAccess: false, ...o,
});
const silver = tier({ id: "s", slug: "silver", name: "Silver Pass", price: 99, discountPerItem: 150 });
const gold = tier({ id: "g", slug: "gold", name: "Gold Club", badge: "gold", price: 199, discountPerItem: 300, monthlyPieces: null, earlyDropHours: 1 });
const obsidian = tier({ id: "o", slug: "obsidian", name: "Obsidian VIP", badge: "obsidian", price: 499, durationDays: 365, discountPerItem: 300, monthlyPieces: null, affiliateRate: 4, earlyDropHours: 24, vaultAccess: true });

describe("member discount", () => {
  it("takes the flat amount off every item, times quantity", () => {
    expect(memberDiscount([{ price: 1799, quantity: 1 }, { price: 999, quantity: 2 }], 300)).toBe(900);
  });
  it("never takes an item below zero", () => {
    expect(memberDiscount([{ price: 120, quantity: 2 }], 300)).toBe(240);
    expect(memberPrice(120, 300)).toBe(0);
    expect(memberPrice(1799, 300)).toBe(1499);
  });
  it("is zero with no discount", () => {
    expect(memberDiscount([{ price: 500, quantity: 3 }], 0)).toBe(0);
  });
});

describe("checkout nudge", () => {
  const bag = [{ price: 1799, quantity: 1 }, { price: 1299, quantity: 1 }];
  it("picks the pass with the best net saving (PDF example: Silver saves ₹300, nets ₹201)", () => {
    const n = bestNudge([silver], bag)!;
    expect(n.saving).toBe(300);
    expect(n.net).toBe(201);
  });
  it("prefers Gold when it nets more", () => {
    const n = bestNudge([silver, gold, obsidian], bag)!;
    expect(n.tier.slug).toBe("gold");
    expect(n.net).toBe(401);
  });
  it("offers nothing when no pass pays for itself", () => {
    expect(bestNudge([obsidian], [{ price: 200, quantity: 1 }])).toBeNull();
  });
  it("advertises the biggest per-item saving, cheapest first", () => {
    expect(headlineTier([obsidian, silver, gold])?.slug).toBe("gold");
  });
});

describe("program switch and schedule", () => {
  const now = Date.parse("2026-11-12T10:00:00Z");
  it("is paused when switched off", () => {
    expect(programStatus({ enabled: false, start: null, end: null }, now)).toBe("paused");
  });
  it("respects start and end", () => {
    expect(programStatus({ enabled: true, start: "2026-11-13T00:00:00Z", end: null }, now)).toBe("scheduled");
    expect(programStatus({ enabled: true, start: null, end: "2026-11-12T09:00:00Z" }, now)).toBe("ended");
    expect(programStatus({ enabled: true, start: "2026-11-01T00:00:00Z", end: "2026-11-30T00:00:00Z" }, now)).toBe("live");
  });
});

describe("drops and badges", () => {
  it("opens drops early for members", () => {
    expect(dropOpensAt("2026-11-20T12:00:00.000Z", 24)).toBe("2026-11-19T12:00:00.000Z");
    expect(dropOpensAt("2026-11-20T12:00:00.000Z", 0)).toBe("2026-11-20T12:00:00.000Z");
  });
  it("only shows a badge while the pass runs", () => {
    const now = Date.parse("2026-11-12T10:00:00Z");
    expect(liveBadge("gold", "2026-12-01T00:00:00Z", now)).toBe("gold");
    expect(liveBadge("gold", "2026-11-01T00:00:00Z", now)).toBeNull();
    expect(liveBadge("diamond", "2026-12-01T00:00:00Z", now)).toBeNull();
  });
  it("labels durations simply", () => {
    expect(durationLabel(90)).toBe("3 months");
    expect(durationLabel(365)).toBe("1 year");
    expect(earlyLabel(1)).toBe("1 hour");
    expect(earlyLabel(24)).toBe("24 hours");
    expect(earlyLabel(48)).toBe("2 days");
  });
});

describe("feature switches", () => {
  it("maps paused pages to their switch", () => {
    expect(featureForPath("/reels")).toBe("reels");
    expect(featureForPath("/reels/studio")).toBe("reels");
    expect(featureForPath("/social/inbox")).toBe("social");
    expect(featureForPath("/u/someone")).toBe("social");
    expect(featureForPath("/drops")).toBe("drops");
    expect(featureForPath("/affiliate")).toBe("affiliates");
    expect(featureForPath("/product/tee")).toBeNull();
  });
  it("defaults missing switches to on", () => {
    const f = mergeFeatures({ reels: false });
    expect(f.reels).toBe(false);
    expect(f.social).toBe(true);
  });
});

describe("live try-on access", () => {
  const until = "2028-04-12T00:00:00+05:30";
  const before = Date.parse("2028-04-11T18:29:59Z");
  const after = Date.parse("2028-04-11T18:30:00Z");
  it("is free for everyone until the end date, then members only by itself", () => {
    expect(tryOnMode({ membersOnly: false, freeUntil: until }, before)).toBe("public_until");
    expect(tryOnMode({ membersOnly: false, freeUntil: until }, after)).toBe("members_auto");
    expect(tryOnMembersOnly(tryOnMode({ membersOnly: false, freeUntil: until }, after))).toBe(true);
  });
  it("stays public with no end date, and the manual switch always wins", () => {
    expect(tryOnMode({ membersOnly: false, freeUntil: null })).toBe("public");
    expect(tryOnMode({ membersOnly: true, freeUntil: until }, before)).toBe("members");
  });
  it("counts days left", () => {
    expect(daysUntil(until, Date.parse("2026-11-12T00:00:00+05:30"))).toBe(517);
    expect(daysUntil(until, after)).toBe(0);
  });
});

describe("pieces a month", () => {
  const bag = [{ price: 1000, quantity: 2 }, { price: 200, quantity: 1 }, { price: 1500, quantity: 1 }];
  it("covers only so many pieces, the best ones first", () => {
    expect(memberDiscount(bag, 300)).toBe(1100);
    expect(memberDiscount(bag, 300, 3)).toBe(900);
    expect(memberDiscount(bag, 300, 0)).toBe(0);
  });
  it("starts again every 30 days", () => {
    const s = "2027-01-01T00:00:00.000Z", day = 86_400_000;
    expect(monthStart(s, Date.parse(s) + 29 * day)).toBe(s);
    expect(monthStart(s, Date.parse(s) + 31 * day)).toBe("2027-01-31T00:00:00.000Z");
  });
  it("counts what was used, also with an older pass", () => {
    expect(piecesUsed([{ member_discount: 600, member_tier: "gold" }, { member_discount: 450, member_tier: "silver" }], (t) => (t === "silver" ? 150 : 300))).toBe(5);
  });
});

describe("who gets into a drop when", () => {
  const drop = { drop_at: "2027-03-02T14:30:00.000Z", vip_only: false };
  it("everybody at the time, members earlier by their pass", () => {
    expect(dropOpensFor(drop, null)).toBe("2027-03-02T14:30:00.000Z");
    expect(dropOpensFor(drop, { earlyHours: 1, vault: false })).toBe("2027-03-02T13:30:00.000Z");
    expect(dropOpensFor(drop, { earlyHours: 24, vault: true })).toBe("2027-03-01T14:30:00.000Z");
  });
  it("a Vault drop never opens without Vault access", () => {
    expect(dropOpensFor({ ...drop, vip_only: true }, null)).toBeNull();
    expect(dropOpensFor({ ...drop, vip_only: true }, { earlyHours: 1, vault: false })).toBeNull();
    expect(dropOpensFor({ ...drop, vip_only: true }, { earlyHours: 24, vault: true })).toBe("2027-03-01T14:30:00.000Z");
  });
});
