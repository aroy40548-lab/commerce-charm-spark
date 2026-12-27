import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Section } from "./permissions";

async function guard(context: unknown, section?: Section) {
  const g = await import("./guard.server");
  const me = await g.requireStaff(context as never, section);
  return { me, db: g.db };
}

const uuid = z.string().uuid();
const slug = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "").slice(0, 80);

// ---------- Products ----------
export const adminListProducts = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ status: z.enum(["all", "active", "draft", "archived"]).default("all"), q: z.string().max(100).optional() }).parse(d))
  .handler(async ({ data, context }) => {
    const { db } = await guard(context);
    let q = db.from("products")
      .select("id, handle, title, status, price, created_at, product_type, paired_product_ids, bundle_discount_percent, categories(name), product_images(url, position), product_variants(stock)")
      .order("created_at", { ascending: false });
    if (data.status !== "all") q = q.eq("status", data.status);
    if (data.q?.trim()) q = q.ilike("title", `%${data.q.trim().replace(/[%,()]/g, "")}%`);
    const { data: rows, error } = await q;
    if (error) throw new Error(error.message);
    return (rows ?? []).map((p) => ({
      id: p.id, handle: p.handle, title: p.title, status: p.status, price: Number(p.price),
      category: p.categories?.name ?? p.product_type ?? "",
      image: [...p.product_images].sort((a, b) => a.position - b.position)[0]?.url ?? null,
      stock: p.product_variants.reduce((s, v) => s + v.stock, 0), variants: p.product_variants.length,
      paired: p.paired_product_ids ?? [], bundle: p.bundle_discount_percent == null ? null : Number(p.bundle_discount_percent),
    }));
  });

export const adminGetProduct = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: uuid }).parse(d))
  .handler(async ({ data, context }) => {
    const { db } = await guard(context);
    const { data: p, error } = await db.from("products").select("*, product_images(*), product_variants(*)").eq("id", data.id).single();
    if (error) throw new Error(error.message);
    const { data: test } = await db.from("store_content").select("test_product_ids").eq("id", "test").maybeSingle();
    return {
      ...p, inTest: p.status !== "active" && (test?.test_product_ids ?? []).includes(p.id),
      product_images: p.product_images.filter((i) => i.alt !== "cutout").sort((a, b) => a.position - b.position),
      product_variants: [...p.product_variants].sort((a, b) => a.position - b.position),
    };
  });

const sizeChartInput = z.object({
  unit: z.enum(["in", "cm"]),
  columns: z.array(z.string().trim().min(1).max(30)).min(1).max(8),
  rows: z.array(z.object({ size: z.string().trim().min(1).max(20), values: z.array(z.number().min(0).max(1000).nullable()).max(8) })).min(1).max(20),
  note: z.string().max(500).default(""),
});

const productInput = z.object({
  id: uuid.optional(),
  title: z.string().trim().min(1).max(200),
  handle: z.string().trim().max(120).optional(),
  description: z.string().max(10000).default(""),
  status: z.enum(["active", "draft", "archived"]),
  category_id: uuid.nullable(),
  product_type: z.string().max(80).default(""),
  tags: z.array(z.string().max(40)).max(30).default([]),
  price: z.number().min(0),
  compare_at_price: z.number().min(0).nullable(),
  option_name: z.string().trim().min(1).max(40).default("Size"),
  seo_title: z.string().max(120).nullable().optional(),
  seo_description: z.string().max(320).nullable().optional(),
  images: z.array(z.object({ url: z.string().min(1).max(1000), alt: z.string().max(200).nullable().optional() })).max(30),
  variants: z.array(z.object({
    id: uuid.optional(),
    title: z.string().trim().min(1).max(60),
    sku: z.string().max(80).nullable().optional(),
    price: z.number().min(0).nullable(),
    compare_at_price: z.number().min(0).nullable().optional(),
    stock: z.number().int().min(0).max(100000),
    /** The count this page was opened with; only the difference is applied, so sales made meanwhile are kept. */
    was: z.number().int().min(0).max(100000).optional(),
  })).min(1, "Add at least one size/variant").max(100),
  size_chart: sizeChartInput.nullable().optional(),
});

