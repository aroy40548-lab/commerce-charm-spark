import { useRef, useState } from "react";

/** Product photos: swipe on a phone, arrows, keys and thumbnails on a laptop, click to look closer. */
export function Gallery({ photos, name }: { photos: string[]; name: string }) {
  const [at, setAt] = useState(0);
  const [zoom, setZoom] = useState(false);
  const strip = useRef<HTMLDivElement>(null);
  const many = photos.length > 1;
  const go = (i: number) => {
    const n = (i + photos.length) % photos.length;
    setZoom(false); setAt(n);
    strip.current?.scrollTo({ left: n * strip.current.clientWidth, behavior: "smooth" });
  };
  const aim = (e: React.PointerEvent<HTMLElement>) => {
    if (!zoom) return;
    const r = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty("--zx", `${((e.clientX - r.left) / r.width) * 100}%`);
    e.currentTarget.style.setProperty("--zy", `${((e.clientY - r.top) / r.height) * 100}%`);
  };
  return (
    <div className={`gal ${many ? "many" : ""}`} role="group" aria-label={`${name} photos`} onKeyDown={(e) => { if (!many) return; if (e.key === "ArrowRight") { e.preventDefault(); go(at + 1); } if (e.key === "ArrowLeft") { e.preventDefault(); go(at - 1); } }}>
      <div className={`mw ${zoom ? "zoom" : ""}`} onPointerMove={aim} onPointerLeave={() => setZoom(false)}>
        <div className="gs" ref={strip} onScroll={(e) => { const n = Math.round(e.currentTarget.scrollLeft / Math.max(1, e.currentTarget.clientWidth)); if (n !== at && n < photos.length) setAt(n); }}>
          {(photos.length ? photos : [""]).map((src, i) => (
            <button key={src + i} type="button" className="gi" tabIndex={i === at ? 0 : -1} aria-label={zoom ? "Back to the full photo" : `Look closer at photo ${i + 1}`} onClick={(e) => { if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return; const r = e.currentTarget.parentElement!.parentElement!, b = r.getBoundingClientRect(); r.style.setProperty("--zx", `${((e.clientX - b.left) / b.width) * 100}%`); r.style.setProperty("--zy", `${((e.clientY - b.top) / b.height) * 100}%`); setZoom(!zoom); }}>
              {src && <img className={`ph ${i === at ? "main" : ""}`} src={src} alt={i ? `${name}, photo ${i + 1}` : name} loading={i > 1 ? "lazy" : "eager"} decoding="async" fetchPriority={i ? "low" : "high"} draggable={false} />}
            </button>
          ))}
        </div>
        {many && <>
          <button type="button" className="ga l" onClick={() => go(at - 1)} aria-label="Previous photo"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg></button>
          <button type="button" className="ga r" onClick={() => go(at + 1)} aria-label="Next photo"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7" /></svg></button>
          <span className="gc mono" aria-hidden="true">{at + 1} / {photos.length}</span>
          <span className="gd" aria-hidden="true">{photos.map((p, i) => <i key={p + i} data-on={i === at || undefined} />)}</span>
        </>}
      </div>
      {many && <div className="th">{photos.map((v, i) => <button type="button" key={v + i} onClick={() => go(i)} aria-pressed={i === at} aria-label={`Photo ${i + 1} of ${photos.length}`}><img src={v} alt="" loading="lazy" /></button>)}</div>}
    </div>
  );
}
