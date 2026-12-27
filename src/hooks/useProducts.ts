import { useQuery } from "@tanstack/react-query";
import { fetchCategories, fetchProductByHandle, fetchProducts } from "@/lib/catalog";
import { PACE, every } from "@/lib/pace";

export function useProducts() {
  return useQuery({
    queryKey: ["products"],
    queryFn: fetchProducts,
    staleTime: 30_000,
    refetchOnWindowFocus: true,
  });
}

// Live stock: refetch about every minute and when the tab regains focus. Checkout always checks stock again.
export function useProduct(handle: string) {
  return useQuery({
    queryKey: ["product", handle],
    queryFn: () => fetchProductByHandle(handle),
    staleTime: 10_000,
    refetchInterval: every(PACE.product),
    refetchOnWindowFocus: true,
  });
}

export function useCategories() {
  return useQuery({ queryKey: ["categories"], queryFn: fetchCategories, staleTime: 60_000 });
}
