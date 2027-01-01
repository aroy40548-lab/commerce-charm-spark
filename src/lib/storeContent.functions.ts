import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { cleanContent, type StoreContent } from "./storeContent";
import type { Section } from "./admin/permissions";

const contentInput = z.record(z.string().max(60), z.string().max(30_000));

async function staff(context: unknown, section?: Section) {
  const g = await import("./admin/guard.server");
  return { me: await g.requireStaff(context as never, section), db: g.db };
}
function check(error: { message: string } | null) {
  if (!error) return;
  throw new Error(/store_content/.test(error.message) ? "Database update pending: publish the latest version in Lovable first." : error.message);
}

/** Public: changed texts and photos of the live store, or of the test store for browsers that opened /test100. */
export const getStoreContent = createServerFn({ method: "GET" }).handler(async () => {
  const s = await import("./storeContent.server");
  const version = s.requestedVersion();
  // The test store is always read fresh, so an edit shows at once there.
  const data = version === "live" ? await (await import("./remember.server")).remember("content:live", 15_000, () => s.liveContent()) : (await s.loadVersion(version)).data;
  return { version, pass: s.hasMainPass(), data };
});

/** Lets this browser into the closed store for 30 days. Team only. */
export const openMainStore = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await staff(context);
    const [{ setCookie }, { makePass, PASS_DAYS }] = await Promise.all([import("@tanstack/react-start/server"), import("./mainPass")]);
    const secret = process.env["SUPABASE_SERVICE_ROLE_KEY"];
    if (!secret) throw new Error("The server key is missing.");
    setCookie("zk_main", makePass(secret), { path: "/", httpOnly: true, sameSite: "lax", secure: process.env["NODE_ENV"] === "production", maxAge: PASS_DAYS * 86_400 });
    return { ok: true };
  });

export const adminGetStore = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { db } = await staff(context);
    const [{ data: rows, error }, { data: products }] = await Promise.all([
      db.from("store_content").select("id, data, test_product_ids, updated_at, updated_by"),
      db.from("products").select("id, handle, title, price, status, product_images(url, position)").in("status", ["active", "draft"]).order("created_at", { ascending: false }).limit(500),
    ]);
    check(error);
    const row = (id: string) => { const r = rows?.find((x) => x.id === id); return { data: cleanContent(r?.data), at: r?.updated_by ? r.updated_at : null, by: r?.updated_by ?? null }; };
    return {
      draft: row("draft"), test: row("test"), live: row("live"), previous: row("previous"),
      testProducts: rows?.find((x) => x.id === "test")?.test_product_ids ?? [],
      products: (products ?? []).map((p) => ({ id: p.id, handle: p.handle, title: p.title, price: Number(p.price), status: p.status, image: [...p.product_images].sort((a, b) => a.position - b.position)[0]?.url ?? null })),
    };
  });

export const adminSaveStoreDraft = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ data: contentInput }).parse(d))
  .handler(async ({ data, context }) => {
    const { me, db } = await staff(context, "content");
    const { error } = await db.from("store_content").upsert({ id: "draft", data: cleanContent(data.data), updated_at: new Date().toISOString(), updated_by: me.name });
    check(error);
    return { ok: true };
  });

/** One-time upload slot for a film, so big files go straight to storage. */
export const adminFilmUpload = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ type: z.enum(["video/mp4", "video/webm"]) }).parse(d))
  .handler(async ({ data, context }) => {
    const { db } = await staff(context, "content");
    const path = `files/${Date.now().toString(36)}-film.${data.type === "video/webm" ? "webm" : "mp4"}`;
    const { data: slot, error } = await db.storage.from("product-images").createSignedUploadUrl(path);
    if (error || !slot) throw new Error("Couldn't start the upload. Try again.");
    return { path, token: slot.token, url: `/api/public/img/${path}` };
  });

/** Copies the given edits to the test store or to the main store. The old main version is kept for one undo. */
export const adminPublishStore = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ to: z.enum(["test", "live"]), data: contentInput }).parse(d))
  .handler(async ({ data, context }) => {
    const { me, db } = await staff(context, "content");
    const row = (id: string, content: StoreContent) => ({ id, data: content, updated_at: new Date().toISOString(), updated_by: me.name });
    const next = cleanContent(data.data);
    if (data.to === "live") {
      const { data: old, error } = await db.from("store_content").select("data").eq("id", "live").maybeSingle();
      check(error);
      check((await db.from("store_content").upsert(row("previous", cleanContent(old?.data)))).error);
      check((await db.from("store_content").upsert(row("live", next))).error);
    }
    check((await db.from("store_content").upsert(row("draft", next))).error);
    check((await db.from("store_content").upsert(row("test", next))).error);
    (await import("./remember.server")).forget("content:");
    await (await import("./admin/guard.server")).logStaff(context as never, "Published the store texts and photos", data.to);
    return { ok: true };
  });

/** Swaps the main store back to the version before the last publish. */
export const adminUndoPublish = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { me, db } = await staff(context, "content");
    const { data: rows, error } = await db.from("store_content").select("id, data").in("id", ["live", "previous"]);
    check(error);
    const of = (id: string) => cleanContent(rows?.find((r) => r.id === id)?.data);
    const live = of("live"), previous = of("previous"), updated_at = new Date().toISOString();
    for (const [id, d] of [["live", previous], ["previous", live], ["draft", previous]] as const) check((await db.from("store_content").upsert({ id, data: d, updated_at, updated_by: me.name })).error);
    (await import("./remember.server")).forget("content:");
    await (await import("./admin/guard.server")).logStaff(context as never, "Took back the last publish", "");
    return { data: previous };
  });

/** Test publish for products: a draft product shows only in the test store until it is published to the main store. */
export const adminTestProduct = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid(), to: z.enum(["off", "test", "live"]) }).parse(d))
  .handler(async ({ data, context }) => {
    const { me, db } = await staff(context, "products");
    const { data: row, error } = await db.from("store_content").select("test_product_ids").eq("id", "test").maybeSingle();
    check(error);
    const others = (row?.test_product_ids ?? []).filter((x) => x !== data.id);
    if (data.to === "live") check((await db.from("products").update({ status: "active" }).eq("id", data.id)).error);
    check((await db.from("store_content").upsert({ id: "test", test_product_ids: data.to === "test" ? [...others, data.id] : others, updated_at: new Date().toISOString(), updated_by: me.name })).error);
    (await import("./remember.server")).forget("catalog:");
    return { ok: true };
  });
