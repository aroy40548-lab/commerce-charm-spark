import type { MemberBadge as Badge } from "@/lib/membership";

const LABEL: Record<Badge, string> = { silver: "ZANKYO Club Silver member", gold: "ZANKYO Club Gold member", obsidian: "ZANKYO Club Obsidian VIP" };

/** Silver star / glowing gold star / obsidian crown shown beside @username (distinct from the red verified tick). */
export function MemberBadge({ badge, className = "h-4 w-4" }: { badge: Badge | null | undefined; className?: string }) {
  if (!badge) return null;
  if (badge === "obsidian") {
    return (
      <svg viewBox="0 0 24 24" role="img" aria-label={LABEL.obsidian} className={`zk-obsidian-crown inline-block shrink-0 ${className}`}>
        <title>{LABEL.obsidian}</title>
        <path fill="#14110A" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" d="M3 8l4.5 4L12 4.5 16.5 12 21 8l-2 11H5z" />
        <circle cx="12" cy="14.5" r="1.6" fill="currentColor" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" role="img" aria-label={LABEL[badge]} className={`${badge === "gold" ? "zk-gold-star" : "zk-silver-star"} inline-block shrink-0 ${className}`}>
      <title>{LABEL[badge]}</title>
      <path fill="currentColor" d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6-4.9-4.6 6.6-.8z" />
    </svg>
  );
}
