import type { supabaseAdmin } from "@/integrations/supabase/client.server";
import type { RepostInfo } from "./reposts";
type Db = typeof supabaseAdmin;

const NONE: RepostInfo = { reposts: 0, reposted: false, repostedBy: [] };
const DAYS = 14;

/** Reposts for the items on one page. Empty until the database update has been run. */
export async function repostInfo(sb: Db, kind: "post" | "reel", ids: string[], me: string | null): Promise<(id: string) => RepostInfo> {
  if (!ids.length) return () => NONE;
  const { data } = await sb.from("reposts").select("item_id, user_id, created_at").eq("kind", kind).in("item_id", ids).order("created_at", { ascending: false }).limit(5000);
  const rows = data ?? [];
  if (!rows.length) return () => NONE;
  let friends = new Set<string>();
  if (me) {
    const [{ data: f }, hidden] = await Promise.all([
      sb.from("follows").select("following_id").eq("follower_id", me).in("following_id", [...new Set(rows.map((r) => r.user_id))].slice(0, 500)),
      (await import("./account.server")).hiddenCreators(sb),
    ]);
    friends = new Set((f ?? []).map((x) => x.following_id).filter((id) => !hidden.has(id)));
  }
  const ppl = friends.size ? await (await import("./social.server")).people(sb, [...friends]) : new Map();
  const out = new Map<string, RepostInfo>();
  for (const r of rows) {
    const x = out.get(r.item_id) ?? { reposts: 0, reposted: false, repostedBy: [] };
    x.reposts++;
    if (r.user_id === me) x.reposted = true;
    const p = friends.has(r.user_id) ? ppl.get(r.user_id) : null;
    if (p) x.repostedBy.push({ username: p.username, name: p.name, avatarUrl: p.avatarUrl });
    out.set(r.item_id, x);
  }
  return (id) => out.get(id) ?? NONE;
}

/** What the people you follow reposted in the last two weeks: "post:<id>" or "reel:<id>" -> when. */
export async function friendReposts(sb: Db, followed: Set<string>, hidden: Set<string>): Promise<Map<string, number>> {
  const who = [...followed].filter((id) => !hidden.has(id)).slice(0, 500);
  if (!who.length) return new Map();
  const { data } = await sb.from("reposts").select("kind, item_id, created_at").in("user_id", who).gte("created_at", new Date(Date.now() - DAYS * 864e5).toISOString()).order("created_at", { ascending: false }).limit(300);
  const out = new Map<string, number>();
  for (const r of data ?? []) if (!out.has(`${r.kind}:${r.item_id}`)) out.set(`${r.kind}:${r.item_id}`, Date.parse(r.created_at));
  return out;
}
