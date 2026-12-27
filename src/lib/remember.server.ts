/**
 * A short memory for public data that is the same for every shopper (products, texts, switches).
 * With many people on the site the database is asked once every few seconds instead of once per page.
 *
 * Never use it for anything personal, for stock and prices at checkout, or for permission checks.
 * Only finished answers are kept, never a running request: on Cloudflare one visitor may not wait for another visitor's request.
 */
type Kept = { value: unknown; at: number; busyUntil: number };
const kept = new Map<string, Kept>();
const MOST = 1500;
/** If the database fails, the last good answer may be used this long. */
const RESCUE = 5 * 60_000;

export async function remember<T>(key: string, ttl: number, load: () => Promise<T>, now: () => number = Date.now): Promise<T> {
  const old = kept.get(key);
  if (old) {
    const age = now() - old.at;
    if (age < ttl) return old.value as T;
    // One visitor fetches the new answer; the others get the old one for that moment.
    if (old.busyUntil > now() && age < ttl * 2 + 5_000) return old.value as T;
    old.busyUntil = now() + 4_000;
  }
  try {
    const value = await load();
    if (!old && kept.size >= MOST) kept.delete(kept.keys().next().value!);
    kept.set(key, { value, at: now(), busyUntil: 0 });
    return value;
  } catch (e) {
    if (old && now() - old.at < RESCUE) return old.value as T;
    throw e;
  }
}

/** After an admin saves something, this server forgets it at once. Other servers follow when the time is up. */
export function forget(...starts: string[]) {
  for (const k of [...kept.keys()]) if (starts.some((s) => k.startsWith(s))) kept.delete(k);
}
