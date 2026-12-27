import { supabaseAdmin as db } from "@/integrations/supabase/client.server";

const seen = new Map<string, number[]>();
function here(key: string, max: number, seconds: number) {
  const now = Date.now(), list = (seen.get(key) ?? []).filter((t) => t > now - seconds * 1000);
  if (list.length >= max) return false;
  if (seen.size > 5000) seen.clear();
  seen.set(key, [...list, now]);
  return true;
}

/** True while this person may do this again: at most `max` times in `seconds`. Counted in the database, so it holds on every server. */
export async function takeTurn(what: string, who: string, max: number, seconds: number): Promise<boolean> {
  const key = `${what}:${who}:${seconds}`;
  if (!here(key, max, seconds)) return false;
  const { data, error } = await db.rpc("take_turn" as never, { _key: key, _max: max, _seconds: seconds } as never);
  // Before the database update is run, only this server's own count applies.
  return error ? true : (data as unknown) !== false;
}
