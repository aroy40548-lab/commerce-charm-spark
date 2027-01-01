import { expect, it } from "vitest";
import { PASS_DAYS, makePass, validPass } from "../mainPass";

it("the pass opens the store only when the server signed it and it is not over", () => {
  const now = Date.now(), p = makePass("key", now);
  expect(validPass(`a=1; zk_main=${p}; b=2`, "key", now)).toBe(true);
  expect(validPass(`zk_main=${p}`, "other", now)).toBe(false);
  expect(validPass(`zk_main=${p}`, undefined, now)).toBe(false);
  expect(validPass(`zk_main=${p}`, "key", now + (PASS_DAYS + 1) * 86_400_000)).toBe(false);
  expect(validPass(`zk_main=${Number(p.slice(0, 13)) + 5}${p.slice(13)}`, "key", now)).toBe(false);
  for (const c of ["", "zk_main=1", "zk_preview=test", `xzk_main=${p}`]) expect(validPass(c, "key", now)).toBe(false);
});
