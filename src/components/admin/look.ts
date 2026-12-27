import { useSyncExternalStore } from "react";

/** New or old admin look. Chosen the first time, kept on this device, changed from the menu. Both have every tool. */
export type AdminLook = "new" | "old";
const KEY = "zankyo-admin-view", subs = new Set<() => void>();
let picked: AdminLook | null = null;
function read(): AdminLook | null {
  try { const v = localStorage.getItem(KEY); if (v === "new" || v === "old") return v; } catch { /* private mode */ }
  return picked;
}
export function setAdminLook(v: AdminLook) {
  picked = v;
  try { localStorage.setItem(KEY, v); } catch { /* private mode */ }
  subs.forEach((f) => f());
}
export const useAdminLook = () => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, read, () => null);
