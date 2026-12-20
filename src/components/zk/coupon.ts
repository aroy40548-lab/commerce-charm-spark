const KEY = "zankyo-coupon";
/** Code typed in the bag; checkout picks it up and the server checks it there. */
export function readCoupon() { try { return sessionStorage.getItem(KEY) ?? ""; } catch { return ""; } }
export function saveCoupon(code: string) { try { if (code) sessionStorage.setItem(KEY, code); else sessionStorage.removeItem(KEY); } catch { /* private mode */ } }
