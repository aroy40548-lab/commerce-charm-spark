import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { ANNOUNCEMENT_DEFAULTS, announcementFromRow, type Announcement } from "./announcement";

const COLS = "announcement_enabled, announcement_tag, announcement_text, announcement_code, announcement_ends_at, announcement_dialog_title, announcement_dialog_desc";

async function load(): Promise<Announcement> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin.from("store_settings").select(COLS).eq("id", 1).maybeSingle();
  // Before the migration runs the columns don't exist yet — keep showing the old offer.
  if (error) return ANNOUNCEMENT_DEFAULTS;
  return announcementFromRow(data);
}

/** Public: the top bar + popup. When paused, nothing about the offer is sent to the browser. */
export const getAnnouncement = createServerFn({ method: "GET" }).handler(async (): Promise<Announcement> => {
  const a = await (await import("./remember.server")).remember("settings:announcement", 15_000, load);
  return a.enabled ? a : { ...a, code: "", text: "", tag: "", dialogTitle: "", dialogDesc: "" };
});

export const adminGetAnnouncement = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const g = await import("./admin/guard.server");
    await g.requireStaff(context as never);
    return load();
  });

/** Warns the admin when the advertised code would be rejected at checkout. */
export const adminCheckOfferCode = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ code: z.string().trim().max(30) }).parse(d))
  .handler(async ({ data, context }) => {
    const g = await import("./admin/guard.server");
    await g.requireStaff(context as never);
    const code = data.code.toUpperCase();
    if (!code) return { state: "none" as const };
    const { data: d } = await g.db.from("discounts").select("active, expires_at").eq("code", code).maybeSingle();
    if (!d) return { state: "missing" as const };
    if (!d.active) return { state: "inactive" as const };
    if (d.expires_at && Date.parse(d.expires_at) <= Date.now()) return { state: "expired" as const, expiresAt: d.expires_at };
    return { state: "ok" as const, expiresAt: d.expires_at };
  });

export const adminSaveAnnouncement = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({
    enabled: z.boolean(),
    tag: z.string().trim().max(40),
    text: z.string().trim().min(1, "Write the offer text").max(120),
    code: z.string().trim().max(30).regex(/^[A-Za-z0-9_-]*$/, "Code can only use letters, numbers, - and _"),
    endsAt: z.string().datetime().nullable(),
    dialogTitle: z.string().trim().min(1, "Write a popup headline").max(40),
    dialogDesc: z.string().trim().max(240),
  }).parse(d))
  .handler(async ({ data, context }) => {
    const g = await import("./admin/guard.server");
    await g.requireStaff(context as never, "settings");
    const { error } = await g.db.from("store_settings").update({
      announcement_enabled: data.enabled,
      announcement_tag: data.tag,
      announcement_text: data.text,
      announcement_code: data.code.toUpperCase(),
      announcement_ends_at: data.endsAt,
      announcement_dialog_title: data.dialogTitle,
      announcement_dialog_desc: data.dialogDesc,
      updated_at: new Date().toISOString(),
    }).eq("id", 1);
    if (error) throw new Error(/column/i.test(error.message) ? "Database update pending — publish the latest version in Lovable first." : error.message);
    (await import("./remember.server")).forget("settings:");
    await (await import("./admin/guard.server")).logStaff(context as never, "Changed the offer bar", data.text);
    return { ok: true };
  });
