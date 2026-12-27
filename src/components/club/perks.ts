import { formatMoney } from "@/lib/catalog";
import { earlyLabel, type PublicTier } from "@/lib/membership";

export const piecesLabel = (t: PublicTier) => (t.monthlyPieces === null ? "every piece" : `${t.monthlyPieces} pieces a month`);

/** What a tier gets, in plain words (respects the admin perk switches). */
export function tierPerks(t: PublicTier, opts: { freeShipping: boolean; earlyAccess: boolean }) {
  const perks: string[] = [];
  if (t.discountPerItem > 0) perks.push(`${formatMoney(t.discountPerItem)} off ${piecesLabel(t)}`);
  if (t.freeShipping && opts.freeShipping) perks.push("Free standard shipping");
  if (t.earlyDropHours > 0 && opts.earlyAccess) perks.push(`${earlyLabel(t.earlyDropHours)} early access to drops`);
  if (t.vaultAccess) perks.push("Vault: VIP-only pieces & colourways");
  if (t.affiliateRate != null) perks.push(`${t.affiliateRate}% partner commission store-wide`);
  if (t.feedBoost > 1) perks.push(`${t.feedBoost}× priority for your reels & posts`);
  perks.push(t.badge === "obsidian" ? "Obsidian crown on your profile" : t.badge === "gold" ? "Glowing gold star on your profile" : "Silver star on your profile");
  return perks;
}
