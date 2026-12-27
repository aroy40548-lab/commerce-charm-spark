import { adminUpload } from "@/lib/admin/products.functions";

const LONG = 2000;
/** Makes a product photo light before it is sent: WebP, at most 2000 px, see-through parts stay. If the browser can't, the original goes. */
export async function preparePhoto(file: File): Promise<File> {
  if (!/^image\/(jpeg|png|webp|avif|heic|heif|bmp)$/.test(file.type)) return file;
  try {
    const img = await createImageBitmap(file, { imageOrientation: "from-image" });
    const k = Math.min(1, LONG / Math.max(img.width, img.height));
    if (k === 1 && file.type === "image/webp" && file.size < 600_000) return file;
    const c = document.createElement("canvas"); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
    c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height); img.close();
    const blob = await new Promise<Blob | null>((r) => c.toBlob(r, "image/webp", 0.9));
    return blob && blob.type === "image/webp" && blob.size < file.size ? new File([blob], `${file.name.replace(/\.[^.]+$/, "")}.webp`, { type: "image/webp" }) : file;
  } catch { return file; }
}

const base64 = (f: File) => new Promise<string>((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(",")[1] ?? ""); r.onerror = () => no(new Error("Couldn't read this photo")); r.readAsDataURL(f); });

/** Uploads several photos, three at a time, and gives their addresses in the same order. A failed one is reported and skipped. */
export async function uploadPhotos(files: File[], o: { onDone?: () => void; onError?: (message: string) => void } = {}): Promise<Array<string | null>> {
  const out: Array<string | null> = files.map(() => null);
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(3, files.length) }, async () => {
    while (next < files.length) {
      const i = next++, file = files[i]!;
      try {
        if (!file.type.startsWith("image/")) throw new Error(`${file.name} isn't a photo`);
        const small = await preparePhoto(file);
        if (small.size > 8 * 1024 * 1024) throw new Error(`${file.name} is over 8 MB`);
        out[i] = (await adminUpload({ data: { folder: "products", file: { type: small.type, base64: await base64(small), name: small.name.slice(-200) } } })).url;
      } catch (e) { o.onError?.(e instanceof Error ? e.message : `${file.name} didn't upload`); }
      o.onDone?.();
    }
  }));
  return out;
}

export const SIZE_SETS = { "S to XL": ["S", "M", "L", "XL"], "XS to XXL": ["XS", "S", "M", "L", "XL", "XXL"], "28 to 36": ["28", "30", "32", "34", "36"], "One size": ["One size"] } as const;
export type SizeSet = keyof typeof SIZE_SETS;

/** "skull-tee-1.jpg", "skull-tee-2.jpg" are one product; camera names like IMG_2041 say nothing, so each is its own. */
export function groupPhotos<T extends { name: string }>(files: T[]) {
  const groups = new Map<string, { title: string; files: T[] }>();
  for (const f of [...files].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }))) {
    const bare = f.name.replace(/\.[^.]+$/, ""), stem = bare.replace(/[\s_-]*\(?\d{1,3}\)?$/, "").trim();
    const camera = !stem || /^(img|dsc|dscn|pxl|photo|image|screenshot|whatsapp|snapchat|\d)/i.test(stem);
    const key = (camera ? bare : stem).toLowerCase();
    const g = groups.get(key) ?? { title: camera ? "" : stem.replace(/[_-]+/g, " ").replace(/\s+/g, " ").replace(/\b[a-z]/g, (c) => c.toUpperCase()), files: [] };
    g.files.push(f); groups.set(key, g);
  }
  return [...groups.values()];
}
