import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { SECTION_KEYS, type Section } from "./permissions";

async function guard(context: unknown, section?: Section) {
  const g = await import("./guard.server");
  const me = await g.requireStaff(context as never, section);
  return { me, db: g.db };
}
const uuid = z.string().uuid();

type Guarded = Awaited<ReturnType<typeof guard>>;
/** Nobody can hand out, change or take away more access than they have themselves. Only the owner can do everything. */
async function withinMine({ me, db }: Guarded, roleId: string | null | undefined) {
  if (me.isOwner || !roleId) return;
  const { data: r } = await db.from("staff_roles").select("permissions").eq("id", roleId).maybeSingle();
  assertMine(me, r?.permissions ?? []);
}
function assertMine(me: Guarded["me"], permissions: string[]) {
  if (!me.isOwner && permissions.some((p) => !me.canEdit.includes(p as Section))) throw new Error("This role has more access than you have. Ask the store owner.");
}

export const adminGetSettings = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await guard(context);
    const { getSettings } = await import("@/lib/store.server");
    const s = await getSettings();
    return {
      settings: s,
      integrations: {
        razorpay: !!process.env["RAZORPAY_KEY_ID"] && !!process.env["RAZORPAY_KEY_SECRET"],
        razorpayWebhook: !!process.env["RAZORPAY_WEBHOOK_SECRET"],
        shiprocket: !!process.env["SHIPROCKET_EMAIL"] && !!process.env["SHIPROCKET_PASSWORD"],
        email: !!process.env["LOVABLE_API_KEY"],
      },
    };
  });

export const adminSaveSettings = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({
    store_name: z.string().trim().min(1).max(80),
    support_email: z.string().email(),
    shipping_fee: z.number().min(0).max(100000),
    standard_label: z.string().trim().min(1).max(80),
    free_shipping_over: z.number().min(0).max(1_000_000),
    express_enabled: z.boolean(),
    express_label: z.string().trim().min(1).max(80),
    express_shipping_fee: z.number().min(0).max(100000),
    razorpay_enabled: z.boolean(),
    cod_enabled: z.boolean(),
    cod_fee: z.number().min(0).max(10000),
    pickup_location: z.string().trim().min(1).max(80),
    package_weight_kg: z.number().min(0.01).max(100),
    affiliates_enabled: z.boolean(),
    affiliate_rate: z.number().min(0).max(50),
    bundle_discount_percent: z.number().min(0).max(90),
    affiliate_cookie_days: z.number().int().min(1).max(365),
    low_stock_threshold: z.number().int().min(0).max(1000),
  }).parse(d))
  .handler(async ({ data, context }) => {
    const { db } = await guard(context, "settings");
    const { error } = await db.from("store_settings").update({ ...data, updated_at: new Date().toISOString() }).eq("id", 1);
    if (error) throw new Error(error.message);
    (await import("@/lib/remember.server")).forget("settings:");
    await (await import("./guard.server")).logStaff(context as never, "Changed the store settings", "");
    return { ok: true };
  });

// ---------- Staff & roles ----------
export const adminListStaff = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { db } = await guard(context);
    const [{ data: roles }, { data: members }, { data: owners }] = await Promise.all([
      db.from("staff_roles").select("*").order("created_at"),
      db.from("staff_members").select("*, staff_roles(name)").order("created_at"),
      db.from("user_roles").select("user_id").eq("role", "admin"),
    ]);
    const ownerIds = (owners ?? []).map((o) => o.user_id);
    const { data: ownerProfiles } = ownerIds.length ? await db.from("profiles").select("id, email, first_name, last_name").in("id", ownerIds) : { data: [] };
    return {
      roles: roles ?? [],
      members: members ?? [],
      owners: (ownerProfiles ?? []).map((p) => ({ id: p.id, email: p.email ?? "", name: [p.first_name, p.last_name].filter(Boolean).join(" ") })),
    };
  });

/** Tells somebody on the team what they may do now. The answer goes back to the admin, so a lost mail doesn't stay unnoticed. */
async function tellTeam(t: { email: string; name: string | null; role_id: string | null; by: string; changed?: boolean }): Promise<"sent" | "not set up" | "failed"> {
  try {
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const [{ teamMail }, { SECTIONS }, { mailOut }, { data: role }] = await Promise.all([import("@/lib/mailLook"), import("./permissions"), import("@/lib/mailOut.server"),
      t.role_id ? db.from("staff_roles").select("name, permissions").eq("id", t.role_id).maybeSingle() : Promise.resolve({ data: null })]);
    const mine = (role?.permissions ?? []) as string[], can = SECTIONS.filter((x) => mine.includes(x.key)).map((x) => x.label);
    const mail = teamMail({ by: t.by || "The owner", email: t.email, name: t.name ?? "", ...(role ? { role: role.name } : {}), can, ...(t.changed ? { changed: true } : {}) });
    return (await mailOut({ to: t.email, ...mail, id: `team-${crypto.randomUUID()}` })) ? "sent" : "not set up";
  } catch (e) { console.error("team email", e instanceof Error ? e.message : e); return "failed"; }
}

