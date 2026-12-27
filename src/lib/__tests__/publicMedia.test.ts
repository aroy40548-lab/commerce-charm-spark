import { describe, expect, it } from "vitest";
import { canServePublicMedia, mediaHeaders, publicMediaUrl, publicMediaUrls } from "@/lib/publicMedia";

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

  it("never lets an uploaded file open as a page", () => {
    for (const t of ["text/html", "image/svg+xml", "application/xhtml+xml", "text/javascript", "", null]) {
      expect(mediaHeaders(t)["Content-Type"]).toBe("application/octet-stream");
      expect(mediaHeaders(t)["Content-Disposition"]).toBe("attachment");
    }
    expect(mediaHeaders("image/webp")["Content-Type"]).toBe("image/webp");
    expect(mediaHeaders("video/mp4; codecs=x")["Content-Type"]).toBe("video/mp4");
    expect(mediaHeaders("image/webp")["Content-Security-Policy"]).toContain("sandbox");
  });

  it("encodes media paths and de-duplicates generated links", () => {
    expect(publicMediaUrl("posts", "members/a.webp")).toBe("/api/media?bucket=posts&path=members%2Fa.webp");
    expect(publicMediaUrls("reels", ["a.mp4", "a.mp4"]).size).toBe(1);
  });
});