export const adminSaveProduct = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => productInput.parse(d))
  .handler(async ({ data, context }) => {
    const { me, db } = await guard(context, "products");
    const handle = slug(data.handle || data.title);
    if (!handle) throw new Error("Give the product a title");
    const row = {
      title: data.title, handle, description: data.description, status: data.status, category_id: data.category_id,
      product_type: data.product_type, tags: data.tags, price: data.price, compare_at_price: data.compare_at_price,
      option_name: data.option_name, seo_title: data.seo_title ?? null, seo_description: data.seo_description ?? null,
      ...(data.size_chart !== undefined ? { size_chart: data.size_chart } : {}),
    };
    const { data: clash } = await db.from("products").select("id").eq("handle", handle).maybeSingle();
    if (clash && clash.id !== data.id) throw new Error(`The URL "${handle}" is already used by another product. Change the URL handle.`);

    let id = data.id;
    if (id) {
      const { error } = await db.from("products").update(row).eq("id", id);
      if (error) throw new Error(error.message);
    } else {
      const { data: created, error } = await db.from("products").insert(row).select("id").single();
      if (error) throw new Error(error.message);
      id = created.id;
    }

    const { data: old } = await db.from("product_images").select("id, alt").eq("product_id", id);
    const gone = (old ?? []).filter((i) => i.alt !== "cutout").map((i) => i.id);
    if (gone.length) await db.from("product_images").delete().in("id", gone);
    if (data.images.length) {
      const { error } = await db.from("product_images").insert(data.images.map((img, position) => ({ product_id: id!, url: img.url, alt: img.alt ?? null, position })));
      if (error) throw new Error(error.message);
    }

    const { data: existing } = await db.from("product_variants").select("id, stock").eq("product_id", id);
    const keep = new Set(data.variants.map((v) => v.id).filter(Boolean));
    const removed = (existing ?? []).filter((v) => !keep.has(v.id)).map((v) => v.id);
    if (removed.length) await db.from("product_variants").delete().in("id", removed);
    for (const [position, v] of data.variants.entries()) {
      const fields = { title: v.title, sku: v.sku ?? null, price: v.price, compare_at_price: v.compare_at_price ?? null, position };
      const prev = existing?.find((e) => e.id === v.id);
      if (prev) {
        await db.from("product_variants").update(fields).eq("id", prev.id);
        const delta = v.stock - (v.was ?? prev.stock);
        if (delta) {
          const { error } = await db.rpc("adjust_stock", { _variant_id: prev.id, _delta: Math.max(delta, -prev.stock), _reason: "Edited on product page", _actor: me.email });
          if (error) throw new Error(error.message);
        }
      } else {
        const { data: nv, error } = await db.from("product_variants").insert({ ...fields, stock: v.stock, product_id: id! }).select("id").single();
        if (error) throw new Error(error.message);
        if (v.stock) await db.from("inventory_adjustments").insert({ variant_id: nv.id, delta: v.stock, stock_after: v.stock, reason: "Initial stock", actor: me.email });
      }
    }
    (await import("@/lib/remember.server")).forget("catalog:");
    await (await import("./guard.server")).logStaff(context as never, "Saved a product", `${data.title} (${data.status}, ₹${data.price})`);
    return { id: id!, handle };
  });

export const adminDeleteProduct = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: uuid }).parse(d))
  .handler(async ({ data, context }) => {
    const { db } = await guard(context, "products");
    const { error } = await db.from("products").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    (await import("@/lib/remember.server")).forget("catalog:");
    await (await import("./guard.server")).logStaff(context as never, "Deleted a product", data.id);
    return { ok: true };
  });

export const adminDuplicateProduct = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: uuid }).parse(d))
  .handler(async ({ data, context }) => {
    const { db } = await guard(context, "products");
    const { data: p } = await db.from("products").select("*, product_images(*), product_variants(*)").eq("id", data.id).single();
    if (!p) throw new Error("Product not found");
    const { id: _id, created_at: _c, updated_at: _u, active: _a, product_images, product_variants, ...rest } = p;
    const { data: copy, error } = await db.from("products")
      .insert({ ...rest, title: `${p.title} (copy)`, handle: `${p.handle}-copy-${Date.now().toString(36).slice(-4)}`, status: "draft" })
      .select("id").single();
    if (error) throw new Error(error.message);
    if (product_images.length) await db.from("product_images").insert(product_images.map(({ id: _i, product_id: _p, ...img }) => ({ ...img, product_id: copy.id })));
    if (product_variants.length) await db.from("product_variants").insert(product_variants.map(({ id: _i, product_id: _p, ...v }) => ({ ...v, stock: 0, product_id: copy.id })));
    return { id: copy.id };
  });