/** The "Send mail" button: tells this person their role and what they may change. */
export const adminTellStaff = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: uuid }).parse(d))
  .handler(async ({ data, context }) => {
    const { me, db } = await guard(context, "staff");
    const { data: m } = await db.from("staff_members").select("email, name, role_id, active, user_id").eq("id", data.id).single();
    if (!m?.active) throw new Error("This person has no access right now.");
    if (!(await (await import("@/lib/turns.server")).takeTurn("team-mail", data.id, 5, 3600))) throw new Error("Sent five times already. Please wait an hour.");
    return { mail: await tellTeam({ email: m.email, name: m.name, role_id: m.role_id, by: me.name, ...(m.user_id ? { changed: true } : {}) }) };
  });

export const adminInviteStaff = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ email: z.string().trim().email(), name: z.string().trim().max(80).default(""), role_id: uuid.nullable() }).parse(d))
  .handler(async ({ data, context }) => {
    const { me, db } = await guard(context, "staff");
    await withinMine({ me, db }, data.role_id);
    const email = data.email.toLowerCase();
    const { error } = await db.from("staff_members").insert({ email, name: data.name, role_id: data.role_id, invited_by: me.email, user_id: null });
    if (error) throw new Error(error.message.includes("unique") || error.message.includes("duplicate") ? "That person is already on the team" : error.message);
    const mail = await tellTeam({ email, name: data.name, role_id: data.role_id, by: me.name });
    await (await import("./guard.server")).logStaff(context as never, "Invited to the team", data.email);
    return { ok: true, mail };
  });

export const adminUpdateStaff = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: uuid, role_id: uuid.nullable().optional(), active: z.boolean().optional(), name: z.string().max(80).optional(), remove: z.boolean().optional() }).parse(d))
  .handler(async ({ data, context }) => {
    const { me, db } = await guard(context, "staff");
    const { data: m } = await db.from("staff_members").select("user_id, role_id, email, name, active").eq("id", data.id).single();
    if (m?.user_id === me.userId && !me.isOwner) throw new Error("You can't change your own access. Ask the store owner.");
    await withinMine({ me, db }, m?.role_id);
    await withinMine({ me, db }, data.role_id);
    if (data.remove) {
      await db.from("staff_members").delete().eq("id", data.id);
      return { ok: true };
    }
    await db.from("staff_members").update({
      ...(data.role_id !== undefined ? { role_id: data.role_id } : {}),
      ...(data.active !== undefined ? { active: data.active } : {}),
      ...(data.name !== undefined ? { name: data.name } : {}),
    }).eq("id", data.id);
    await (await import("./guard.server")).logStaff(context as never, "Changed a team member", data.remove ? "removed" : "");
    // A new role, or access given back after a pause: the person hears about it.
    const role = data.role_id !== undefined && data.role_id !== m?.role_id, back = data.active === true && m?.active === false, works = data.active ?? m?.active;
    const mail = m?.email && works && (role || back) ? await tellTeam({ email: m.email, name: m.name, role_id: data.role_id !== undefined ? data.role_id : m.role_id, by: me.name, changed: true }) : null;
    return { ok: true, mail };
  });

export const adminSaveRole = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({
    id: uuid.optional(), name: z.string().trim().min(1).max(60), description: z.string().max(200).default(""),
    permissions: z.array(z.string()).max(20),
  }).parse(d))
  .handler(async ({ data, context }) => {
    const { me, db } = await guard(context, "staff");
    const permissions = data.permissions.filter((p): p is Section => SECTION_KEYS.includes(p as Section));
    assertMine(me, permissions);
    await withinMine({ me, db }, data.id);
    const row = { name: data.name, description: data.description, permissions };
    const res = data.id ? await db.from("staff_roles").update(row).eq("id", data.id) : await db.from("staff_roles").insert(row);
    if (res.error) throw new Error(res.error.message.includes("unique") ? "A role with that name exists" : res.error.message);
    await (await import("./guard.server")).logStaff(context as never, "Changed a role", `${data.name}: ${data.permissions.join(", ")}`);
    return { ok: true };
  });

export const adminDeleteRole = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: uuid }).parse(d))
  .handler(async ({ data, context }) => {
    const { me, db } = await guard(context, "staff");
    await withinMine({ me, db }, data.id);
    await db.from("staff_roles").delete().eq("id", data.id);
    return { ok: true };
  });

/** What the team changed, newest first. For the owner and whoever manages the team. */
export const adminActivity = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ before: z.string().datetime({ offset: true }).nullish(), actor: z.string().max(200).default("") }).parse(d ?? {}))
  .handler(async ({ data, context }) => {
    const { db } = await guard(context, "staff");
    let q = db.from("admin_log").select("id, created_at, actor, what, detail").order("created_at", { ascending: false }).limit(100);
    if (data.before) q = q.lt("created_at", data.before);
    if (data.actor) q = q.eq("actor", data.actor);
    const { data: rows, error } = await q;
    return { ready: !error, rows: rows ?? [], more: (rows ?? []).length === 100 };
  });
