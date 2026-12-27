/** Reads the first sheet of an Excel file (.xlsx) or a .csv into rows of text. No library needed; nothing is sent anywhere. */
async function unzip(buf: ArrayBuffer): Promise<Map<string, () => Promise<string>>> {
  const v = new DataView(buf), files = new Map<string, () => Promise<string>>(), dec = new TextDecoder();
  let e = buf.byteLength - 22;
  while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw new Error("This isn't an Excel file (.xlsx) or a .csv");
  let at = v.getUint32(e + 16, true);
  for (let i = v.getUint16(e + 10, true); i > 0; i--) {
    if (v.getUint32(at, true) !== 0x02014b50) break;
    const how = v.getUint16(at + 10, true), size = v.getUint32(at + 20, true), big = v.getUint32(at + 24, true), n = v.getUint16(at + 28, true), x = v.getUint16(at + 30, true), c = v.getUint16(at + 32, true), start = v.getUint32(at + 42, true);
    const name = dec.decode(new Uint8Array(buf, at + 46, n));
    files.set(name, async () => {
      if (big > 60_000_000) throw new Error("This file is too big");
      const from = start + 30 + v.getUint16(start + 26, true) + v.getUint16(start + 28, true), raw = new Uint8Array(buf, from, size);
      return how === 0 ? dec.decode(raw) : new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).text();
    });
    at += 46 + n + x + c;
  }
  return files;
}

const plain = (s: string) => s.replace(/&(#x?[0-9a-f]+|amp|lt|gt|quot|apos);/gi, (m, k: string) => (k[0] === "#" ? String.fromCodePoint(/^#x/i.test(k) ? parseInt(k.slice(2), 16) : Number(k.slice(1))) : ({ amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" })[k.toLowerCase()] ?? m));
const texts = (x: string) => [...x.replace(/<rPh[\s\S]*?<\/rPh>/g, "").matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map((m) => plain(m[1]!)).join("");
const column = (ref: string) => [...ref.replace(/\d/g, "")].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1;

export function readCsv(text: string): string[][] {
  const t = text.replace(/^\ufeff/, ""), sep = (t.split("\n")[0] ?? "").split(";").length > (t.split("\n")[0] ?? "").split(",").length ? ";" : ",", rows: string[][] = [[]];
  let cell = "", inside = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i]!;
    if (inside) { if (c === '"' && t[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') inside = false; else cell += c; }
    else if (c === '"') inside = true;
    else if (c === sep) { rows.at(-1)!.push(cell); cell = ""; }
    else if (c === "\n") { rows.at(-1)!.push(cell.replace(/\r$/, "")); cell = ""; rows.push([]); }
    else cell += c;
  }
  if (cell || rows.at(-1)!.length) rows.at(-1)!.push(cell); else rows.pop();
  return rows;
}

export async function readSheet(file: Blob & { name?: string }): Promise<string[][]> {
  if (/\.csv$/i.test(file.name ?? "")) return readCsv(await file.text());
  const zip = await unzip(await file.arrayBuffer()), shared = [...((await zip.get("xl/sharedStrings.xml")?.()) ?? "").matchAll(/<si>([\s\S]*?)<\/si>|<si\/>/g)].map((m) => texts(m[1] ?? ""));
  const first = [...zip.keys()].filter((k) => /^xl\/worksheets\/sheet\d+\.xml$/.test(k)).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))[0];
  if (!first) throw new Error("There is no sheet in this file");
  const rows: string[][] = [];
  for (const r of (await zip.get(first)!()).matchAll(/<row\b[^>]*?(?:\/>|>([\s\S]*?)<\/row>)/g)) {
    const row: string[] = [];
    for (const c of (r[1] ?? "").matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const a = c[1]!, body = c[2] ?? "", ref = /\br="([A-Z]+\d+)"/.exec(a)?.[1], type = /\bt="(\w+)"/.exec(a)?.[1], v = /<v[^>]*>([\s\S]*?)<\/v>/.exec(body)?.[1] ?? "";
      row[ref ? column(ref) : row.length] = type === "s" ? shared[Number(v)] ?? "" : type === "inlineStr" ? texts(body) : plain(v);
    }
    rows.push(Array.from(row, (x) => x ?? ""));
  }
  return rows;
}
