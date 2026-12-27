import { beforeEach, describe, expect, it } from "vitest";
import { forget, remember } from "@/lib/remember.server";
import { nearLaunch } from "@/lib/pace";

describe("short memory on the server", () => {
  let t = 1_000_000, reads = 0;
  const now = () => t;
  const read = async () => ++reads;
  beforeEach(() => { forget(""); t = 1_000_000; reads = 0; });

  it("asks the database once for many visitors", async () => {
    for (let i = 0; i < 500; i++) await remember("a", 15_000, read, now);
    expect(reads).toBe(1);
  });
  it("asks again when the time is up", async () => {
    await remember("a", 15_000, read, now);
    t += 15_001;
    expect(await remember("a", 15_000, read, now)).toBe(2);
  });
  it("lets one visitor refresh while the others get the last answer", async () => {
    await remember("a", 15_000, read, now);
    t += 15_001;
    let done: (n: number) => void = () => {};
    const first = remember("a", 15_000, () => new Promise<number>((r) => { done = r; }), now);
    expect(await remember("a", 15_000, read, now)).toBe(1);
    done(9);
    expect(await first).toBe(9);
    expect(reads).toBe(1);
  });
  it("keeps the last good answer when the database fails, but not for ever", async () => {
    await remember("a", 15_000, read, now);
    const broken = async () => { throw new Error("down"); };
    t += 60_000;
    expect(await remember("a", 15_000, broken, now)).toBe(1);
    t += 5 * 60_000;
    await expect(remember("a", 15_000, broken, now)).rejects.toThrow("down");
    await expect(remember("b", 15_000, broken, now)).rejects.toThrow("down");
  });
  it("forgets at once after an admin saves", async () => {
    await remember("settings:x", 15_000, read, now);
    await remember("content:x", 15_000, read, now);
    forget("settings:");
    expect(await remember("settings:x", 15_000, read, now)).toBe(3);
    expect(await remember("content:x", 15_000, read, now)).toBe(2);
  });
});

describe("launch time", () => {
  it("looks often only around the launch", () => {
    const at = (v: string) => Date.parse(`${v}:00+05:30`);
    expect(nearLaunch("2027-02-28T20:00", at("2027-02-28T19:49"))).toBe(false);
    expect(nearLaunch("2027-02-28T20:00", at("2027-02-28T19:55"))).toBe(true);
    expect(nearLaunch("2027-02-28T20:00", at("2027-02-28T20:30"))).toBe(true);
    expect(nearLaunch("2027-02-28T20:00", at("2027-02-28T21:01"))).toBe(false);
    expect(nearLaunch("", at("2027-02-28T20:00"))).toBe(false);
  });
});
