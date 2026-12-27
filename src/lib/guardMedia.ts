/** Photos and films cannot be dragged out, saved with a long press or opened with a right click. Text can still be copied. */
const MEDIA = "img, picture, video, canvas, svg image";

function onMedia(e: MouseEvent) {
  const t = e.target instanceof Element ? e.target : null;
  if (t?.closest(MEDIA)) return true;
  if (document.elementsFromPoint(e.clientX, e.clientY).some((x) => x.matches(MEDIA))) return true;
  // The home film lets clicks through, so it is not in that list: compare its place on the page.
  return [...document.querySelectorAll("video")].some((v) => { const r = v.getBoundingClientRect(); return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom; });
}

export function guardMedia() {
  const menu = (e: MouseEvent) => { if (onMedia(e)) e.preventDefault(); };
  const drag = (e: DragEvent) => { if (e.target instanceof Element && (e.target.matches(MEDIA) || e.target.querySelector(MEDIA))) e.preventDefault(); };
  document.addEventListener("contextmenu", menu);
  document.addEventListener("dragstart", drag);
  return () => { document.removeEventListener("contextmenu", menu); document.removeEventListener("dragstart", drag); };
}
