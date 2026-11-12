import { describe, expect, it } from "vitest";
import { announcementFromRow, announcementStatus, isoToIstInput, istInputToIso, ANNOUNCEMENT_DEFAULTS } from "../announcement";

const END = "2026-12-27T18:29:59.999Z";

describe("announcement bar status", () => {
  it("is live before the end time", () => expect(announcementStatus({ enabled: true, endsAt: END }, Date.parse("2026-12-01T00:00:00Z"))).toBe("live"));
  it("auto-expires once the end time passes", () => expect(announcementStatus({ enabled: true, endsAt: END }, Date.parse(END) + 1)).toBe("expired"));
  it("paused wins over the timer", () => expect(announcementStatus({ enabled: false, endsAt: END }, 0)).toBe("paused"));
  it("runs forever with no end time", () => expect(announcementStatus({ enabled: true, endsAt: null }, Date.parse("2099-01-01"))).toBe("live"));
});

describe("announcement settings row", () => {
  it("falls back to the old hardcoded offer", () => expect(announcementFromRow(null)).toEqual(ANNOUNCEMENT_DEFAULTS));
  it("uppercases the code and keeps an empty tag", () => {
    const a = announcementFromRow({ announcement_code: " flash10 ", announcement_tag: "", announcement_ends_at: null });
    expect(a.code).toBe("FLASH10");
    expect(a.tag).toBe("");
    expect(a.endsAt).toBeNull();
  });
});

describe("IST date input", () => {
  it("shows the end time in India time", () => expect(isoToIstInput(END)).toBe("2026-12-27T23:59"));
  it("reads India time back", () => expect(istInputToIso("2026-12-27T23:59")).toBe("2026-12-27T18:29:00.000Z"));
  it("empty means no end", () => expect(istInputToIso("")).toBeNull());
});
