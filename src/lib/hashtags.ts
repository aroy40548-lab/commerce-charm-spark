/** Browser-safe hashtag rules. Letters of any language, numbers and _ are allowed. */
const TAG = "[\\p{L}\\p{N}\\p{M}_]";
const RE = new RegExp(`(^|[^\\p{L}\\p{N}\\p{M}_&/])#(${TAG}{2,30})(?!${TAG})`, "gu");
export const MAX_TAGS = 5;

export const cleanTag = (t: string) => t.trim().replace(/^#/, "").toLowerCase().normalize("NFC");
export const tagOk = (t: string) => new RegExp(`^${TAG}{2,30}$`, "u").test(t);

/** Every different hashtag in a caption, in order. */
export function allTags(text: string): string[] {
  return [...new Set([...text.matchAll(RE)].map((m) => cleanTag(m[2]!)))];
}
/** The ones that count: the first five. */
export const tagsIn = (text: string): string[] => allTags(text).slice(0, MAX_TAGS);
/** What to tell someone who wrote too many, or null when it is fine. */
export const tagProblem = (text: string): string | null => (allTags(text).length > MAX_TAGS ? `Use at most ${MAX_TAGS} hashtags` : null);

/** The hashtag being typed at the cursor, or null. "Night #fi|" gives { start: 6, q: "fi" }. */
export function tagAtCursor(text: string, cursor: number): { start: number; q: string } | null {
  const m = new RegExp(`(^|[^\\p{L}\\p{N}\\p{M}_&/])#(${TAG}{0,30})$`, "u").exec(text.slice(0, cursor));
  return m ? { start: cursor - m[2]!.length - 1, q: cleanTag(m[2]!) } : null;
}

/** Puts a chosen hashtag in place of the one being typed, or at the end. */
export function insertTag(text: string, cursor: number, tag: string): { text: string; cursor: number } {
  const at = tagAtCursor(text, cursor);
  const start = at ? at.start : text.length, end = at ? cursor : text.length;
  const before = text.slice(0, start), gap = before && !/\s$/.test(before) ? " " : "";
  const head = `${before}${gap}#${tag} `;
  return { text: head + text.slice(end).replace(/^ /, ""), cursor: head.length };
}

export type Piece = { kind: "text" | "tag" | "user"; text: string; value: string };
/** Splits a caption or comment into plain text, #hashtags and @usernames. */
export function pieces(text: string): Piece[] {
  const re = new RegExp(`#(${TAG}{2,30})(?!${TAG})|@([a-z0-9._]{3,20})`, "giu");
  const out: Piece[] = [];
  let i = 0;
  for (const m of text.matchAll(re)) {
    const at = m.index ?? 0;
    if (at > 0 && /[\p{L}\p{N}\p{M}_&/]/u.test(text[at - 1]!)) continue; // part of a word, link or email
    if (at > i) out.push({ kind: "text", text: text.slice(i, at), value: "" });
    const user = m[2]?.replace(/\.+$/, "");
    const shown = user ? `@${user}` : m[0];
    out.push(user ? { kind: "user", text: shown, value: user.toLowerCase() } : { kind: "tag", text: shown, value: cleanTag(m[1]!) });
    i = at + shown.length;
  }
  if (i < text.length) out.push({ kind: "text", text: text.slice(i), value: "" });
  return out;
}

export const shortCount = (n: number) => (n < 1000 ? String(n) : n < 1e6 ? `${(n / 1000).toFixed(1).replace(/\.0$/, "")}K` : `${(n / 1e6).toFixed(1).replace(/\.0$/, "")}M`);
