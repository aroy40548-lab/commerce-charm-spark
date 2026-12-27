const KEY = "zankyo-coupon";
/** Code typed in the bag; checkout picks it up and the server checks it there. */
export function readCoupon() { try { return sessionStorage.getItem(KEY) ?? ""; } catch { return ""; } }
const GIFT = "zankyo-gift";
/** A gift card that was just opened waits here until checkout. */
export function readGift() { try { return sessionStorage.getItem(GIFT) ?? ""; } catch { return ""; } }
export function saveGift(code: string) { try { if (code) sessionStorage.setItem(GIFT, code); else sessionStorage.removeItem(GIFT); } catch { /* private mode */ } }
export function saveCoupon(code: string) { try { if (code) sessionStorage.setItem(KEY, code); else sessionStorage.removeItem(KEY); } catch { /* private mode */ } }
