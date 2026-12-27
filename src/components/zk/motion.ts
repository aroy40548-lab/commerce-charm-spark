/** Display-only motion helpers. They never touch the bag, prices or saved data. */
export const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
export const onPhone = () => window.matchMedia("(max-width: 900px)").matches;
export const clamp = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);

/** The piece flies from its photo into the bag button. */
export function flyToBag(img: HTMLImageElement) {
  if (calm()) return;
  const r = img.getBoundingClientRect();
  const bag = document.querySelector<HTMLElement>("[data-bag]");
  const b = bag?.getBoundingClientRect();
  const host = document.querySelector(".zk");
  if (!bag || !b || !host || !r.width) return;
  const w = Math.min(r.width, 180), h = w * 1.25;
  const f = document.createElement("img");
  f.className = "zm-fly"; f.alt = ""; f.src = img.currentSrc || img.src;
  f.style.cssText = `left:0;top:0;width:${w}px;height:${h}px`;
  host.appendChild(f);
  const x = r.left + r.width / 2 - w / 2, y = r.top + r.height / 2 - h / 2, X = b.left + b.width / 2 - w / 2, Y = b.top + b.height / 2 - h / 2;
  f.animate([
    { transform: `translate(${x}px,${y}px) scale(1)`, opacity: 1 },
    { transform: `translate(${x + (X - x) * 0.35}px,${y - 50}px) scale(.8) rotate(-7deg)`, opacity: 1, offset: 0.4 },
    { transform: `translate(${X}px,${Y}px) scale(.12) rotate(14deg)`, opacity: 0.5 },
  ], { duration: 620, easing: "cubic-bezier(.5,0,.2,1)" }).onfinish = () => {
    f.remove();
    bag.classList.remove("zm-bump"); void bag.offsetWidth; bag.classList.add("zm-bump");
    window.setTimeout(() => bag.classList.remove("zm-bump"), 450);
  };
}

/** Full-screen welcome after a Club pass is paid for. Tap to close. */
export function joined(name: string) {
  const host = document.querySelector(".zk");
  if (calm() || !host) return;
  const d = document.createElement("div"), h = document.createElement("h2"), p = document.createElement("p");
  d.className = `cp-in${/obsidian|vip/i.test(name) ? " vip" : ""}`;
  d.setAttribute("aria-hidden", "true");
  h.textContent = "You're in"; p.textContent = `${name} is on. Thank you for your purchase and your trust.`;
  d.append(h, p); host.appendChild(d);
  const bye = () => { window.clearTimeout(t); d.classList.add("bye"); window.setTimeout(() => d.remove(), 680); };
  const t = window.setTimeout(bye, 3200);
  d.onclick = bye;
}
