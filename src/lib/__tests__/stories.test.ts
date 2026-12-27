import { describe, expect, it } from "vitest";
import { firstUnseen, orderStories, type StoryGroup } from "@/lib/stories";

const item = (id: string, seen: boolean, createdAt = "2026-12-20T10:00:00Z") => ({ id, kind: "photo" as const, url: "", caption: "", duration: 6, createdAt, seen, liked: false, views: null, likes: null, products: [], sound: null });
const group = (username: string, p: Partial<StoryGroup> = {}): StoryGroup => ({ userId: username, username, avatarUrl: null, verified: false, member: null, code: null, mine: false, following: false, seen: false, items: [item("a", false)], ...p });

describe("stories", () => {
  it("shows yours first, then new ones from people you follow, then watched ones", () => {
    const order = orderStories([group("watched", { seen: true, following: true }), group("new"), group("friend", { following: true }), group("me", { mine: true, seen: true })]);
    expect(order.map((g) => g.username)).toEqual(["me", "friend", "new", "watched"]);
  });
  it("newest first inside the same rank", () => {
    const order = orderStories([group("old", { items: [item("a", false, "2026-12-20T08:00:00Z")] }), group("fresh", { items: [item("b", false, "2026-12-20T09:00:00Z")] })]);
    expect(order[0]?.username).toBe("fresh");
  });
  it("opens on the first story not watched yet", () => {
    expect(firstUnseen(group("x", { items: [item("a", true), item("b", false)] }))).toBe(1);
    expect(firstUnseen(group("x", { items: [item("a", true), item("b", true)] }))).toBe(0);
  });
});
