import { supabaseAdmin as db } from "@/integrations/supabase/client.server";
import { dropOpensFor, type DropAccess, type GatedDrop } from "./membership";

/** Pieces that belong to a drop which isn't open for everyone yet, or only for the Vault. A piece that was already out in another drop stays on sale. */
async function gated(): Promise<Array<GatedDrop & { product_handle: string }>> {
  const { remember } = await import("./remember.server");
  const all = await remember("drops:gate", 15_000, async () => {
    const { data, error } = await db.from("drops").select("product_handle, drop_at, vip_only").eq("active", true).not("product_handle", "is", null);
    if (error) throw new Error("Couldn't check the drops. Please try again.");
    return data as Array<GatedDrop & { product_handle: string }>;
  });
  const now = Date.now(), out = new Set(all.filter((d) => !d.vip_only && Date.parse(d.drop_at) <= now).map((d) => d.product_handle));
  return all.filter((d) => !out.has(d.product_handle));
}

async function accessOf(userId: string | null | undefined): Promise<DropAccess | null> {
  if (!userId) return null;
  const { activeMembership, loadProgram } = await import("./membership.server");
  const [m, program] = await Promise.all([activeMembership(userId), loadProgram()]);
  return m ? { earlyHours: program.earlyAccess ? m.tier.earlyDropHours : 0, vault: m.tier.vaultAccess } : null;
}

/** Handles this person can't see or buy now, with the moment they open (null = only for the Vault). Without a person: what everybody has to wait for. */
export async function closedDrops(userId?: string | null) {
  const list = await gated(), closed = new Map<string, string | null>();
  if (!list.length) return closed;
  const access = await accessOf(userId), open = new Set<string>();
  for (const d of list) {
    const at = dropOpensFor(d, access);
    if (at && Date.parse(at) <= Date.now()) { open.add(d.product_handle); continue; }
    const had = closed.get(d.product_handle);
    if (!closed.has(d.product_handle) || (at && (!had || at < had))) closed.set(d.product_handle, at);
  }
  for (const h of open) closed.delete(h);
  return closed;
}

/** What a member may already see while everybody else still waits. */
export async function openEarly(userId: string) {
  const everyone = await closedDrops();
  if (!everyone.size) return [];
  const mine = await closedDrops(userId);
  return [...everyone.keys()].filter((h) => !mine.has(h));
}