export const adminBulkProductStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ ids: z.array(uuid).min(1).max(500), status: z.enum(["active", "draft", "archived"]) }).parse(d))
  .handler(async ({ data, context }) => {
    const { db } = await guard(context, "products");
    await db.from("products").update({ status: data.status }).in("id", data.ids);
    (await import("@/lib/remember.server")).forget("catalog:");
    await (await import("./guard.server")).logStaff(context as never, "Changed product status", `${data.ids.length} to ${data.status}`);
    return { ok: true };
  });

// ---------- Uploads ----------
const fileInput = z.object({ type: z.string().max(100), base64: z.string().max(12_000_000), name: z.string().max(200).optional() });

export const adminUpload = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ folder: z.enum(["products", "collections", "files", "blog", "drops"]), file: fileInput }).parse(d))
  .handler(async ({ data, context }) => {
    await guard(context, data.folder === "files" || data.folder === "blog" ? "content" : "products");
    const { uploadBase64 } = await import("@/lib/store.server");
    return uploadBase64(data.folder, data.file);
  });

// ---------- Collections ----------
export const adminListCollections = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { db } = await guard(context);
    const { data, error } = await db.from("categories").select("*, products(id)").order("position");
    if (error) throw new Error(error.message);
    return (data ?? []).map(({ products, ...c }) => ({ ...c, productCount: products.length }));
  });

export const adminSaveCollection = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: uuid.optional(), name: z.string().trim().min(1).max(80), description: z.string().max(2000).default(""), image_url: z.string().max(1000).nullable(), position: z.number().int().optional() }).parse(d))
  .handler(async ({ data, context }) => {
    const { db } = await guard(context, "products");
    const row = { name: data.name, handle: slug(data.name), description: data.description, image_url: data.image_url };
    if (data.id) {
      const { error } = await db.from("categories").update(row).eq("id", data.id);
      if (error) throw new Error(error.message.includes("unique") ? "A collection with that name already exists" : error.message);
    } else {
      const { count } = await db.from("categories").select("id", { count: "exact", head: true });
      const { error } = await db.from("categories").insert({ ...row, position: data.position ?? count ?? 0 });
      if (error) throw new Error(error.message.includes("unique") ? "A collection with that name already exists" : error.message);
    }
    (await import("@/lib/remember.server")).forget("catalog:");
    await (await import("./guard.server")).logStaff(context as never, "Saved a collection", data.name);
    return { ok: true };
  });

export const adminReorderCollections = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ ids: z.array(uuid).max(200) }).parse(d))
  .handler(async ({ data, context }) => {
    const { db } = await guard(context, "products");
    await Promise.all(data.ids.map((id, position) => db.from("categories").update({ position }).eq("id", id)));
    (await import("@/lib/remember.server")).forget("catalog:");
    return { ok: true };
  });

export const adminDeleteCollection = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: uuid }).parse(d))
  .handler(async ({ data, context }) => {
    const { db } = await guard(context, "products");
    await db.from("categories").delete().eq("id", data.id);
    (await import("@/lib/remember.server")).forget("catalog:");
    await (await import("./guard.server")).logStaff(context as never, "Deleted a collection", data.id);
    return { ok: true };
  });

// ---------- Inventory ----------
export const adminInventory = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ filter: z.enum(["all", "low", "out"]).default("all"), q: z.string().max(100).optional() }).parse(d))
  .handler(async ({ data, context }) => {
    const { db } = await guard(context);
    const { data: s } = await db.from("store_settings").select("low_stock_threshold").eq("id", 1).single();
    const threshold = s?.low_stock_threshold ?? 3;
    let q = db.from("product_variants")
      .select("id, title, sku, stock, price, compare_at_price, products!inner(id, title, status, price, compare_at_price, product_images(url, position))")
      .neq("products.status", "archived").order("stock");
    if (data.q?.trim()) q = q.ilike("products.title", `%${data.q.trim().replace(/[%,()]/g, "")}%`);
    if (data.filter === "out") q = q.eq("stock", 0);
    if (data.filter === "low") q = q.lte("stock", threshold);
    const { data: rows, error } = await q.limit(1000);
    if (error) throw new Error(error.message);
    return {
      threshold,
      rows: (rows ?? []).map((v) => ({
        id: v.id, title: v.title, sku: v.sku, stock: v.stock, productId: v.products.id, product: v.products.title, status: v.products.status,
        price: Number(v.price ?? v.products.price), mrp: v.compare_at_price ?? v.products.compare_at_price,
        image: [...v.products.product_images].sort((a, b) => a.position - b.position)[0]?.url ?? null,
      })),
    };
  });

