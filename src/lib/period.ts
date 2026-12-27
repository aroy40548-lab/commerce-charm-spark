/** Time spans for reports, always in India time. Days are "YYYY-MM-DD"; null means no limit. */
export type Span = { from: string | null; to: string | null };
export const PERIODS = [["today", "Today"], ["yesterday", "Yesterday"], ["7", "Last 7 days"], ["30", "Last 30 days"], ["month", "This month"], ["last-month", "Last month"], ["fy", "This financial year"], ["last-fy", "Last financial year"], ["custom", "Choose dates"], ["all", "Everything"]] as const;
export type Period = (typeof PERIODS)[number][0];

const DAY = 864e5, IST = 330 * 60_000;
const iso = (t: number) => new Date(t).toISOString().slice(0, 10);
const ymd = (y: number, m: number, d: number) => iso(Date.UTC(y, m, d));

export function spanOf(p: Period, custom: Span = { from: null, to: null }, now = Date.now()): Span {
  const t = now + IST, d = new Date(t), y = d.getUTCFullYear(), m = d.getUTCMonth(), today = iso(t);
  const fy = m >= 3 ? y : y - 1;
  switch (p) {
    case "today": return { from: today, to: today };
    case "yesterday": return { from: iso(t - DAY), to: iso(t - DAY) };
    case "7": return { from: iso(t - 6 * DAY), to: today };
    case "30": return { from: iso(t - 29 * DAY), to: today };
    case "month": return { from: ymd(y, m, 1), to: today };
    case "last-month": return { from: ymd(y, m - 1, 1), to: ymd(y, m, 0) };
    case "fy": return { from: `${fy}-04-01`, to: today };
    case "last-fy": return { from: `${fy - 1}-04-01`, to: `${fy}-03-31` };
    case "all": return { from: null, to: null };
    case "custom": return custom.from && custom.to && custom.from > custom.to ? { from: custom.to, to: custom.from } : custom;
  }
}
/** From the first second of the first day to just before the day after the last one. */
export const bounds = (s: Span) => ({ start: s.from ? new Date(`${s.from}T00:00:00+05:30`).toISOString() : null, end: s.to ? new Date(Date.parse(`${s.to}T00:00:00+05:30`) + DAY).toISOString() : null });
const nice = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
export const spanLabel = (s: Span) => (!s.from && !s.to ? "Everything so far" : s.from === s.to && s.from ? nice(s.from) : `${s.from ? nice(s.from) : "Start"} to ${s.to ? nice(s.to) : "today"}`);
