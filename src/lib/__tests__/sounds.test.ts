import { describe, expect, it } from "vitest";
import { audioPathOf, rankSounds, soundMatches } from "@/lib/reels";
import { videoTarget } from "@/lib/videoCompress";

describe("sounds", () => {
  it("keeps the sound file next to its video", () => {
    expect(audioPathOf("me/abc.mov")).toBe("me/abc.sound.mp4");
    expect(audioPathOf("me/abc.mp4")).toBe("me/abc.sound.mp4");
  });
  it("puts the most used sound first and counts it once", () => {
    const row = (id: string, sound: string | null, views: number, day: number) => ({ id, sound_reel_id: sound, views, created_at: `2026-12-0${day}T00:00:00Z` });
    expect(rankSounds([row("a", null, 900, 1), row("b", null, 5, 2), row("c", "b", 1, 3), row("d", null, 5, 4)])).toEqual(["b", "a", "d"]);
  });
  it("finds a sound by maker or caption", () => {
    const s = { by: "kaito", caption: "Night ride" };
    expect(soundMatches(s, "@kaito")).toBe(true);
    expect(soundMatches(s, "ride night")).toBe(true);
    expect(soundMatches(s, "mira")).toBe(false);
  });
});

describe("video size", () => {
  it("brings a 4K phone video down to 1080 by 1920", () => {
    expect(videoTarget(2160, 3840)).toMatchObject({ width: 1080, height: 1920, scaled: true });
  });
  it("never makes a small video bigger and keeps sides even", () => {
    const t = videoTarget(541, 961);
    expect(t.scaled).toBe(false);
    expect(t.width % 2 + t.height % 2).toBe(0);
    expect(t.width).toBeLessThanOrEqual(542);
  });
  it("keeps a full 59 second reel well under the 50 MB limit", () => {
    expect((videoTarget(2160, 3840).bitrate * 59) / 8 / 1024 / 1024).toBeLessThan(30);
  });
});
