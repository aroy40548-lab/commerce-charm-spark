import { useQuery } from "@tanstack/react-query";
import { getFeatures } from "@/lib/features.functions";
import { mergeFeatures, type Features } from "@/lib/features";
import { PACE, every } from "@/lib/pace";

const ALL_ON = mergeFeatures({});

/**
 * Live feature switches, re-checked about every 2 minutes and on tab focus. The server checks them again on every action.
 * The root route passes the server-loaded switches as `initial`, so pages never flash before hiding.
 */
export function useFeatures(initial?: Features): Features {
  const q = useQuery({
    queryKey: ["features"],
    queryFn: () => getFeatures(),
    refetchInterval: every(PACE.features),
    refetchOnWindowFocus: true,
    staleTime: 60_000,
    ...(initial ? { initialData: initial } : {}),
  });
  return q.data ?? initial ?? ALL_ON;
}
