import mark from "@/assets/zk/launch-mark.png";
import word from "@/assets/zk/launch-word.png";
import { inr, type CardFace } from "./GiftCard";

const W = 1200, H = 760;
const LOOK = {
  steel: { bg: ["#1c1c20", "#0b0b0d", "#2b2b31"], ink: "#f1eee6", mark: ["#ff3a42", "#8f0a11"] },
  bone: { bg: ["#ece8dd", "#dcd7c9", "#faf7ef"], ink: "#131315", mark: ["#df1c26", "#8f0a11"] },
  red: { bg: ["#b3121a", "#8d0b12", "#d8242e"], ink: "#fff6f0", mark: ["#140606", "#140606"] },
} as const;

async function tinted(src: string, w: number, h: number, colors: readonly string[]) {
  const i = new Image(); i.src = src; await i.decode();
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  const x = c.getContext("2d")!, k = Math.min(w / i.naturalWidth, h / i.naturalHeight);
  x.drawImage(i, 0, 0, i.naturalWidth * k, i.naturalHeight * k);
  const g = x.createLinearGradient(w * 0.6, 0, w * 0.3, h); colors.forEach((v, n) => g.addColorStop(n / Math.max(1, colors.length - 1), v));
  x.globalCompositeOperation = "source-in"; x.fillStyle = g; x.fillRect(0, 0, w, h);
  return c;
}

/** The card as a photo. The code stands on it too, because some apps drop the text that comes with a photo. */
export async function cardPhoto(face: CardFace, code: string): Promise<File> {
  await Promise.all(["400 100px Anton", "700 30px Archivo", "700 30px 'JetBrains Mono'"].map((f) => document.fonts.load(f))).catch(() => {});
  const L = LOOK[face.finish], c = document.createElement("canvas"); c.width = W; c.height = H;
  const x = c.getContext("2d")!, bg = x.createLinearGradient(0, 0, W, H * 0.75);
  [L.bg[0], L.bg[1], L.bg[2], L.bg[0]].forEach((v, i) => bg.addColorStop([0, 0.46, 0.54, 1][i]!, v));
  x.fillStyle = bg; x.fillRect(0, 0, W, H);
  x.fillStyle = L.ink; x.globalAlpha = 0.03; for (let i = 0; i < W; i += 4) x.fillRect(i, 0, 1, H); x.globalAlpha = 1;
  x.drawImage(await tinted(mark, 400, 442, L.mark), W - 470, 60);
  x.drawImage(await tinted(word, 350, 44, [L.ink]), 70, 74);
  x.fillStyle = L.ink; x.textBaseline = "alphabetic";
  const sum = inr(face.amount); let size = 290;
  const wide = () => { x.font = `800 ${size * 0.52}px Archivo, sans-serif`; const r = x.measureText("₹").width; x.font = `400 ${size}px Anton, Impact, sans-serif`; return [r, x.measureText(sum).width] as const; };
  // Beside the mark when it fits, never smaller than the text around it.
  while (size > 120 && wide()[0] + wide()[1] > 620) size -= 10;
  const [r] = wide(); x.fillText(sum, 70 + r + 18, 530); x.font = `800 ${size * 0.52}px Archivo, sans-serif`; x.fillText("₹", 70, 530);
  x.font = "700 36px Archivo, sans-serif"; x.fillText(face.to ? `For ${face.to}` : "Gift card", 70, 612);
  if (face.from) { x.textAlign = "right"; x.fillText(`From ${face.from}`, W - 70, 612); x.textAlign = "left"; }
  x.fillStyle = "#f2efe6"; x.fillRect(0, 660, W, 100); x.fillStyle = "#131315";
  x.font = "700 32px 'JetBrains Mono', monospace"; x.fillText(code, 70, 722);
  x.font = "700 32px Archivo, sans-serif"; x.textAlign = "right"; x.fillText("zankyo.in", W - 70, 721);
  const blob = await new Promise<Blob | null>((ok) => c.toBlob(ok, "image/png"));
  if (!blob) throw new Error("no photo");
  return new File([blob], "ZANKYO-gift-card.png", { type: "image/png" });
}

export const sendText = (f: CardFace, link: string) => `${f.from ? `${f.from} sent you` : "Here is"} a ZANKYO gift card of ₹${inr(f.amount)}.${f.message ? `\n"${f.message}"` : ""}\nOpen it here: ${link}`;

/** Opens the phone's own share menu with the photo, the words and the link. Where that doesn't exist, WhatsApp opens with the words and the link. */
export async function sendCard(face: CardFace, code: string, link: string, ready?: File | null) {
  const text = sendText(face, link);
  try {
    if (navigator.share) {
      const photo = ready ?? await cardPhoto(face, code).catch(() => null), files = photo ? [photo] : [];
      if (files.length && navigator.canShare?.({ files, text })) await navigator.share({ files, text }); else await navigator.share({ text });
      return;
    }
  } catch (e) { if (e instanceof Error && e.name === "AbortError") return; }
  window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank", "noopener");
}
