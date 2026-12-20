import { productAffiliateLink } from "@/lib/reels";
import type { Item } from "@/components/zk/item";
import { zkToast } from "@/components/zk/ui";

export const AFFILIATE_QUERY = { queryKey: ["my-affiliate"], staleTime: 60_000 } as const;

/** Copies the product link. Active partners get their own earning link. */
export async function shareLink(item: Item, code: string | null) {
  const url = code ? productAffiliateLink(window.location.origin, item.id, code) : `${window.location.origin}/product/${item.id}`;
  try { await navigator.clipboard.writeText(url); zkToast("Link copied"); }
  catch { window.prompt("Copy this link", url); }
}
