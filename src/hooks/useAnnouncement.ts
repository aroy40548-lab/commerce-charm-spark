import { useQuery } from "@tanstack/react-query";
import { getAnnouncement } from "@/lib/announcement.functions";
import type { Announcement } from "@/lib/announcement";
import { PACE, every } from "@/lib/pace";

/**
 * Top bar + popup settings. The root route passes the server-loaded value as `initial`
 * so the bar never flashes in or out on page load; re-checked about every 3 minutes and on tab focus.
 */
export function useAnnouncement(initial?: Announcement | null): Announcement | null {
  const q = useQuery({
    queryKey: ["announcement"],
    queryFn: () => getAnnouncement(),
    refetchInterval: every(PACE.announcement),
    refetchOnWindowFocus: true,
    staleTime: 60_000,
    ...(initial ? { initialData: initial } : {}),
  });
  return q.data ?? initial ?? null;
}
