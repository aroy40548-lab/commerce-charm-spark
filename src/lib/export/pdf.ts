/** Puts finished page pictures (JPEG) into one PDF. Pictures keep ₹ and every Indian script exactly as shown. */
export function makePdf(pages: Array<{ jpeg: Uint8Array; w: number; h: number }>, size: [number, number]): Uint8Array {
  const enc = new TextEncoder(), parts: Uint8Array[] = [], at: number[] = [];
  let len = 0;
  const put = (x: string | Uint8Array) => { const b = typeof x === "string" ? enc.encode(x) : x; parts.push(b); len += b.length; };
  const obj = (n: number, body: () => void) => { at[n] = len; put(`${n} 0 obj\n`); body(); put("\nendobj\n"); };
  put("%PDF-1.4\n");
  obj(1, () => put("<</Type/Catalog/Pages 2 0 R>>"));
  obj(2, () => put(`<</Type/Pages/Count ${pages.length}/Kids[${pages.map((_, i) => `${3 + i * 3} 0 R`).join(" ")}]>>`));
  pages.forEach((p, i) => {
    const n = 3 + i * 3, draw = `q ${size[0]} 0 0 ${size[1]} 0 0 cm /I Do Q`;
    obj(n, () => put(`<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${size[0]} ${size[1]}]/Resources<</XObject<</I ${n + 1} 0 R>>>>/Contents ${n + 2} 0 R>>`));
    obj(n + 1, () => { put(`<</Type/XObject/Subtype/Image/Width ${p.w}/Height ${p.h}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${p.jpeg.length}>>\nstream\n`); put(p.jpeg); put("\nendstream"); });
    obj(n + 2, () => put(`<</Length ${draw.length}>>\nstream\n${draw}\nendstream`));
  });
  const start = len, count = 3 + pages.length * 3;
  put(`xref\n0 ${count}\n0000000000 65535 f \n${at.slice(1).map((x) => `${String(x).padStart(10, "0")} 00000 n \n`).join("")}trailer\n<</Size ${count}/Root 1 0 R>>\nstartxref\n${start}\n%%EOF`);
  const out = new Uint8Array(len);
  let i = 0; for (const b of parts) { out.set(b, i); i += b.length; }
  return out;
}

export function save(bytes: Uint8Array, name: string, type: string) {
  const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type })), a = document.createElement("a");
  a.href = url; a.download = name; document.body.append(a); a.click(); a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
}
