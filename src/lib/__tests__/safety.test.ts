import { createHmac } from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";
import { creatorWeight, drawPage, engagementBoost, rhythmBoost } from "../feedMix";
import { insertTag, pieces, tagAtCursor, tagProblem, tagsIn } from "../hashtags";
import { repostBoost } from "../feedMix";

describe("reposts", () => {
  it("lift a post for followers and fade over two weeks", () => {
    const now = Date.now();
    expect(repostBoost(undefined, now)).toBe(1);
    expect(repostBoost(now, now)).toBe(3);
    expect(repostBoost(now - 7 * 864e5, now)).toBeCloseTo(2);
    expect(repostBoost(now - 30 * 864e5, now)).toBe(1);
  });
});
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: {} }));

describe("hashtags", () => {
  it("finds each tag once, in any language, and ignores links and words", () => {
    expect(tagsIn("Night #Fit #fit #baggy_denim, #जैकेट! a#no &#39; site.com/#top #x")).toEqual(["fit", "baggy_denim", "जैकेट"]);
    expect(tagsIn(Array.from({ length: 14 }, (_, i) => `#tag${i}`).join(" "))).toHaveLength(5);
    expect(tagProblem("#aa #bb #cc #dd #ee #aa")).toBeNull();
    expect(tagProblem("#aa #bb #cc #dd #ee #ff")).toContain("at most 5");
  });
  it("knows what is being typed and puts the choice in its place", () => {
    expect(tagAtCursor("Night #fi", 9)).toEqual({ start: 6, q: "fi" }); expect(tagAtCursor("Night #", 7)).toEqual({ start: 6, q: "" }); expect(tagAtCursor("Night fi", 8)).toBeNull();
    expect(insertTag("Night #fi walk", 9, "fit")).toEqual({ text: "Night #fit walk", cursor: 11 }); expect(insertTag("Night", 5, "fit").text).toBe("Night #fit ");
  });
  it("turns tags and people into links, not emails", () => {
    expect(pieces("Hi @kaito. #Fit me@mail.com").map((p) => [p.kind, p.text])).toEqual([["text", "Hi "], ["user", "@kaito"], ["text", ". "], ["tag", "#Fit"], ["text", " me@mail.com"]]);
  });
});

describe("fair feed", () => {
  const day = (n: number) => new Date(Date.UTC(2026, 11, 20) - n * 864e5).toISOString(), now = Date.UTC(2026, 11, 20, 12);
  const daily = rhythmBoost(Array.from({ length: 14 }, (_, i) => day(i)), now);
  const loved = engagementBoost({ views: 1000, likes: 150, comments: 20, saves: 25 }), ignored = engagementBoost({ views: 1000, likes: 4, comments: 0, saves: 0 });
  it("counts days, not uploads", () => { expect(daily).toBe(3.25); expect(rhythmBoost(Array.from({ length: 30 }, () => day(0)), now)).toBe(1); expect(rhythmBoost([day(40)], now)).toBe(1); });
  it("regulars get more only when people react; newcomers sit in between", () => {
    const regular = creatorWeight(daily, loved), spam = creatorWeight(daily, ignored), fresh = creatorWeight(1, engagementBoost({ views: 0, likes: 0, comments: 0, saves: 0 }));
    expect(fresh).toBe(1); expect(regular).toBeGreaterThan(fresh * 3); expect(spam).toBeLessThan(fresh);
    expect(creatorWeight(1, loved)).toBeGreaterThan(spam);
  });
  it("newcomers are really shown, but less, and nobody fills a page alone", () => {
    const rows = [...Array.from({ length: 30 }, (_, i) => ({ id: `r${i}`, userId: `reg${i % 6}`, w: creatorWeight(daily, loved) })), ...Array.from({ length: 10 }, (_, i) => ({ id: `n${i}`, userId: `new${i}`, w: 1 }))];
    let s = 7; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    let reg = 0, fresh = 0;
    for (let i = 0; i < 3000; i++) { const page = drawPage(rows, 8, rnd); expect(page).toHaveLength(8); for (const u of new Set(page.map((p) => p.userId))) expect(page.filter((p) => p.userId === u).length).toBeLessThanOrEqual(2); for (const p of page) if (p.id[0] === "n") fresh++; else reg++; }
    expect(fresh).toBeGreaterThan(0); expect(reg / 30).toBeGreaterThan((fresh / 10) * 1.5);
  });
  it("still fills the page when there is only one creator", () => expect(drawPage(Array.from({ length: 9 }, () => ({ userId: "a", w: 1 })), 8)).toHaveLength(8));
});

describe("payments", () => {
  afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });
  const setup = async (payment: unknown, ok = true) => {
    vi.stubEnv("RAZORPAY_KEY_ID", "id"); vi.stubEnv("RAZORPAY_KEY_SECRET", "secret");
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify(payment), { status: ok ? 200 : 500 })));
    return import("../store.server");
  };
  const good = { id: "pay_1", order_id: "order_1", amount: 179900, currency: "INR", status: "captured" };
  it("accepts only the exact amount, for that order, really paid", async () => {
    const { checkPayment } = await setup(good);
    await expect(checkPayment("pay_1", "order_1", 1799)).resolves.toBe("ok");
    for (const bad of [{ amount: 100 }, { currency: "USD" }, { order_id: "order_2" }, { status: "failed" }, { status: "created" }]) { await setup({ ...good, ...bad }); await expect(checkPayment("pay_1", "order_1", 1799)).rejects.toThrow("could not be verified"); }
    await expect(checkPayment("../orders/x", "order_1", 1799)).rejects.toThrow("could not be verified");
  });
  it("says so when Razorpay can't be reached, instead of guessing", async () => { const { checkPayment } = await setup({}, false); await expect(checkPayment("pay_1", "order_1", 1799)).resolves.toBe("unreachable"); });
  it("a made-up signature never passes", async () => {
    const { verifyPaymentSignature } = await setup(good);
    expect(verifyPaymentSignature("order_1", "pay_1", createHmac("sha256", "secret").update("order_1|pay_1").digest("hex"))).toBe(true);
    for (const s of ["", "0".repeat(64), createHmac("sha256", "guess").update("order_1|pay_1").digest("hex"), createHmac("sha256", "secret").update("order_2|pay_1").digest("hex")]) expect(verifyPaymentSignature("order_1", "pay_1", s)).toBe(false);
  });
  it("the same piece twice in the bag is counted together", async () => {
    const { mergeLines } = await setup(good);
    expect(mergeLines([{ variantId: "a", quantity: 2 }, { variantId: "b", quantity: 1 }, { variantId: "a", quantity: 3 }])).toEqual([{ variantId: "a", quantity: 5 }, { variantId: "b", quantity: 1 }]);
  });
});
