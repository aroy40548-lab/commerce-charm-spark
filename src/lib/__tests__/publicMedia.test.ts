import { describe, expect, it } from "vitest";
import { canServePublicMedia, publicMediaUrl, publicMediaUrls } from "@/lib/publicMedia";

describe("public media access", () => {
  it("serves only media attached to a live item", () => {
    expect(canServePublicMedia({ associated: true, live: true })).toBe(true);
    expect(canServePublicMedia({ associated: false, live: true })).toBe(false);
    expect(canServePublicMedia({ associated: true, live: false })).toBe(false);
  });

  it("blocks hidden, reel-suspended, and banned creators", () => {
    for (const accountStatus of ["hidden", "reel_suspended", "banned"]) {
      expect(canServePublicMedia({ associated: true, live: true, requiresActiveAccount: true, accountStatus })).toBe(false);
    }
    expect(canServePublicMedia({ associated: true, live: true, requiresActiveAccount: true, accountStatus: "active" })).toBe(true);
  });

  it("encodes media paths and de-duplicates generated links", () => {
    expect(publicMediaUrl("posts", "members/a.webp")).toBe("/api/media?bucket=posts&path=members%2Fa.webp");
    expect(publicMediaUrls("reels", ["a.mp4", "a.mp4"]).size).toBe(1);
  });
});