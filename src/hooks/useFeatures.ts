import { useQuery } from "@tanstack/react-query";
import { getFeatures } from "@/lib/features.functions";
import { mergeFeatures, type Features } from "@/lib/features";

const ALL_ON = mergeFeatures({});

/**
 * Live feature switches — re-checked every 10 seconds and on tab focus.
 * The root route passes the server-loaded switches as `initial`, so pages never flash before hiding.
 */
export function useFeatures(initial?: Features): Features {
  const q = useQuery({
    queryKey: ["features"],
    queryFn: () => getFeatures(),
    refetchInterval: 10_000,
    refetchOnWindowFocus: true,
    staleTime: 5_000,
    ...(initial ? { initialData: initial } : {}),
  });
  return q.data ?? initial ?? ALL_ON;
}
