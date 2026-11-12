import { useQuery } from "@tanstack/react-query";
import { getAnnouncement } from "@/lib/announcement.functions";
import type { Announcement } from "@/lib/announcement";

/**
 * Top bar + popup settings. The root route passes the server-loaded value as `initial`
 * so the bar never flashes in or out on page load; re-checked every minute and on tab focus.
 */
export function useAnnouncement(initial?: Announcement | null): Announcement | null {
  const q = useQuery({
    queryKey: ["announcement"],
    queryFn: () => getAnnouncement(),
    refetchInterval: 60_000,
    refetchOnWindowFocus: true,
    staleTime: 30_000,
    ...(initial ? { initialData: initial } : {}),
  });
  return q.data ?? initial ?? null;
}
