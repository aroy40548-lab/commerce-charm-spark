import type { supabaseAdmin } from "@/integrations/supabase/client.server";
import { getCookie, setCookie } from "@tanstack/react-start/server";
import { AREAS, blockText, isActive, type Area, type Block } from "./blocks";
type Db = typeof supabaseAdmin;

const COOKIE = "zk_dev";
/** A random number this browser got from us. It says nothing about the person or the phone. */
export function deviceId() {
  const v = getCookie(COOKIE);
  return v && /^[0-9a-f-]{36}$/.test(v) ? v : null;
}

/** Remembers which browsers an account is used on, so a serious case can be stopped on that device too. */
export async function noteDevice(sb: Db, userId: string, label: string) {
  let id = deviceId();
  if (!id) {
    id = crypto.randomUUID();
    setCookie(COOKIE, id, { httpOnly: true, secure: process.env["NODE_ENV"] === "production", sameSite: "lax", path: "/", maxAge: 400 * 86_400 });
  }
  await sb.from("user_devices").upsert({ user_id: userId, device_id: id, label, seen_at: new Date().toISOString() });
}

/** The ban on this browser, whoever uses it. Kept for a few seconds, because every page and call asks. */
export async function deviceBan(cookies: string | null): Promise<{ reason: string; until: string | null } | null> {
  const id = /(?:^|;\s*)zk_dev=([0-9a-f-]{36})(?:;|$)/.exec(cookies ?? "")?.[1];
  if (!id) return null;
  const { remember } = await import("./remember.server");
  const b = await remember(`device:${id}`, 15_000, async () => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    return (await supabaseAdmin.from("device_blocks").select("reason, until").eq("device_id", id).maybeSingle()).data;
  });
  return isActive(b) ? b : null;
}

/** Everything that is stopped for this person right now. */
export async function blocksOf(sb: Db, userId: string): Promise<Block[]> {
  const [{ data: rows }, { data: d }] = await Promise.all([
    sb.from("account_blocks").select("area, reason, until").eq("user_id", userId),
    // A device ban also shuts the account itself, on whatever phone it signs in.
    sb.from("device_blocks").select("reason, until").eq("user_id", userId).limit(1),
  ]);
  const list: Block[] = (rows ?? []).filter((r) => isActive(r) && AREAS.some((a) => a.key === r.area)).map((r) => ({ area: r.area as Area, reason: r.reason, until: r.until }));
  const ban = d?.[0];
  if (ban && isActive(ban)) list.unshift({ area: "device", reason: ban.reason, until: ban.until });
  return list;
}

export async function blockedFrom(sb: Db, userId: string, area: Area) {
  const list = await blocksOf(sb, userId);
  return list.find((b) => b.area === "device" || b.area === area) ?? null;
}

/** Stops the action with a sentence that says until when and why. */
export async function assertArea(sb: Db, userId: string, area: Area) {
  const b = await blockedFrom(sb, userId, area);
  if (b) throw new Error(blockText(b));
}
