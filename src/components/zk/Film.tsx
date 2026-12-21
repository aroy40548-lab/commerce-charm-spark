import { useEffect, useRef, useState } from "react";

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
const I = {
  play: <path d="M8 5.2v13.6L19 12z" />,
  pause: <path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" />,
  sound: <path d="M4 9h4l5-4v14l-5-4H4zM16 8.5a5 5 0 010 7M18.5 6a8.5 8.5 0 010 12" />,
  mute: <path d="M4 9h4l5-4v14l-5-4H4zM16 9l5 6M21 9l-5 6" />,
  full: <path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5" />,
};
const Icon = ({ d, fill = false }: { d: keyof typeof I; fill?: boolean }) => <svg viewBox="0 0 24 24" aria-hidden="true" className={fill ? "f" : ""}>{I[d]}</svg>;

/** The unboxing film with ZANKYO's own controls: no browser player bar. */
export function Film({ src, poster, edit }: { src: string; poster: string; edit?: string }) {
  const v = useRef<HTMLVideoElement>(null), box = useRef<HTMLDivElement>(null), quiet = useRef(0);
  const [playing, setPlaying] = useState(false), [started, setStarted] = useState(false), [idle, setIdle] = useState(false);
  const [t, setT] = useState(0), [d, setD] = useState(0), [muted, setMuted] = useState(false);
  useEffect(() => () => window.clearTimeout(quiet.current), []);
  const wake = () => { setIdle(false); window.clearTimeout(quiet.current); quiet.current = window.setTimeout(() => setIdle(true), 2200); };
  const toggle = () => { const x = v.current; if (!x) return; if (x.paused || x.ended) x.play().catch(() => undefined); else x.pause(); wake(); };
  const full = () => {
    const x = v.current as (HTMLVideoElement & { webkitEnterFullscreen?: () => void }) | null;
    if (document.fullscreenElement) void document.exitFullscreen();
    else if (box.current?.requestFullscreen) void box.current.requestFullscreen().catch(() => x?.webkitEnterFullscreen?.());
    else x?.webkitEnterFullscreen?.();
  };
  const p = d ? Math.min(1, t / d) : 0;
  return (
    <div ref={box} className={`ubv${playing ? " pl" : ""}${started ? " on" : ""}${idle && playing ? " idle" : ""}`} onPointerMove={wake}>
      <video ref={v} id="ubvid" playsInline preload="metadata" poster={poster} src={src} data-edit={edit} onClick={toggle}
        onPlay={() => { setPlaying(true); setStarted(true); wake(); }} onPause={() => { setPlaying(false); setIdle(false); }} onEnded={() => setPlaying(false)}
        onTimeUpdate={(e) => setT(e.currentTarget.currentTime)} onLoadedMetadata={(e) => setD(e.currentTarget.duration)} onVolumeChange={(e) => setMuted(e.currentTarget.muted)} />
      <div className="ub-cv" aria-hidden="true"><i /><i /><i /><span className="mono">Archive 001 // the film{d ? ` · ${mmss(d)}` : ""}</span></div>
      <button type="button" className="ubp" onClick={toggle} aria-label={playing ? "Pause film" : "Play film"}><Icon d="play" fill /></button>
      <div className="ub-bar">
        <button type="button" onClick={toggle} aria-label={playing ? "Pause" : "Play"}><Icon d={playing ? "pause" : "play"} fill /></button>
        <span className="ub-tm">{mmss(t)} / {mmss(d)}</span>
        <input type="range" min={0} max={1000} value={Math.round(p * 1000)} aria-label="Film position" style={{ "--v": `${p * 100}%` } as React.CSSProperties}
          onChange={(e) => { const x = v.current; if (x && d) x.currentTime = (Number(e.target.value) / 1000) * d; wake(); }} />
        <button type="button" onClick={() => { const x = v.current; if (x) x.muted = !x.muted; wake(); }} aria-label={muted ? "Sound on" : "Sound off"}><Icon d={muted ? "mute" : "sound"} /></button>
        <button type="button" onClick={full} aria-label="Full screen"><Icon d="full" /></button>
      </div>
    </div>
  );
}
