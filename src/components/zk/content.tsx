import { createElement, Fragment, useCallback } from "react";
import { useQuery } from "@tanstack/react-query";
import { create } from "zustand";
import wordDark from "@/assets/zk/word-dark.png";
import wordLight from "@/assets/zk/word-light.png";
import look1 from "@/assets/zk/look-01.webp";
import look2 from "@/assets/zk/look-02.webp";
import look3 from "@/assets/zk/look-03.webp";
import look4 from "@/assets/zk/look-04.webp";
import look5 from "@/assets/zk/look-05.webp";
import store1 from "@/assets/zk/store-1.webp";
import store2 from "@/assets/zk/store-2.webp";
import ubBox from "@/assets/zk/unboxing-box.webp";
import ubPouch from "@/assets/zk/unboxing-pouch.webp";
import ubDocument from "@/assets/zk/unboxing-document.webp";
import ubKeychain from "@/assets/zk/unboxing-keychain.webp";
import ubPoster from "@/assets/zk/unboxing-poster.webp";
import ubSequence from "@/assets/zk/unboxing-sequence.webp";
import ubFilm from "@/assets/zk/unboxing-film.mp4";
import homeFilm from "@/assets/zk/film-ravenous-wide.mp4";
import homeFilmCover from "@/assets/zk/film-ravenous-wide.webp";
import { getStoreContent } from "@/lib/storeContent.functions";
import { valueOf, type StoreContent } from "@/lib/storeContent";
import { PACE, every, nearLaunch } from "@/lib/pace";

const PHOTOS: Record<string, string> = {
  "@word-dark": wordDark, "@word-light": wordLight, "@look-01": look1, "@look-02": look2, "@look-03": look3, "@look-04": look4, "@look-05": look5,
  "@store-1": store1, "@store-2": store2, "@unboxing-box": ubBox, "@unboxing-pouch": ubPouch, "@unboxing-document": ubDocument, "@unboxing-keychain": ubKeychain,
  "@unboxing-poster": ubPoster, "@unboxing-sequence": ubSequence, "@unboxing-film": ubFilm,
  "@film-ravenous": homeFilm, "@film-ravenous-cover": homeFilmCover,
};
export const photoUrl = (v: string) => PHOTOS[v] ?? v;

export type Loaded = { version: "live" | "test"; pass?: boolean; data: StoreContent };
/** Set only inside the Edit Store preview: the edits being typed right now. */
export const useEditing = create<{ data: StoreContent | null; picking: boolean }>()(() => ({ data: null, picking: false }));

/** Edited texts and photos. Open pages pick up a new publish by themselves within about 2 minutes, the launch page near its date within 20 seconds. */
export function useLoadedContent(initial?: Loaded | null): Loaded {
  const q = useQuery({
    queryKey: ["store-content"], queryFn: () => getStoreContent(), staleTime: 30_000, refetchOnWindowFocus: true,
    refetchInterval: (q) => { const d = q.state.data?.data ?? {}; return every(valueOf(d, "launch.on") === "1" && nearLaunch(valueOf(d, "launch.date"), Date.now()) ? PACE.launch : PACE.content); },
    ...(initial ? { initialData: initial } : {}),
  });
  return q.data ?? initial ?? { version: "live", data: {} };
}

export function useContent() {
  const saved = useLoadedContent().data;
  const editing = useEditing((s) => s.data);
  const c = editing ?? saved;
  const text = useCallback((k: string) => valueOf(c, k), [c]);
  return {
    data: c,
    text,
    on: (k: string) => valueOf(c, k) !== "0",
    /** Spread on <img>: the photo plus the mark that makes it clickable in Edit Store. */
    photo: (k: string) => ({ src: photoUrl(valueOf(c, k)), "data-edit": k }),
    url: (k: string) => photoUrl(valueOf(c, k)),
    list: (k: string) => valueOf(c, k).split(",").map((x) => x.trim()).filter(Boolean),
  };
}

/** True while visitors may not see the store (launch page on, and this browser has no team pass). */
export function useStoreClosed(): boolean {
  const loaded = useLoadedContent(), { on } = useContent();
  return on("launch.on") && !loaded.pass;
}

const lines = (v: string) => v.split("\n").map((l, i) => <Fragment key={i}>{i > 0 && <br />}{l}</Fragment>);
/** One editable text. Outside Edit Store it adds nothing to the page. */
export function T({ k, vars }: { k: string; vars?: Record<string, string | number> }) {
  const { text } = useContent();
  const editing = useEditing((s) => !!s.data);
  let v = text(k);
  for (const [name, x] of Object.entries(vars ?? {})) v = v.replaceAll(`{${name}}`, String(x));
  return editing ? createElement("zk-t", { "data-edit": k }, lines(v)) : <>{lines(v)}</>;
}

const MAIL = /([\w.+-]+@[\w-]+\.[\w.]+\w)/;
const withMail = (s: string) => s.split(MAIL).map((x, i) => (i % 2 ? <a key={i} href={`mailto:${x}`}><b>{x}</b></a> : x));
/** Longer text: blank line = new paragraph, "- " = bullet, "1. " = step. */
export function Prose({ text, edit }: { text: string; edit?: string }) {
  const editing = useEditing((s) => !!s.data);
  const mark = editing && edit ? { "data-edit": edit } : {};
  return (
    <>
      {text.trim().split(/\n{2,}/).map((block, i) => {
        const rows = block.split("\n");
        if (rows.every((r) => /^- /.test(r))) return <ul key={i} {...mark}>{rows.map((r, n) => <li key={n}>{withMail(r.slice(2))}</li>)}</ul>;
        if (rows.every((r) => /^\d+\. /.test(r))) return <ol key={i} {...mark}>{rows.map((r, n) => <li key={n}>{withMail(r.replace(/^\d+\. /, ""))}</li>)}</ol>;
        return <p key={i} {...mark}>{rows.map((r, n) => <Fragment key={n}>{n > 0 && <br />}{withMail(r)}</Fragment>)}</p>;
      })}
    </>
  );
}
