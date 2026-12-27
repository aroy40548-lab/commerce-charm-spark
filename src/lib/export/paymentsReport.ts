import word from "@/assets/zk/launch-word.png";
import { stageName, totals, type Txn } from "@/lib/payments";
import { makePdf, save } from "./pdf";
import { makeXlsx } from "./xlsx";

const inr = (n: number) => `${n < 0 ? "-" : ""}₹${Math.abs(n).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
const when = (s: string) => new Date(s).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", day: "2-digit", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" });
const date = (s: string | null) => (s ? new Date(s) : null);
const short = (s: string | null) => (s ? new Date(s).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", year: "2-digit", hour: "numeric", minute: "2-digit" }) : "");
const file = (label: string) => `ZANKYO payments ${label.replace(/[^\w ]+/g, "")}`;

export function paymentsExcel(rows: Txn[], label: string) {
  const t = totals(rows);
  save(makeXlsx([
    {
      name: "Transactions", head: ["Date", "Type", "Amount", "Order", "Order status", "Customer", "Phone", "Email", "Address", "Bought", "Pieces", "Ordered on", "Paid on", "Shipped on", "Delivered on", "Cancelled or refunded on", "Reason", "Method", "Payment or refund ID", "Courier", "Tracking no.", "Price of pieces", "Discount", "Shipping", "COD fee", "Club pass", "Gift card", "Meal for someone"],
      widths: [19, 12, 15, 12, 20, 24, 16, 30, 44, 50, 8, 19, 19, 19, 19, 24, 28, 20, 26, 16, 20, 15, 13, 13, 12, 12, 12, 18], money: [2, 21, 22, 23, 24, 25, 26, 27],
      rows: rows.map((r) => [new Date(r.at), r.type, r.amount, r.what, stageName(r.status), r.customer, r.phone, r.email, r.address, r.items, r.pieces, new Date(r.orderedAt), date(r.paidAt), date(r.shippedAt), date(r.deliveredAt), date(r.stoppedAt), r.reason, r.method, r.ref, r.courier, r.tracking, r.goods, -r.discount || 0, r.shipping, r.codFee, r.club, -r.giftCard || 0, (r.type === "Refund" ? -1 : 1) * (r.meal ?? 0) || 0]),
    },
    {
      name: "Summary", head: ["ZANKYO payments", label], widths: [34, 26], money: [1], bold: [2],
      rows: [["Received", t.received], ["Refunded", -t.refunded || 0], ["Net", t.net], ["Cash still to collect", t.collect], ["Meals (₹10 each, part of Received)", t.meals], ["Number of lines", String(t.count)], ...t.methods.map(([m, v]) => [`Received: ${m}`, v] as [string, number])],
    },
  ]), `${file(label)}.xlsx`, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
}

const W = 1684, H = 1190, L = 70, ROW = 88, TOP = 190;
const COLS: Array<[string, number, (r: Txn) => string, boolean?]> = [
  ["Date", 235, (r) => when(r.at)], ["Type", 120, (r) => r.type], ["Order", 115, (r) => r.what], ["Customer", 270, (r) => r.customer || r.email], ["Phone", 185, (r) => r.phone],
  ["Status", 205, (r) => stageName(r.status)], ["Method", 264, (r) => r.method], ["Amount", 150, (r) => inr(r.amount), true],
];

export async function paymentsPdf(rows: Txn[], label: string) {
  await Promise.all([document.fonts.load("700 20px Archivo"), document.fonts.load("400 40px Anton")]).catch(() => {});
  const logo = new Image(); logo.src = word; await logo.decode().catch(() => {});
  const t = totals(rows), first = 7, per = 10, count = 1 + Math.max(0, Math.ceil((rows.length - first) / per)), made = when(new Date().toISOString());
  const pages = [];
  for (let p = 0; p < count; p++) {
    const c = document.createElement("canvas"); c.width = W; c.height = H;
    const x = c.getContext("2d")!;
    const text = (s: string, px: number, py: number, font: string, color = "#101012", max = 9999, right = false) => {
      x.font = font; x.fillStyle = color; x.textAlign = right ? "right" : "left";
      let v = s; if (x.measureText(v).width > max) { while (v && x.measureText(`${v}…`).width > max) v = v.slice(0, -1); v += "…"; }
      x.fillText(v, px, py);
    };
    x.fillStyle = "#fff"; x.fillRect(0, 0, W, H);
    if (logo.naturalWidth) x.drawImage(logo, L, 58, 40 * (logo.naturalWidth / logo.naturalHeight), 40); else text("ZANKYO", L, 98, "400 44px Anton");
    text("Payments", W - L, 92, "400 44px Anton, Impact, sans-serif", "#101012", 600, true);
    text(label, W - L, 126, "500 21px Archivo, sans-serif", "#55555c", 700, true);
    let y = TOP;
    if (p === 0) {
      const boxes: Array<[string, string]> = [["Received", inr(t.received)], ["Refunded", inr(t.refunded)], ["Net", inr(t.net)], ["Cash still to collect", inr(t.collect)]], bw = (W - 2 * L) / 4;
      boxes.forEach(([k, v], i) => { x.fillStyle = i === 2 ? "#d3202c" : "#f3f1ec"; x.fillRect(L + i * bw, y - 30, bw - 14, 118); text(k, L + i * bw + 20, y + 6, "500 20px Archivo, sans-serif", i === 2 ? "#fff" : "#55555c"); text(v, L + i * bw + 20, y + 62, "400 42px Anton, Impact, sans-serif", i === 2 ? "#fff" : "#101012", bw - 50); });
      text(t.methods.map(([m, v]) => `${m}: ${inr(v)}`).join("     "), L, y + 130, "500 19px Archivo, sans-serif", "#55555c", W - 2 * L);
      y += 180;
    }
    x.fillStyle = "#101012"; x.fillRect(L, y, W - 2 * L, 42);
    let cx = L + 12;
    for (const [h, w, , right] of COLS) { text(h, right ? cx + w - 24 : cx, y + 28, "700 19px Archivo, sans-serif", "#fff", w - 14, right); cx += w; }
    y += 42;
    const from = p === 0 ? 0 : first + (p - 1) * per;
    rows.slice(from, from + (p === 0 ? first : per)).forEach((r, i) => {
      if (i % 2) { x.fillStyle = "#f7f6f2"; x.fillRect(L, y, W - 2 * L, ROW); }
      let cc = L + 12;
      for (const [, w, get, right] of COLS) { text(get(r), right ? cc + w - 24 : cc, y + 24, `${right ? 700 : 500} 18px Archivo, sans-serif`, r.type === "Refund" || r.type === "Cancelled" ? "#b3121d" : r.type === "To collect" ? "#8a5a00" : "#101012", w - 14, right); cc += w; }
      // Under each line: where it goes, what was bought, and every date.
      text([r.email, r.address].filter(Boolean).join("  |  "), L + 12, y + 48, "500 15px Archivo, sans-serif", "#55555c", W - 2 * L - 24);
      text(`${r.pieces} pc: ${r.items}`, L + 12, y + 66, "500 15px Archivo, sans-serif", "#55555c", 500);
      const steps = [["Ordered", r.orderedAt], ["Paid", r.paidAt], ["Shipped", r.shippedAt], ["Delivered", r.deliveredAt], [r.status === "refunded" ? "Refunded" : "Cancelled", r.stoppedAt]] as Array<[string, string | null]>;
      text(steps.filter(([, d]) => d).map(([k, d]) => `${k} ${short(d)}`).join("  >  ") + (r.reason ? `  (${r.reason})` : ""), W - L - 24, y + 66, "500 15px Archivo, sans-serif", "#55555c", 1000, true);
      x.fillStyle = "#dcdad3"; x.fillRect(L, y + ROW - 1, W - 2 * L, 1);
      y += ROW;
    });
    if (!rows.length) text("No payments in this time.", L, y + 50, "500 22px Archivo, sans-serif", "#55555c");
    text(`Made on ${made}. Times are India time.`, L, H - 40, "500 17px Archivo, sans-serif", "#55555c");
    text(`Page ${p + 1} of ${count}`, W - L, H - 40, "500 17px Archivo, sans-serif", "#55555c", 300, true);
    const blob = await new Promise<Blob | null>((r) => c.toBlob(r, "image/jpeg", 0.92));
    if (!blob) throw new Error("Couldn't make the PDF in this browser");
    pages.push({ jpeg: new Uint8Array(await blob.arrayBuffer()), w: W, h: H });
  }
  save(makePdf(pages, [842, 595]), `${file(label)}.pdf`, "application/pdf");
}
