import word from "@/assets/zk/launch-word.png";
import { areaName, banUntil, type Block } from "./blocks";

const safe = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const bars = Array.from({ length: 46 }, (_, i) => `<i style="flex:${1 + ((i * 7919) % 5)} 0 0;margin-right:${1 + ((i * 31) % 4)}px"></i>`).join("");

export const BAN_CSS = `
.zkban{position:fixed;inset:0;z-index:2147483000;overflow:auto;background:#0b0b0c;color:#f3f1ec;font:16px/1.55 Archivo,system-ui,sans-serif;display:grid;place-items:start center;padding:0 20px 40px}
.zkban *{box-sizing:border-box;margin:0;padding:0}
.zkban .hang{position:relative;width:min(430px,100%);padding-top:128px;transform-origin:50% 0;animation:zkban-sw 4.4s cubic-bezier(.3,0,.3,1) both}
@keyframes zkban-sw{0%{transform:rotate(-6deg)}22%{transform:rotate(4deg)}42%{transform:rotate(-2.4deg)}62%{transform:rotate(1.3deg)}80%{transform:rotate(-.6deg)}100%{transform:none}}
.zkban .cord{position:absolute;left:50%;top:-24px;width:3px;height:180px;margin-left:-1.5px;background:#8c8c94}
.zkban .tag{position:relative;background:#d3202c;color:#fff;padding:92px 28px 24px;clip-path:polygon(17% 0,83% 0,100% 74px,100% 100%,0 100%,0 74px)}
.zkban .eye{position:absolute;left:50%;top:18px;width:34px;height:34px;margin-left:-17px;border:6px solid #c9c9cf;border-radius:50%;background:#0b0b0c}
.zkban img{display:block;height:24px;width:auto;filter:invert(1)}
.zkban h1{font:400 clamp(62px,19vw,88px)/.9 Anton,Impact,sans-serif;text-transform:uppercase;margin:20px 0 14px}
.zkban .by{font-weight:700;font-size:18px;line-height:1.4}
.zkban dl{margin-top:20px;border-top:1px solid rgba(255,255,255,.45)}
.zkban dl div{border-bottom:1px solid rgba(255,255,255,.45);padding:11px 0}
.zkban dt{font-size:14px}.zkban dd{font-weight:700;overflow-wrap:anywhere}
.zkban .help{margin-top:18px}.zkban a{color:#fff;font-weight:700;text-underline-offset:4px}
.zkban .bc{position:relative;display:flex;height:46px;margin-top:22px}.zkban .bc i{background:#fff}
.zkban .bc b{position:absolute;left:-4px;right:-4px;top:19px;height:9px;background:#0b0b0c;transform:rotate(-3deg)}
.zkban button{margin-top:18px;width:100%;min-height:50px;border:0;background:#fff;color:#101012;font:700 16px Archivo,system-ui,sans-serif;cursor:pointer}
.zkban.part{position:relative;inset:auto;z-index:1;overflow:clip;min-height:calc(100svh - 130px)}.zkban.part h1{font-size:clamp(44px,13vw,60px)}
@media(prefers-reduced-motion:reduce){.zkban .hang{animation:none}}`;

/** What a banned person sees: instead of the whole website, or instead of one part of it. */
export function banBody(b: Omit<Block, "area"> & { area?: Block["area"] }, button = "") {
  const part = b.area && b.area !== "device" ? areaName(b.area) : null;
  return `<div class="hang"><span class="cord"></span><div class="tag"><span class="eye"></span><img src="${word}" alt="ZANKYO"><h1>You're banned${part ? ` from ${part}` : ""}</h1><p class="by">${part ? "This account was" : "This account and device were"} banned by the ZANKYO system.${part ? " The rest of the website stays open." : ""}</p><dl><div><dt>Reason</dt><dd>${safe(b.reason)}</dd></div><div><dt>Ends</dt><dd>${b.until ? safe(banUntil(b.until)) : "Never. This ban is permanent."}</dd></div></dl><p class="help">Think this is a mistake? Write to <a href="mailto:help@zankyo.in">help@zankyo.in</a></p>${button}<div class="bc" aria-hidden="true">${bars}<b></b></div></div></div>`;
}

/** The whole page, sent by the server itself, so nothing of the store loads. */
export function banPage(b: { reason: string; until: string | null }) {
  const font = (n: string, f: string) => `@font-face{font-family:${n};font-weight:400 800;src:url(/fonts/${f}.woff2) format("woff2")}`;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Banned | ZANKYO</title><style>${font("Anton", "anton")}${font("Archivo", "archivo")}body{margin:0;background:#0b0b0c}${BAN_CSS}</style></head><body><main class="zkban">${banBody(b)}</main></body></html>`;
}