const amount = z.number().min(-1_000_000).max(1_000_000);
/** Price, MRP and stock of the chosen sizes in one go. When every size of a product gets the same price, the product's own price changes. */
export const adminBulkEdit = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({
    ids: z.array(uuid).min(1).max(1000),
    price: z.object({ mode: z.enum(["set", "add", "percent"]), value: amount }).optional(),
    mrp: z.object({ mode: z.enum(["set", "clear"]), value: z.number().min(0).max(1_000_000) }).optional(),
    stock: z.object({ mode: z.enum(["set", "add"]), value: amount }).optional(),
  }).refine((x) => x.price || x.mrp || x.stock, "Choose what to change").parse(d))
  .handler(async ({ data, context }) => {
    const { me, db } = await guard(context, "products");
    const { changed, planBulk } = await import("@/lib/bulkEdit");
    type V = { id: string; product_id: string; price: number | null; compare_at_price: number | null; stock: number; products: { price: number; compare_at_price: number | null } };
    const rows: V[] = [], ids = [...new Set(data.ids)];
    for (let i = 0; i < ids.length; i += 200) {
      const { data: part, error } = await db.from("product_variants").select("id, product_id, price, compare_at_price, stock, products!inner(price, compare_at_price)").in("id", ids.slice(i, i + 200));
      if (error) throw new Error(error.message);
      rows.push(...((part ?? []) as unknown as V[]));
    }
    const plan = planBulk(rows.map((v) => ({ id: v.id, productId: v.product_id, price: Number(v.price ?? v.products.price), mrp: v.compare_at_price ?? v.products.compare_at_price, stock: v.stock })), data).filter(changed);
    const byProduct = new Map<string, typeof plan>();
    for (const p of plan) byProduct.set(p.productId, [...(byProduct.get(p.productId) ?? []), p]);
    const check = (r: { error: { message: string } | null }) => { if (r.error) throw new Error(r.error.message); };

    if (data.price || data.mrp) for (const [productId, list] of byProduct) {
      const { data: all } = await db.from("product_variants").select("id").eq("product_id", productId);
      const whole = (all ?? []).every((v) => rows.some((r) => r.id === v.id)), here = rows.filter((r) => r.product_id === productId).map((r) => r.id);
      const one = <T,>(l: T[]) => new Set(l).size === 1;
      const full = planBulk(rows.filter((r) => r.product_id === productId).map((v) => ({ id: v.id, productId, price: Number(v.price ?? v.products.price), mrp: v.compare_at_price ?? v.products.compare_at_price, stock: v.stock })), data);
      if (whole && one(full.map((p) => p.newPrice)) && one(full.map((p) => p.newMrp))) {
        check(await db.from("products").update({ price: full[0]!.newPrice, compare_at_price: full[0]!.newMrp }).eq("id", productId));
        check(await db.from("product_variants").update({ price: null, compare_at_price: null }).in("id", here));
      } else for (const p of list) check(await db.from("product_variants").update({ price: p.newPrice, compare_at_price: p.newMrp }).eq("id", p.id));
    }
    // Stock goes up or down by the difference, so a piece sold in this very moment stays sold.
    const moves = plan.filter((p) => p.newStock !== p.stock);
    for (let i = 0; i < moves.length; i += 10) await Promise.all(moves.slice(i, i + 10).map(async (p) => check(await db.rpc("adjust_stock", { _variant_id: p.id, _delta: p.newStock - p.stock, _reason: "Changed together in Inventory", _actor: me.email }))));
    (await import("@/lib/remember.server")).forget("catalog:");
    await (await import("./guard.server")).logStaff(context as never, "Changed price or stock", `${plan.length} sizes: ${[data.price ? `price ${data.price.mode} ${data.price.value}` : "", data.mrp ? `MRP ${data.mrp.mode} ${data.mrp.value}` : "", data.stock ? `stock ${data.stock.mode} ${data.stock.value}` : ""].filter(Boolean).join(", ")}`);
    return { changed: plan.length };
  });

