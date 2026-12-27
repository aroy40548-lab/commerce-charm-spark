import { describe, expect, it } from "vitest";
import { exactly, looksOfficial } from "@/lib/exact";

describe("exact names", () => {
  it("treats special letters as plain letters", () => {
    expect(exactly("a_b")).toBe("a\\_b");
    expect(exactly("100%")).toBe("100\\%");
    expect(exactly("*")).toBe("");
    expect(exactly("roy.99")).toBe("roy.99");
  });
  it("keeps names that look like the store for the team", () => {
    for (const n of ["zankyo", "zankyo_official", "z4nky0", "z.a.n.k.y.o", "admin", "support", "customer_care"]) expect(looksOfficial(n)).toBe(true);
    for (const n of ["roy", "teamroy", "helpful.guy", "fit_admin1x", "raven"]) expect(looksOfficial(n)).toBe(false);
  });
});
