import { getRequestHeader } from "@tanstack/react-start/server";
import { cleanContent, type StoreContent } from "./storeContent";

export const PREVIEW_COOKIE = "zk_preview";
export type Version = "live" | "test";

/** The test store is shown to browsers that opened /test100. */
export function requestedVersion(): Version {
  return /(?:^|;\s*)zk_preview=test(?:;|$)/.test(getRequestHeader("cookie") ?? "") ? "test" : "live";
}

/** Browsers that opened /main (or the test store) get past the launch page. */
export function hasMainPass(): boolean {
  return /(?:^|;\s*)(zk_main=1|zk_preview=test)(?:;|$)/.test(getRequestHeader("cookie") ?? "");
}

/** Falls back to the original design if the table isn't there yet or the database is slow to answer. */
export async function loadVersion(v: Version): Promise<{ data: StoreContent; products: string[] }> {
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin.from("store_content").select("data, test_product_ids").eq("id", v).maybeSingle();
    if (error || !data) return { data: {}, products: [] };
    return { data: cleanContent(data.data), products: data.test_product_ids ?? [] };
  } catch {
    return { data: {}, products: [] };
  }
}

/** The live texts. A failed read throws, so a short database hiccup never puts the original texts back for everybody. */
export async function liveContent(): Promise<StoreContent> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin.from("store_content").select("data").eq("id", "live").maybeSingle();
  if (error && /store_content|schema cache|does not exist/i.test(error.message)) return {};
  if (error) throw new Error(error.message);
  return cleanContent(data?.data);
}

/** Draft products that are visible in the test store. Always empty for normal shoppers. */
export async function testProductIds() {
  return requestedVersion() === "test" ? (await loadVersion("test")).products : [];
}