/** Rename, add or take away a size on many products at once. */
export const adminBulkSizes = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ ids: z.array(uuid).min(1).max(1000), mode: z.enum(["rename", "add", "remove"]), title: z.string().trim().max(60).default(""), stock: z.number().int().min(0).max(100000).default(0) }).refine((x) => x.mode === "remove" || x.title, "Write the size").parse(d))
  .handler(async ({ data, context }) => {
    const { me, db } = await guard(context, "products");
    const ids = [...new Set(data.ids)], mine: Array<{ id: string; product_id: string }> = [], all: Array<{ id: string; product_id: string; title: string; position: number }> = [];
    for (let i = 0; i < ids.length; i += 200) mine.push(...((await db.from("product_variants").select("id, product_id").in("id", ids.slice(i, i + 200))).data ?? []));
    const products = [...new Set(mine.map((v) => v.product_id))];
    for (let i = 0; i < products.length; i += 100) all.push(...((await db.from("product_variants").select("id, product_id, title, position").in("product_id", products.slice(i, i + 100))).data ?? []));
    const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase(), chosen = new Set(mine.map((v) => v.id));
    let done = 0, skipped = 0;
    for (const p of products) {
      const sizes = all.filter((v) => v.product_id === p), here = sizes.filter((v) => chosen.has(v.id));
      if (data.mode === "add") {
        if (sizes.some((v) => same(v.title, data.title))) { skipped++; continue; }
        const { data: v, error } = await db.from("product_variants").insert({ product_id: p, title: data.title, stock: data.stock, price: null, compare_at_price: null, position: Math.max(-1, ...sizes.map((x) => x.position)) + 1 }).select("id").single();
        if (error) throw new Error(error.message);
        if (data.stock) await db.from("inventory_adjustments").insert({ variant_id: v.id, delta: data.stock, stock_after: data.stock, reason: "New size", actor: me.email });
        done++;
      } else if (data.mode === "rename") {
        // Two sizes of one product can't have the same name.
        if (here.length !== 1 || sizes.some((v) => !chosen.has(v.id) && same(v.title, data.title))) { skipped += here.length; continue; }
        const { error } = await db.from("product_variants").update({ title: data.title }).eq("id", here[0]!.id);
        if (error) throw new Error(error.message);
        done++;
      } else {
        // A product always keeps at least one size.
        if (here.length >= sizes.length) { skipped += here.length; continue; }
        const { error } = await db.from("product_variants").delete().in("id", here.map((v) => v.id));
        if (error) throw new Error(error.message);
        done += here.length;
      }
    }
    (await import("@/lib/remember.server")).forget("catalog:");
    await (await import("./guard.server")).logStaff(context as never, "Changed sizes", `${data.mode} ${data.title}: ${done}`);
    return { done, skipped };
  });

/** Every size of every product as rows, for the Excel sheet. */
export const adminSheet = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { db } = await guard(context);
    const out: Array<{ id: string; product: string; size: string; sku: string; price: number; mrp: number | null; stock: number; status: string; collection: string }> = [];
    for (let i = 0; i < 50_000; i += 1000) {
      const { data, error } = await db.from("product_variants").select("id, title, sku, price, compare_at_price, stock, position, products!inner(title, price, compare_at_price, status, categories(name))").order("product_id").order("position").range(i, i + 999);
      if (error) throw new Error(error.message);
      out.push(...(data ?? []).map((v) => ({ id: v.id, product: v.products.title, size: v.title, sku: v.sku ?? "", price: Number(v.price ?? v.products.price), mrp: v.compare_at_price ?? v.products.compare_at_price, stock: v.stock, status: v.products.status, collection: v.products.categories?.name ?? "" })));
      if ((data?.length ?? 0) < 1000) break;
    }
    return out;
  });

