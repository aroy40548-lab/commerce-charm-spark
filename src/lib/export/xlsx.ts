/** A small writer for real Excel files (.xlsx): several sheets, dates, rupees, a frozen bold header and filters. No library needed. */
export type Cell = string | number | Date | null;
export type Sheet = { name: string; widths: number[]; head: string[]; rows: Cell[][]; /** Columns with rupees. */ money?: number[]; /** Rows (from 0) to print bold. */ bold?: number[] };

const TABLE = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
function crc(b: Uint8Array) { let c = 0xffffffff; for (const x of b) c = TABLE[(c ^ x) & 255]! ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }

function zip(files: Array<[string, string]>) {
  const enc = new TextEncoder(), parts: Uint8Array[] = [], dir: Uint8Array[] = [];
  let at = 0;
  for (const [name, text] of files) {
    const n = enc.encode(name), d = enc.encode(text), h = new DataView(new ArrayBuffer(30)), sum = crc(d);
    h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(12, 33, true);
    h.setUint32(14, sum, true); h.setUint32(18, d.length, true); h.setUint32(22, d.length, true); h.setUint16(26, n.length, true);
    const e = new DataView(new ArrayBuffer(46));
    e.setUint32(0, 0x02014b50, true); e.setUint16(4, 20, true); e.setUint16(6, 20, true); e.setUint16(8, 0x0800, true); e.setUint16(14, 33, true);
    e.setUint32(16, sum, true); e.setUint32(20, d.length, true); e.setUint32(24, d.length, true); e.setUint16(28, n.length, true); e.setUint32(42, at, true);
    parts.push(new Uint8Array(h.buffer), n, d); dir.push(new Uint8Array(e.buffer), n);
    at += 30 + n.length + d.length;
  }
  const size = dir.reduce((s, x) => s + x.length, 0), end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true); end.setUint32(12, size, true); end.setUint32(16, at, true);
  const all = [...parts, ...dir, new Uint8Array(end.buffer)], out = new Uint8Array(all.reduce((s, x) => s + x.length, 0));
  let i = 0; for (const x of all) { out.set(x, i); i += x.length; }
  return out;
}

const xml = (s: string) => s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
const col = (n: number): string => (n < 26 ? "" : col(Math.floor(n / 26) - 1)) + String.fromCharCode(65 + (n % 26));
/** Excel counts days since 1900; shown in India time. */
const serial = (d: Date) => (d.getTime() + 330 * 60_000) / 864e5 + 25569;

export function makeXlsx(sheets: Sheet[]): Uint8Array {
  const X = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n', M = "http://schemas.openxmlformats.org/spreadsheetml/2006/main", O = "http://schemas.openxmlformats.org/officeDocument/2006/relationships", P = "http://schemas.openxmlformats.org/package/2006";
  // Styles: 0 plain, 1 header, 2 date, 3 rupees, 4 bold, 5 bold rupees.
  const cell = (v: Cell, c: number, r: number, money: boolean, bold: boolean) => {
    const ref = `${col(c)}${r}`;
    if (v == null || v === "" || (v instanceof Date && Number.isNaN(v.getTime()))) return "";
    if (v instanceof Date) return `<c r="${ref}" s="2"><v>${serial(v)}</v></c>`;
    if (typeof v === "number") return `<c r="${ref}" s="${money ? (bold ? 5 : 3) : bold ? 4 : 0}"><v>${v}</v></c>`;
    // Always text, so a name that starts with "=" can never run as a formula.
    return `<c r="${ref}" t="inlineStr" s="${bold ? 4 : 0}"><is><t xml:space="preserve">${xml(v)}</t></is></c>`;
  };
  const files: Array<[string, string]> = [
    ["[Content_Types].xml", `${X}<Types xmlns="${P}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join("")}</Types>`],
    ["_rels/.rels", `${X}<Relationships xmlns="${P}/relationships"><Relationship Id="r1" Type="${O}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ["xl/workbook.xml", `${X}<workbook xmlns="${M}" xmlns:r="${O}"><sheets>${sheets.map((s, i) => `<sheet name="${xml(s.name.slice(0, 31))}" sheetId="${i + 1}" r:id="s${i + 1}"/>`).join("")}</sheets></workbook>`],
    ["xl/_rels/workbook.xml.rels", `${X}<Relationships xmlns="${P}/relationships">${sheets.map((_, i) => `<Relationship Id="s${i + 1}" Type="${O}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join("")}<Relationship Id="st" Type="${O}/styles" Target="styles.xml"/></Relationships>`],
    ["xl/styles.xml", `${X}<styleSheet xmlns="${M}"><numFmts count="2"><numFmt numFmtId="164" formatCode="dd\\-mmm\\-yyyy\\ hh:mm"/><numFmt numFmtId="165" formatCode="&quot;₹&quot;#,##0.00;[Red]\\-&quot;₹&quot;#,##0.00"/></numFmts><fonts count="3"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF101012"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="6"><xf xfId="0"/><xf xfId="0" fontId="1" fillId="2" applyFont="1" applyFill="1"/><xf xfId="0" numFmtId="164" applyNumberFormat="1"/><xf xfId="0" numFmtId="165" applyNumberFormat="1"/><xf xfId="0" fontId="2" applyFont="1"/><xf xfId="0" numFmtId="165" fontId="2" applyFont="1" applyNumberFormat="1"/></cellXfs></styleSheet>`],
  ];
  sheets.forEach((s, i) => {
    const head = `<row r="1">${s.head.map((h, c) => `<c r="${col(c)}1" t="inlineStr" s="1"><is><t>${xml(h)}</t></is></c>`).join("")}</row>`;
    const body = s.rows.map((r, k) => `<row r="${k + 2}">${r.map((v, c) => cell(v, c, k + 2, !!s.money?.includes(c), !!s.bold?.includes(k))).join("")}</row>`).join("");
    const area = `A1:${col(s.head.length - 1)}${s.rows.length + 1}`;
    files.push([`xl/worksheets/sheet${i + 1}.xml`, `${X}<worksheet xmlns="${M}"><sheetViews><sheetView workbookViewId="0"${i === 0 ? ' tabSelected="1"' : ""}><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${s.widths.map((w, c) => `<col min="${c + 1}" max="${c + 1}" width="${w}" customWidth="1"/>`).join("")}</cols><sheetData>${head}${body}</sheetData>${s.rows.length > 1 && !s.bold ? `<autoFilter ref="${area}"/>` : ""}</worksheet>`]);
  });
  return zip(files);
}
