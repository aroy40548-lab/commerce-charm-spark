import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { AREAS, blockText, isActive, type Area, type Block } from "./blocks";

export const getMyBlocks = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<Block[]> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    return (await import("./blocks.server")).blocksOf(supabaseAdmin, context.userId);
  });

const area = z.enum(["social", "store", "affiliate", "device"]);

/** Who may block whom. Owners never; people of the team only by the owner; a whole device only by the owner. */
async function mayBlock(context: unknown, userId: string, what: z.infer<typeof area>) {
  const g = await import("./admin/guard.server");
  const me = await g.requireStaff(context as never);
  const { canRestrictAccounts } = await import("./admin/permissions");
  if (!canRestrictAccounts(me)) throw new Error("You need the Customers or Social Manager power to change accounts.");
  if (what === "device" && !me.isOwner) throw new Error("Only the store owner can block a device.");
  const [{ data: owner }, { data: member }] = await Promise.all([
    g.db.from("user_roles").select("id").eq("user_id", userId).eq("role", "admin").maybeSingle(),
    g.db.from("staff_members").select("id").eq("user_id", userId).maybeSingle(),
  ]);
  if (owner) throw new Error("Store owners can't be blocked.");
  if (member && !me.isOwner) throw new Error("Only the store owner can block someone from the team.");
  return { me, db: g.db };
}

export const adminGetBlocks = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ userId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const g = await import("./admin/guard.server");
    const me = await g.requireStaff(context as never);
    const [b, d, dev] = await Promise.all([
      g.db.from("account_blocks").select("area, reason, until, actor, created_at").eq("user_id", data.userId),
      g.db.from("device_blocks").select("device_id, reason, until, actor, created_at").eq("user_id", data.userId),
      g.db.from("user_devices").select("device_id, label, seen_at").eq("user_id", data.userId).order("seen_at", { ascending: false }).limit(20),
    ]);
    const device = (d.data ?? []).find((x) => isActive(x));
    return {
      ready: !b.error && !d.error,
      isOwner: me.isOwner,
      blocks: [...(b.data ?? []).filter((x) => isActive(x)).map((x) => ({ area: x.area as Area | "device", reason: x.reason, until: x.until, actor: x.actor })), ...(device ? [{ area: "device" as const, reason: device.reason, until: device.until, actor: device.actor }] : [])],
      devices: (dev.data ?? []).map((x) => ({ label: x.label, seenAt: x.seen_at })),
    };
  });

export const adminSetBlock = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({
    userId: z.string().uuid(), area, until: z.string().datetime({ offset: true }).nullable(),
    reason: z.string().trim().min(3, "Write the message this person will read").max(300),
  }).parse(d))
  .handler(async ({ data, context }) => {
    if (data.until && Date.parse(data.until) <= Date.now() + 60_000) throw new Error("Choose a time in the future");
    const { me, db } = await mayBlock(context, data.userId, data.area);
    const row = { reason: data.reason, until: data.until, actor: me.email, created_at: new Date().toISOString() };
    if (data.area === "device") {
      const { data: list } = await db.from("user_devices").select("device_id").eq("user_id", data.userId);
      if (!list?.length) throw new Error("No device is known for this person yet. It is noted when they next open the site signed in. You can block Social, Store and Affiliate now.");
      // A browser the team uses too is never shut, or the owner could lock themselves out.
      const [{ data: owners }, { data: staff }] = await Promise.all([db.from("user_roles").select("user_id").eq("role", "admin"), db.from("staff_members").select("user_id")]);
      const team = [...(owners ?? []), ...(staff ?? [])].map((x) => x.user_id).filter((x): x is string => !!x && x !== data.userId);
      const { data: ours } = team.length ? await db.from("user_devices").select("device_id").in("user_id", team) : { data: [] };
      const keep = new Set((ours ?? []).map((x) => x.device_id)), shut = list.filter((x) => !keep.has(x.device_id));
      if (!shut.length) throw new Error("This person only used a browser that your team uses too, so it can't be shut. Block Social, Store and Affiliate instead.");
      const { error } = await db.from("device_blocks").upsert(shut.map((x) => ({ device_id: x.device_id, user_id: data.userId, ...row })));
      if (error) throw new Error("Database update pending. Run safety.sql first.");
      (await import("./remember.server")).forget("device:");
      // The account itself is stopped everywhere too, whatever device it is used on.
      await db.from("account_blocks").upsert(AREAS.map((a) => ({ user_id: data.userId, area: a.key, ...row })));
    } else {
      const { error } = await db.from("account_blocks").upsert({ user_id: data.userId, area: data.area, ...row });
      if (error) throw new Error("Database update pending. Run safety.sql first.");
    }
    const text = blockText({ area: data.area, reason: data.reason, until: data.until });
    await Promise.all([
      db.from("account_actions").insert({ user_id: data.userId, status: `block:${data.area}`, reason: `${data.until ? `until ${data.until.slice(0, 16).replace("T", " ")} UTC` : "permanent"}. ${data.reason}`, actor: me.email }),
      db.from("notifications").insert({ user_id: data.userId, kind: "account", body: text, link: "/account" }),
    ]);
    await (await import("./admin/guard.server")).logStaff(context as never, "Banned someone", `${data.area}: ${data.reason}`);
    // Nobody keeps paying for a Club they can't use.
    if ((data.area === "device" || data.area === "store") && !(await (await import("./clubPay.server")).stopAllFor(data.userId))) throw new Error("The ban is on, but this person's Club autopay is still running. Stop it in Razorpay → Subscriptions.");
    return { ok: true };
  });

export const adminLiftBlock = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ userId: z.string().uuid(), area }).parse(d))
  .handler(async ({ data, context }) => {
    const { me, db } = await mayBlock(context, data.userId, data.area);
    if (data.area === "device") {
      await db.from("device_blocks").delete().eq("user_id", data.userId);
      (await import("./remember.server")).forget("device:");
      await db.from("account_blocks").delete().eq("user_id", data.userId);
    } else await db.from("account_blocks").delete().eq("user_id", data.userId).eq("area", data.area);
    const name = data.area === "device" ? "account and device" : `${AREAS.find((a) => a.key === data.area)!.label} access`;
    await Promise.all([
      db.from("account_actions").insert({ user_id: data.userId, status: `lift:${data.area}`, reason: "", actor: me.email }),
      db.from("notifications").insert({ user_id: data.userId, kind: "account", body: `Your ${name} is open again. Welcome back.`, link: "/account" }),
    ]);
    await (await import("./admin/guard.server")).logStaff(context as never, "Lifted a ban", data.area);
    return { ok: true };
  });