const cash = z.number().min(0).max(1_000_000);
/** Puts changed rows of the Excel sheet back. Rows without an ID become new products, always as drafts. */
export const adminApplySheet = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({
    rows: z.array(z.object({ id: uuid, sku: z.string().max(80), price: cash.min(1), mrp: cash.nullable(), stock: z.number().int().min(0).max(100000) })).max(300),
    fresh: z.array(z.object({ product: z.string().trim().min(1).max(200), collection: z.string().max(80), sizes: z.array(z.object({ size: z.string().trim().min(1).max(60), sku: z.string().max(80), price: cash.min(1), mrp: cash.nullable(), stock: z.number().int().min(0).max(100000) })).min(1).max(100) })).max(50),
  }).parse(d))
  .handler(async ({ data, context }) => {
    const { me, db } = await guard(context, "products");
    const check = (r: { error: { message: string } | null }) => { if (r.error) throw new Error(r.error.message); };
    type V = { id: string; product_id: string; sku: string | null; stock: number; price: number | null; compare_at_price: number | null; products: { price: number; compare_at_price: number | null } };
    const want = new Map(data.rows.map((r) => [r.id, r])), COLS = "id, product_id, sku, stock, price, compare_at_price, products!inner(price, compare_at_price)";
    const now: V[] = [], keys = [...want.keys()];
    for (let i = 0; i < keys.length; i += 150) now.push(...(((await db.from("product_variants").select(COLS).in("id", keys.slice(i, i + 150))).data ?? []) as unknown as V[]));
    const products = [...new Set(now.map((v) => v.product_id))];
    for (const p of products) {
      const all = ((await db.from("product_variants").select(COLS).eq("product_id", p)).data ?? []) as unknown as V[];
      const next = all.map((v) => { const w = want.get(v.id); return { v, w, price: w?.price ?? Number(v.price ?? v.products.price), mrp: w ? w.mrp : v.compare_at_price ?? v.products.compare_at_price }; });
      const one = new Set(next.map((n) => n.price)).size === 1 && new Set(next.map((n) => n.mrp)).size === 1, base = next[0]!;
      if (one && (base.price !== Number(base.v.products.price) || base.mrp !== base.v.products.compare_at_price)) check(await db.from("products").update({ price: base.price, compare_at_price: base.mrp }).eq("id", p));
      for (const n of next) {
        const set = { price: one ? null : n.price, compare_at_price: one ? null : n.mrp, sku: n.w ? n.w.sku || null : n.v.sku };
        if (set.price !== n.v.price || set.compare_at_price !== n.v.compare_at_price || set.sku !== n.v.sku) check(await db.from("product_variants").update(set).eq("id", n.v.id));
        if (n.w && n.w.stock !== n.v.stock) check(await db.rpc("adjust_stock", { _variant_id: n.v.id, _delta: n.w.stock - n.v.stock, _reason: "Excel sheet", _actor: me.email }));
      }
    }
    const { data: cats } = await db.from("categories").select("id, name");
    for (const f of data.fresh) {
      const s0 = f.sizes[0]!, base = slug(f.product) || "product";
      const { data: clash } = await db.from("products").select("id").eq("handle", base).maybeSingle();
      const { data: made, error } = await db.from("products").insert({ title: f.product, handle: clash ? `${base}-${Date.now().toString(36).slice(-4)}` : base, status: "draft", price: s0.price, compare_at_price: s0.mrp, category_id: cats?.find((c) => c.name.toLowerCase() === f.collection.trim().toLowerCase())?.id ?? null, option_name: "Size", description: "", product_type: "", tags: [] }).select("id").single();
      if (error) throw new Error(error.message);
      check(await db.from("product_variants").insert(f.sizes.map((z, position) => ({ product_id: made.id, title: z.size, sku: z.sku || null, price: z.price === s0.price ? null : z.price, compare_at_price: z.mrp === s0.mrp ? null : z.mrp, stock: z.stock, position }))));
    }
    (await import("@/lib/remember.server")).forget("catalog:");
    await (await import("./guard.server")).logStaff(context as never, "Imported an Excel sheet", `${now.length} sizes changed, ${data.fresh.length} new products`);
    return { changed: now.length, made: data.fresh.length };
  });

export const adminAdjustStock = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ variantId: uuid, set: z.number().int().min(0).max(100000).optional(), delta: z.number().int().min(-100000).max(100000).optional(), reason: z.string().max(120).default("Manual count") }).parse(d))
  .handler(async ({ data, context }) => {
    const { me, db } = await guard(context, "products");
    let delta = data.delta ?? 0;
    if (data.set !== undefined) {
      const { data: v } = await db.from("product_variants").select("stock").eq("id", data.variantId).single();
      delta = data.set - (v?.stock ?? 0);
    }
    if (delta === 0) return { stock: data.set ?? null };
    const { data: stock, error } = await db.rpc("adjust_stock", { _variant_id: data.variantId, _delta: delta, _reason: data.reason, _actor: me.email });
    if (error) throw new Error(error.message);
    (await import("@/lib/remember.server")).forget("catalog:");
    return { stock };
  });

