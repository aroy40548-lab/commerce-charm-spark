import { createHmac, timingSafeEqual } from "crypto";

/** The pass that lets a browser of the team into the closed store: an end date with the server's own signature. Nobody can write one by hand. */
export const PASS_DAYS = 30;
const sign = (until: string, secret: string) => createHmac("sha256", secret).update(`zk-main|${until}`).digest("hex");
export function makePass(secret: string, now = Date.now()): string {
  const until = String(now + PASS_DAYS * 86_400_000);
  return `${until}.${sign(until, secret)}`;
}
export function validPass(cookie: string, secret: string | undefined, now = Date.now()): boolean {
  const m = /(?:^|;\s*)zk_main=(\d{13})\.([0-9a-f]{64})(?:;|$)/.exec(cookie);
  if (!m?.[1] || !m[2] || !secret || Number(m[1]) < now) return false;
  return timingSafeEqual(Buffer.from(m[2], "hex"), Buffer.from(sign(m[1], secret), "hex"));
}
