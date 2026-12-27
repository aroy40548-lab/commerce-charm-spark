import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { rankSounds, type SoundInfo } from "@/lib/reels";

async function db() {
  return (await import("@/integrations/supabase/client.server")).supabaseAdmin;
}

/** One sound, by any reel that plays it. */
export const getSound = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data }): Promise<SoundInfo | null> => {
    const sb = await db();
    const { soundInfo, soundRoot } = await import("./sounds.server");
    const root = await soundRoot(sb, data.id);
    if (!root) return null;
    const me = await (await import("./profile.server")).viewerId(sb);
    return (await soundInfo(sb, [root], me)).get(root) ?? null;
  });

/** The lists in the sound picker. */
export const listSounds = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ tab: z.enum(["popular", "saved", "mine"]) }).parse(d))
  .handler(async ({ data, context }): Promise<SoundInfo[]> => {
    const sb = await db();
    const { soundInfo } = await import("./sounds.server");
    let ids: string[] = [];
    if (data.tab === "saved") {
      const { data: rows } = await sb.from("saves").select("item_id").eq("user_id", context.userId).eq("kind", "sound").order("created_at", { ascending: false }).limit(60);
      ids = (rows ?? []).map((r) => r.item_id);
    } else if (data.tab === "mine") {
      const { data: rows } = await sb.from("reels").select("id").eq("user_id", context.userId).eq("status", "live").is("sound_reel_id", null).order("created_at", { ascending: false }).limit(60);
      ids = (rows ?? []).map((r) => r.id);
    } else {
      const { data: rows } = await sb.from("reels").select("id, sound_reel_id, views, created_at").eq("status", "live").order("created_at", { ascending: false }).limit(300);
      ids = rankSounds(rows ?? []).slice(0, 40);
    }
    const info = await soundInfo(sb, ids, context.userId);
    return ids.flatMap((id) => info.get(id) ?? []);
  });

export const toggleSaveSound = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid(), save: z.boolean() }).parse(d))
  .handler(async ({ data, context }) => {
    const sb = await db();
    if (!data.save) {
      await sb.from("saves").delete().eq("user_id", context.userId).eq("kind", "sound").eq("item_id", data.id);
      return { ok: true };
    }
    const root = await (await import("./sounds.server")).soundRoot(sb, data.id);
    if (!root) throw new Error("This sound isn't available any more");
    const { error } = await sb.from("saves").upsert({ user_id: context.userId, kind: "sound", item_id: root }, { onConflict: "user_id,kind,item_id", ignoreDuplicates: true });
    if (error) throw new Error("Couldn't save this sound. Please try again later.");
    return { ok: true };
  });
