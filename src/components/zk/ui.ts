import { create } from "zustand";
import { useCartStore } from "@/stores/cartStore";
import type { Variant } from "@/lib/catalog";
import type { Item } from "@/components/zk/item";
import { flyToBag } from "@/components/zk/motion";

export type Panel =
  | { kind: "product"; id: string }
  | { kind: "look"; index: number }
  | { kind: "club"; tierId: string | null }
  | { kind: "search" | "bag" | "wish" | "menu" };

interface Ui {
  panel: Panel | null;
  open: (p: Panel) => void;
  close: () => void;
  message: string;
  toast: (m: string) => void;
}

let timer = 0;
/** Which popup is open, and the small message at the bottom. */
export const useUi = create<Ui>()((set) => ({
  panel: null,
  open: (panel) => set({ panel }),
  close: () => set({ panel: null }),
  message: "",
  toast: (message) => {
    set({ message });
    window.clearTimeout(timer);
    timer = window.setTimeout(() => set({ message: "" }), 2200);
  },
}));
export const openPanel = (p: Panel) => useUi.getState().open(p);
export const closePanel = () => useUi.getState().close();
export const zkToast = (m: string) => useUi.getState().toast(m);

/** Adds one piece to the real bag. Returns false (and says why) when that size can't be added. */
export async function addToBag(item: Item, v: Variant, photo?: HTMLImageElement | null) {
  try {
    await useCartStore.getState().addItem({
      product: item.product, variantId: v.id, variantTitle: v.title, price: v.price, quantity: 1, selectedOptions: v.selectedOptions || [],
    });
  } catch (e) {
    zkToast(e instanceof Error ? e.message : "Couldn't add to bag");
    return false;
  }
  if (photo) flyToBag(photo);
  return true;
}
