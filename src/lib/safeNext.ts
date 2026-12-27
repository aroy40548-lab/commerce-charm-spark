/** Only allow same-site paths after sign-in ("/\evil.com", "/%5Cevil.com" etc. are rejected). */
export function safeNext(v: unknown): string | undefined {
  if (typeof v !== "string" || !v.startsWith("/") || v.length > 500) return undefined;
  if (/[\\\u0000-\u001f\u007f]/.test(v) || /^\/[/\\]/.test(v) || /%5c|%2f%2f/i.test(v)) return undefined;
  try {
    const base = "https://zankyo.invalid";
    const u = new URL(v, base);
    if (u.origin !== base) return undefined;
    return u.pathname + u.search + u.hash;
  } catch {
    return undefined;
  }
}
