import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import small from "@/assets/zk/film-ravenous-phone.mp4";
import smallStill from "@/assets/zk/film-ravenous-phone.webp";
import yard from "@/assets/zk/film-courtyard.mp4";
import yardStill from "@/assets/zk/film-courtyard.webp";
import { ClubCards } from "@/components/zk/ClubCards";
import { SectionHead } from "@/components/zk/SectionHead";
import { T, useContent } from "@/components/zk/content";
import { eventOnNow, readEventFilms } from "@/lib/eventFilms";
import { ALL } from "@/components/zk/item";
import { calm, onPhone } from "@/components/zk/motion";
import { openClub, useMembership } from "@/hooks/useMembership";

/** Silent looping film. It loads when it comes near the screen and plays only while it is on screen. */
function Film({ src, still, phone, label, onShape }: { src: string; still: string; phone?: { src: string; still: string } | undefined; label: string; /** Width divided by height, once the film is known. */ onShape?: (ratio: number) => void }) {
  const ref = useRef<HTMLVideoElement>(null);
  const phoneSrc = phone?.src, phoneStill = phone?.still;
  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    v.muted = true;
    const io = new IntersectionObserver(([e]) => {
      if (!e?.isIntersecting) { v.pause(); return; }
      const small = onPhone();
      v.poster = (small && phoneStill) || still;
      if (calm()) return;
      if (!v.src) v.src = (small && phoneSrc) || src;
      v.play().catch(() => undefined);
    }, { rootMargin: "300px 0px" });
    io.observe(v);
    return () => io.disconnect();
  }, [src, still, phoneSrc, phoneStill]);
  return <video ref={ref} muted loop playsInline preload="none" aria-label={label} onLoadedMetadata={(e) => { const v = e.currentTarget; if (v.videoWidth && v.videoHeight) onShape?.(v.videoWidth / v.videoHeight); }} />;
}

/** The home film: the whole picture, never cropped and never larger than it looks good. An event film takes its place during its dates. */
export function ZankyoFilm() {
  const { text, url } = useContent();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const t = window.setInterval(() => setNow(Date.now()), 60_000); return () => window.clearInterval(t); }, []);
  const event = eventOnNow(readEventFilms(text("film.events")), now);
  const src = event?.video ?? url("film.video"), still = event ? event.poster : url("film.poster");
  const own = !event && text("film.video") === "@film-ravenous";
  const [shape, setShape] = useState<{ src: string; ratio: number } | null>(null);
  const ratio = shape?.src === src ? shape.ratio : 1.483;
  return (
    <section className="s wrap film-z">
      <div className="fr" style={{ "--ar": ratio } as React.CSSProperties} data-edit={event ? "film.events" : "film.video"}>
        <Film key={src} src={src} still={still} phone={own ? { src: small, still: smallStill } : undefined} onShape={(r) => setShape({ src, ratio: r })} label={event ? event.name || "ZANKYO event film" : own ? "Masked models in black streetwear under an open sky, crows around them" : "ZANKYO film"} />
      </div>
      <div>
        <p>{event?.line || <T k="film.line" />}</p>
        {event?.link ? <a className="btn" href={event.link}>{event.btn || <T k="film.btn" />}</a> : <Link className="btn" to="/drops">{event?.btn || <T k="film.btn" />}</Link>}
      </div>
    </section>
  );
}

/** Everyone in the courtyard, the words standing behind them. On phones the picture walks past them as you scroll. */
export function CourtyardFilm() {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let raf = 0;
    const move = () => {
      raf = 0;
      const e = box.current;
      if (!e || calm() || !onPhone()) return;
      const r = e.getBoundingClientRect(), h = window.innerHeight;
      if (r.bottom < 0 || r.top > h) return;
      const k = Math.max(-1, Math.min(1, (r.top + r.height / 2 - h / 2) / h));
      e.style.setProperty("--ox", `${(50 - k * 50).toFixed(1)}%`);
    };
    const on = () => { if (!raf) raf = requestAnimationFrame(move); };
    window.addEventListener("scroll", on, { passive: true });
    return () => { window.removeEventListener("scroll", on); cancelAnimationFrame(raf); };
  }, []);
  return (
    <section className="s wrap film-c">
      <div className="fr" ref={box}><Film src={yard} still={yardStill} label="Five models in a courtyard, with the words Fits found behind them" /></div>
      <div><p><T k="yard.text" /></p><Link className="btn" to="/shop" search={ALL}><T k="yard.btn" /></Link></div>
    </section>
  );
}

/** The passes on the home page. Hidden for members and while passes are not on sale. */
export function HomeClub() {
  const club = useMembership();
  if (!club.live || !club.ready || club.member || !club.tiers.length) return null;
  return (
    <section className="s wrap">
      <SectionHead k="homeclub" />
      <ClubCards tiers={club.tiers} opts={{ freeShipping: club.program?.freeShipping ?? true, earlyAccess: club.program?.earlyAccess ?? true }} onPick={(t) => openClub(t.id)} />
    </section>
  );
}
