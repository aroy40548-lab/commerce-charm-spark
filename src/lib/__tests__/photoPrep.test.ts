import { describe, expect, it, vi } from "vitest";
vi.mock("@/lib/admin/products.functions", () => ({ adminUpload: vi.fn() }));
import { groupPhotos } from "@/lib/photoPrep";

const g = (...n: string[]) => groupPhotos(n.map((name) => ({ name }))).map((x) => [x.title, x.files.length]);
describe("many photos at once", () => {
  it("photos with the same name and a number are one product", () => expect(g("skull-tee-2.jpg", "skull-tee-1.jpg", "acid wash (1).png", "acid wash (2).png")).toEqual([["Acid Wash", 2], ["Skull Tee", 2]]));
  it("camera names stay apart and ask for a title", () => expect(g("IMG_2041.jpg", "IMG_2042.jpg", "WhatsApp Image 2026-12-27.jpeg")).toEqual([["", 1], ["", 1], ["", 1]]));
});
