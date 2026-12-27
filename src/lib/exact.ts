/**
 * For .ilike() when exactly this text is meant, only without caring about capitals.
 * In a pattern "_" means any letter and "%" or "*" any text, so "a_b" would also find "axb".
 */
export const exactly = (v: string) => v.replace(/\*/g, "").replace(/[\\%_]/g, "\\$&");

const OURS = /zankyo|^(admin|administrator|support|help|staff|moderator|official|owner|team|security|billing|payments?|refunds?|customer_?care)$/;
/** Names that look like the store itself. Letters written as digits count too (z4nky0). */
export function looksOfficial(username: string) {
  const u = username.toLowerCase();
  const plain = u.replace(/[._]/g, "").replace(/0/g, "o").replace(/4/g, "a").replace(/1/g, "i");
  return OURS.test(u) || OURS.test(plain);
}
