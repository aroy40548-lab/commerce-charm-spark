import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { fetchCategories, fetchProductByHandle, fetchProducts } from "@/lib/catalog";
import { listEarlyProducts } from "@/lib/catalog.functions";
import { PACE, every } from "@/lib/pace";

/** Pieces of a coming drop that this member may already see. Empty for everybody else. */
function useEarly() {
  const { user } = useAuth();
  return useQuery({ queryKey: ["early-products", user?.id], enabled: !!user, queryFn: () => listEarlyProducts(), staleTime: 60_000, refetchOnWindowFocus: true });
}

export function useProducts() {
  const q = useQuery({
    queryKey: ["products"],
    queryFn: fetchProducts,
    staleTime: 30_000,
    refetchOnWindowFocus: true,
  });
  const early = useEarly().data;
  const data = useMemo(() => (q.data && early?.length ? [...early.filter((e) => !q.data.some((p) => p.node.id === e.node.id)), ...q.data] : q.data), [q.data, early]);
  return { ...q, data };
}

// Live stock: refetch about every minute and when the tab regains focus. Checkout always checks stock again.
export function useProduct(handle: string) {
  const q = useQuery({
    queryKey: ["product", handle],
    queryFn: () => fetchProductByHandle(handle),
    staleTime: 10_000,
    refetchInterval: every(PACE.product),
    refetchOnWindowFocus: true,
  });
  const early = useEarly(), mine = q.data === null ? early.data?.find((p) => p.node.handle === handle) : undefined;
  return { ...q, data: mine ?? q.data, isLoading: q.isLoading || (q.data === null && early.isLoading) };
}

export function useCategories() {
  return useQuery({ queryKey: ["categories"], queryFn: fetchCategories, staleTime: 60_000 });
}
