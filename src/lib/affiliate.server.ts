import type { supabaseAdmin } from "@/integrations/supabase/client.server";
type Db = typeof supabaseAdmin;

/** Creators get their own partner code the first time they post, so tagged products can pay them. */
export async function ensureAffiliate(sb: Db, userId: string, email: string) {
  const { data: existing } = await sb.from("affiliates").select("id").eq("user_id", userId).maybeSingle();
  if (existing || (await (await import("./blocks.server")).blockedFrom(sb, userId, "affiliate"))) return;
  const { getSettings } = await import("./store.server");
  if (!(await getSettings()).affiliates_enabled) return;
  const { data: profile } = await sb.from("profiles").select("first_name, last_name").eq("id", userId).maybeSingle();
  const name = [profile?.first_name, profile?.last_name].filter(Boolean).join(" ") || email.split("@")[0] || "";
  const base = (profile?.first_name || email.split("@")[0] || "ZK").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 12) || "ZK";
  for (let i = 0; i < 6; i++) {
    const { error } = await sb.from("affiliates").insert({ user_id: userId, email, name, code: `${base}${Math.floor(100 + Math.random() * 900)}` });
    if (!error) return;
  }
}