export const adminStockHistory = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ variantId: uuid }).parse(d))
  .handler(async ({ data, context }) => {
    const { db } = await guard(context);
    const { data: rows } = await db.from("inventory_adjustments").select("*").eq("variant_id", data.variantId).order("created_at", { ascending: false }).limit(50);
    return rows ?? [];
  });

// ---------- Gift cards ----------
export const adminListGiftCards = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { db } = await guard(context);
    const { data } = await db.from("gift_cards").select("*").order("created_at", { ascending: false });
    return data ?? [];
  });

export const adminSaveGiftCard = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({
    id: uuid.optional(), code: z.string().trim().max(40).optional(), value: z.number().min(1).max(1_000_000).optional(),
    balance: z.number().min(0).optional(), customer_email: z.string().email().nullable().optional().or(z.literal("")),
    note: z.string().max(300).default(""), expires_at: z.string().nullable().optional(), active: z.boolean().default(true),
  }).parse(d))
  .handler(async ({ data, context }) => {
    const { db } = await guard(context, "products");
    const common = { customer_email: data.customer_email || null, note: data.note, expires_at: data.expires_at || null, active: data.active };
    if (data.id) {
      await db.from("gift_cards").update({ ...common, ...(data.balance !== undefined ? { balance: data.balance } : {}) }).eq("id", data.id);
      return { ok: true };
    }
    if (!data.value) throw new Error("Enter the gift card value");
    if (data.code && data.code.length < 16) throw new Error("Custom gift card codes must be at least 16 characters so they can't be guessed");
    const code = (data.code || `ZKGIFT-${crypto.randomUUID().replace(/-/g, "")}`).toUpperCase();
    const { error } = await db.from("gift_cards").insert({ ...common, code, initial_value: data.value, balance: data.value });
    if (error) throw new Error(error.message.includes("unique") ? "That code already exists" : error.message);
    (await import("@/lib/remember.server")).forget("catalog:");
    await (await import("./guard.server")).logStaff(context as never, "Made or changed a gift card", data.value ? `₹${data.value}` : "");
    const mail = data.customer_email ? await (await import("@/lib/email.server")).sendGiftCardEmail({ to: data.customer_email, code, value: data.value, expires: data.expires_at || null }) : null;
    return { ok: true, code, mail };
  });

// ---------- Size chart + Complete the Fit ----------
export const adminSaveProductExtras = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({
    id: uuid,
    paired_product_ids: z.array(uuid).max(8),
    bundle_discount_percent: z.number().min(0).max(90).nullable().optional(),
    size_chart: sizeChartInput.nullable().optional(),
  }).parse(d))
  .handler(async ({ data, context }) => {
    const { db } = await guard(context, "products");
    const paired = [...new Set(data.paired_product_ids.filter((x) => x !== data.id))];
    const { data: before } = await db.from("products").select("paired_product_ids").eq("id", data.id).maybeSingle();
    const { error } = await db.from("products").update({ ...(data.size_chart !== undefined ? { size_chart: data.size_chart } : {}), paired_product_ids: paired, bundle_discount_percent: data.bundle_discount_percent ?? null }).eq("id", data.id);
    if (error) throw new Error(error.message);
    // Auto-connect: whole fit links to each other (tee ⇄ jeans ⇄ cap). Removed pieces unlink both ways.
    const removed = (before?.paired_product_ids ?? []).filter((x) => !paired.includes(x));
    const touched = [...new Set([...paired, ...removed])];
    if (touched.length) {
      const { data: rows } = await db.from("products").select("id, paired_product_ids").in("id", touched);
      for (const r of rows ?? []) {
        const cur = new Set(r.paired_product_ids ?? []);
        if (paired.includes(r.id)) { cur.add(data.id); paired.forEach((x) => x !== r.id && cur.add(x)); }
        else cur.delete(data.id);
        const next = [...cur].filter((x) => x !== r.id).slice(0, 8);
        await db.from("products").update({ paired_product_ids: next }).eq("id", r.id);
      }
    }
    (await import("@/lib/remember.server")).forget("catalog:");
    return { ok: true };
  });
