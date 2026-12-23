import { useEffect, useRef } from "react";
import { Link } from "@tanstack/react-router";
import wide from "@/assets/zk/film-zankyo-wide.mp4";
import wideStill from "@/assets/zk/film-zankyo-wide.webp";
import tall from "@/assets/zk/film-zankyo-phone.mp4";
import tallStill from "@/assets/zk/film-zankyo-phone.webp";
import yard from "@/assets/zk/film-courtyard.mp4";
import yardStill from "@/assets/zk/film-courtyard.webp";
import { ClubCards } from "@/components/zk/ClubCards";
import { SectionHead } from "@/components/zk/SectionHead";
import { T } from "@/components/zk/content";
import { ALL } from "@/components/zk/item";
import { calm, onPhone } from "@/components/zk/motion";
import { openClub, useMembership } from "@/hooks/useMembership";

/** Silent looping film. It loads when it comes near the screen and plays only while it is on screen. */
function Film({ src, still, phone, label }: { src: string; still: string; phone?: { src: string; still: string }; label: string }) {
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
  return <video ref={ref} muted loop playsInline preload="none" aria-label={label} />;
}

/** ZANKYO comes up from behind the two of them. */
export function ZankyoFilm() {
  return (
    <section className="film-z">
      <Film src={wide} still={wideStill} phone={{ src: tall, still: tallStill }} label="ZANKYO rises behind two masked models in front of a red robot" />
      <div className="wrap in"><p><T k="film.line" /></p><Link className="btn" to="/drops"><T k="film.btn" /></Link></div>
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
