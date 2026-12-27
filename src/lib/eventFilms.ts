/**
 * The film on the home page can change by itself for an event: Diwali, a sale, a drop day.
 * Events are kept as one text value in Edit Store ("film.events"), so they are tested and published like any other edit.
 */
export interface EventFilm {
  id: string;
  name: string;
  /** Uploaded film and its cover photo. */
  video: string; poster: string;
  /** India time, "2027-02-28T20:00". An empty end means until it is removed. */
  from: string; to: string;
  /** Text next to the film. Empty = the normal text. */
  line: string; btn: string;
  /** Where the button goes on the site. Empty = Drops. */
  link: string;
}

export const MAX_EVENT_FILMS = 20;
const OWN = /^\/(?!\/)[\w./?=&%#-]*$/;
const FILM = /^(\/(?!\/)|https:\/\/)/;
const DAY = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;
const cut = (v: unknown, n: number) => (typeof v === "string" ? v.slice(0, n) : "");

export const indiaTime = (v: string) => (DAY.test(v) ? Date.parse(`${v}:00+05:30`) : NaN);

/** Reads the saved text. Anything broken or unsafe is left out instead of breaking the page. */
export function readEventFilms(raw: string): EventFilm[] {
  let list: unknown;
  try { list = JSON.parse(raw || "[]"); } catch { return []; }
  if (!Array.isArray(list)) return [];
  return list.slice(0, MAX_EVENT_FILMS).flatMap((x, i): EventFilm[] => {
    if (!x || typeof x !== "object") return [];
    const e = x as Record<string, unknown>, url = (v: unknown) => (typeof v === "string" && FILM.test(v) ? v.slice(0, 500) : "");
    return [{
      id: cut(e["id"], 40) || `e${i}`, name: cut(e["name"], 60), video: url(e["video"]), poster: url(e["poster"]),
      from: DAY.test(cut(e["from"], 16)) ? cut(e["from"], 16) : "", to: DAY.test(cut(e["to"], 16)) ? cut(e["to"], 16) : "",
      line: cut(e["line"], 160), btn: cut(e["btn"], 40), link: OWN.test(cut(e["link"], 200)) ? cut(e["link"], 200) : "",
    }];
  });
}

export type EventState = "no-film" | "no-start" | "wrong-dates" | "waiting" | "on" | "over";
export function eventState(e: EventFilm, now: number): EventState {
  if (!e.video) return "no-film";
  const from = indiaTime(e.from), to = e.to ? indiaTime(e.to) : Infinity;
  if (!Number.isFinite(from)) return "no-start";
  if (to <= from) return "wrong-dates";
  return now < from ? "waiting" : now < to ? "on" : "over";
}

/** The event that is on right now. When two overlap, the one that started last wins. */
export function eventOnNow(list: EventFilm[], now: number): EventFilm | null {
  return list.filter((e) => eventState(e, now) === "on").sort((a, b) => indiaTime(b.from) - indiaTime(a.from))[0] ?? null;
}
