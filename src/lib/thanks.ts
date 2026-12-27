const KEY = "zankyo-thanks";
export type Thanks = { name: string; meal: boolean };
/** What the thank-you page needs from checkout. It stays in this tab only. */
export function saveThanks(t: Thanks) { try { sessionStorage.setItem(KEY, JSON.stringify(t)); } catch { /* private mode */ } }
export function readThanks(): Thanks {
  try { const t = JSON.parse(sessionStorage.getItem(KEY) ?? "{}") as Partial<Thanks>; return { name: String(t.name ?? "").slice(0, 24), meal: t.meal === true }; }
  catch { return { name: "", meal: false }; }
}
export const firstName = (full: string) => full.trim().split(/\s+/)[0] ?? "";
