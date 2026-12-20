import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/** Shares a post or reel with your followers, or takes that back. */
export const setRepost = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ kind: z.enum(["post", "reel"]), id: z.string().uuid(), on: z.boolean() }).parse(d))
  .handler(async ({ data, context }) => {
    const sb = (await import("@/integrations/supabase/client.server")).supabaseAdmin;
    const me = context.userId;
    if (!data.on) {
      const { error } = await sb.from("reposts").delete().eq("user_id", me).eq("kind", data.kind).eq("item_id", data.id);
      if (error) throw new Error("Couldn't take the repost back");
      return { ok: true };
    }
    const { assertCanEngage, hiddenCreators } = await import("./account.server");
    await assertCanEngage(sb, me);
    const { data: item } = await (data.kind === "post" ? sb.from("posts").select("user_id, status").eq("id", data.id).maybeSingle() : sb.from("reels").select("user_id, status").eq("id", data.id).maybeSingle());
    if (!item || item.status !== "live" || (await hiddenCreators(sb)).has(item.user_id)) throw new Error(`This ${data.kind} isn't available any more`);
    if (item.user_id === me) throw new Error(`This is your own ${data.kind}`);
    const { isBlockedEitherWay } = await import("./social.server");
    if (await isBlockedEitherWay(sb, me, item.user_id)) throw new Error(`You can't repost this ${data.kind}`);
    const { error } = await sb.from("reposts").upsert({ user_id: me, kind: data.kind, item_id: data.id }, { onConflict: "user_id,kind,item_id", ignoreDuplicates: true });
    if (error) throw new Error("Couldn't repost. Try again.");
    return { ok: true };
  });
