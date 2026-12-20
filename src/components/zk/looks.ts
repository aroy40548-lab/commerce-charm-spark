import type { Item } from "@/components/zk/item";

export const LOOK_COUNT = 5;
export interface Look { name: string; img: string; total: number; pieces: Array<{ item: Item; x: number; y: number }> }

/**
 * Shop the look, from Admin → Edit Store. Pieces are lines like "storm-wash-jacket 63 57":
 * product, then where its dot sits on the photo. Looks without a piece in the store are skipped.
 */
export function looksFrom(items: Item[], text: (k: string) => string, url: (k: string) => string): Look[] {
  return Array.from({ length: LOOK_COUNT }, (_, n) => {
    const pieces = text(`look.pieces${n + 1}`).split("\n").flatMap((line) => {
      const [id, x, y] = line.trim().split(/\s+/);
      const item = items.find((i) => i.id === id);
      return item ? [{ item, x: Number(x) || 50, y: Number(y) || 50 }] : [];
    });
    return { name: text(`look.name${n + 1}`), img: url(`look.img${n + 1}`), pieces, total: pieces.reduce((t, p) => t + p.item.price, 0) };
  }).filter((l) => l.pieces.length > 0);
}
