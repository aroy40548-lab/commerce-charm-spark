import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

async function guard(context: unknown, edit = false) {
  const g = await import("./guard.server");
  const me = await g.requireStaff(context as never, edit ? "customers" : undefined);
  return { me, db: g.db };
}

const SOLD = ["paid", "confirmed", "shipped", "delivered"];

/** The database gives at most 1000 rows at a time, so long lists are read in pages. */
async function pages<T>(read: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>, most = 50_000): Promise<T[]> {
  const out: T[] = [];
  for (let i = 0; i < most; i += 1000) {
    const { data, error } = await read(i, i + 999);
    if (error) throw new Error(error.message);
    out.push(...(data ?? []));
    if ((data?.length ?? 0) < 1000) break;
  }
  return out;
}

export const GROUPS = ["all", "new", "repeat", "big", "recent", "sleeping", "none", "club", "affiliates", "banned"] as const;
type Person = { id: string; email: string; name: string; username: string; phone: string | null; joined: string; orders: number; spent: number; last: string; club: boolean; affiliate: boolean; banned: boolean; tags: string[] };
const DAY = 86_400_000, ago = (d: number) => new Date(Date.now() - d * DAY).toISOString();
const inGroup = (c: Person, g: (typeof GROUPS)[number]) => {
  switch (g) {
    case "new": return c.joined >= ago(30);
    case "repeat": return c.orders >= 2;
    case "big": return c.spent >= 5000;
    case "recent": return c.last >= ago(30);
    // Bought before, but not in the last 60 days: worth a message.
    case "sleeping": return c.orders > 0 && c.last < ago(60);
    case "none": return c.orders === 0;
    case "club": return c.club;
    case "affiliates": return c.affiliate;
    case "banned": return c.banned;
    default: return true;
  }
};

export const adminListCustomers = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ segment: z.enum(GROUPS).default("all"), q: z.string().max(100).optional(), sort: z.enum(["new", "spent", "orders", "last"]).default("new"), all: z.boolean().default(false) }).parse(d))
  .handler(async ({ data, context }) => {
    // The whole list with every contact is only for people who may work with customers.
    const { db } = await guard(context, data.all);
    const [profiles, orders, { data: affiliates }, notes, { data: blocks }] = await Promise.all([
      pages((a, b) => db.from("profiles").select("id, email, first_name, last_name, full_name, username, phone, created_at, member_badge, member_until, account_status").order("created_at", { ascending: false }).range(a, b)),
      pages((a, b) => db.from("orders").select("user_id, total, created_at").in("status", SOLD).not("user_id", "is", null).order("created_at").range(a, b)),
      db.from("affiliates").select("user_id"),
      pages((a, b) => db.from("customer_notes").select("user_id, tags").order("user_id").range(a, b)),
      db.from("account_blocks").select("user_id, until"),
    ]);
    const stats = new Map<string, { orders: number; spent: number; last: string }>();
    for (const o of orders) {
      const s = stats.get(o.user_id!) ?? { orders: 0, spent: 0, last: "" };
      s.orders++; s.spent += Number(o.total); if (o.created_at > s.last) s.last = o.created_at;
      stats.set(o.user_id!, s);
    }
    const aff = new Set((affiliates ?? []).map((a) => a.user_id)), tags = new Map(notes.map((n) => [n.user_id, n.tags])), now = new Date().toISOString();
    const bad = new Set((blocks ?? []).filter((b) => !b.until || b.until > now).map((b) => b.user_id));
    const needle = data.q?.trim().toLowerCase();
    const found = profiles.map((p): Person => ({
      id: p.id, email: p.email ?? "", name: p.full_name || [p.first_name, p.last_name].filter(Boolean).join(" "), username: p.username ?? "", phone: p.phone, joined: p.created_at,
      ...(stats.get(p.id) ?? { orders: 0, spent: 0, last: "" }), club: !!p.member_badge && !!p.member_until && p.member_until > now, affiliate: aff.has(p.id), banned: bad.has(p.id) || p.account_status === "banned" || p.account_status === "reel_suspended", tags: tags.get(p.id) ?? [],
    })).filter((c) => !needle || `${c.email} ${c.name} ${c.username} ${c.phone ?? ""} ${c.tags.join(" ")}`.toLowerCase().includes(needle));
    const counts = Object.fromEntries(GROUPS.map((g) => [g, found.filter((c) => inGroup(c, g)).length])) as Record<(typeof GROUPS)[number], number>;
    const list = found.filter((c) => inGroup(c, data.segment));
    if (data.sort !== "new") list.sort((a, b) => (data.sort === "spent" ? b.spent - a.spent : data.sort === "orders" ? b.orders - a.orders : b.last.localeCompare(a.last)));
    return { counts, total: list.length, rows: list.slice(0, data.all ? 50_000 : 500) };
  });

export const adminGetCustomer = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { db } = await guard(context);
    const [{ data: profile }, { data: orders }, { data: addresses }, { data: note }, { data: affiliate }, { data: reviews }] = await Promise.all([
      db.from("profiles").select("*").eq("id", data.id).single(),
      db.from("orders").select("id, order_number, created_at, total, status, payment_method").eq("user_id", data.id).order("created_at", { ascending: false }),
      db.from("addresses").select("*").eq("user_id", data.id),
      db.from("customer_notes").select("*").eq("user_id", data.id).maybeSingle(),
      db.from("affiliates").select("code, status, clicks").eq("user_id", data.id).maybeSingle(),
      db.from("product_reviews").select("id, product_handle, rating, body, created_at").eq("customer_id", data.id),
    ]);
    if (!profile) throw new Error("Customer not found");
    const sold = (orders ?? []).filter((o) => SOLD.includes(o.status));
    return { profile, orders: orders ?? [], addresses: addresses ?? [], note: note?.note ?? "", tags: note?.tags ?? [], affiliate, reviews: reviews ?? [],
      spent: sold.reduce((s, o) => s + Number(o.total), 0), orderCount: sold.length };
  });

export const adminSaveCustomerNote = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid(), note: z.string().max(4000), tags: z.array(z.string().trim().min(1).max(40)).max(20) }).parse(d))
  .handler(async ({ data, context }) => {
    const { db } = await guard(context, true);
    await db.from("customer_notes").upsert({ user_id: data.id, note: data.note, tags: data.tags, updated_at: new Date().toISOString() });
    return { ok: true };
  });
