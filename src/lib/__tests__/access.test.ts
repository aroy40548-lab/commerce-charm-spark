import { beforeEach, describe, expect, it, vi } from "vitest";

// Runs the real server code against a small pretend database.
type Row = Record<string, unknown>;
type Call = (a: { data: unknown; context: unknown }) => Promise<unknown>;
const h = vi.hoisted(() => ({ tables: {} as Record<string, Array<Record<string, unknown>>>, turn: true, cookie: undefined as string | undefined }));

vi.mock("@tanstack/react-start", () => {
  const fn = () => { const o = { middleware: () => o, inputValidator: () => o, handler: (rpc: Call, real?: Call) => Object.assign((x: Parameters<Call>[0]) => (real ?? rpc)(x), { __executeServer: real ?? rpc }), server: () => o }; return o; };
  return { createServerFn: fn, createMiddleware: fn };
});
vi.mock("@tanstack/react-start/server", () => ({ getRequest: () => null, getRequestHeader: () => null, getCookie: () => h.cookie, setCookie: (_n: string, v: string) => { h.cookie = v; } }));
vi.mock("@/integrations/supabase/client.server", () => {
  const like = (v: unknown, p: string) => new RegExp(`^${p.replace(/\\(.)|([%_])|([.*+?^${}()|[\]])/g, (_m, esc, w, re) => (esc ? `\\${esc === "_" || esc === "%" ? "x" + esc.charCodeAt(0).toString(16) : esc}` : w ? (w === "%" ? ".*" : ".") : `\\${re}`))}$`, "i").test(String(v ?? ""));
  const from = (name: string) => {
    const tests: Array<(r: Row) => boolean> = [];
    let write: ((rows: Row[]) => void) | null = null;
    const rows = () => (h.tables[name] ??= []);
    const run = () => {
      const hit = rows().filter((r) => tests.every((t) => t(r)));
      write?.(hit);
      return hit.map((r) => ({ ...r, staff_roles: (h.tables["staff_roles"] ?? []).find((x) => x["id"] === r["role_id"]) ?? null }));
    };
    const one = async () => { const r = run(); return r.length > 1 ? { data: null, error: { message: "many" } } : { data: r[0] ?? null, error: null }; };
    const q = {
      select: () => q, limit: () => q, order: () => q,
      eq: (k: string, v: unknown) => { tests.push((r) => r[k] === v); return q; },
      neq: (k: string, v: unknown) => { tests.push((r) => r[k] !== v); return q; },
      is: (k: string, v: unknown) => { tests.push((r) => (r[k] ?? null) === v); return q; },
      ilike: (k: string, v: string) => { tests.push((r) => like(r[k], v)); return q; },
      insert: (r: Row) => { rows().push(r); return q; },
      update: (v: Row) => { write = (x) => x.forEach((r) => Object.assign(r, v)); return q; },
      upsert: (v: Row) => { const r = rows().find((x) => x["id"] === v["id"]); if (r) Object.assign(r, v); else rows().push(v); tests.push(() => false); return q; },
      delete: () => { write = (x) => { h.tables[name] = rows().filter((r) => !x.includes(r)); }; return q; },
      maybeSingle: one, single: one,
      then: (ok: (v: unknown) => unknown) => Promise.resolve({ data: run(), error: null }).then(ok),
    };
    return q;
  };
  return { supabaseAdmin: { from, rpc: async () => ({ data: h.turn, error: null }), storage: { from: () => ({ createSignedUrls: async () => ({ data: [] }) }) } } };
});

const as = (userId: string, email: string) => ({ userId, claims: { email, amr: [{ method: "otp" }] } });
/** The server half of a function file, the way the build splits it. */
async function call(file: string, name: string, args: Parameters<Call>[0]) {
  const path = `${file}?tss-serverfn-split`;
  return ((await import(/* @vite-ignore */ path)) as Record<string, Call>)[`${name}_createServerFn_handler`]!(args);
}
const helper = as("u-helper", "helper@x.com"), owner = as("u-owner", "owner@x.com");
const all = ["orders", "products", "customers", "discounts", "marketing", "reviews", "community", "content", "settings", "staff"];

beforeEach(() => {
  h.turn = true; h.cookie = undefined;
  h.tables = {
    user_roles: [{ id: "1", user_id: "u-owner", role: "admin" }],
    staff_roles: [{ id: "r-small", name: "Helper", permissions: ["staff", "orders"] }, { id: "r-big", name: "Manager", permissions: all }, { id: "r-orders", name: "Packer", permissions: ["orders"] }],
    staff_members: [{ id: "m-helper", user_id: "u-helper", email: "helper@x.com", role_id: "r-small", active: true }, { id: "m-boss", user_id: "u-boss", email: "boss@x.com", role_id: "r-big", active: true }, { id: "m-new", user_id: null, email: "roy@outlook.com", role_id: "r-big", active: true }],
    profiles: [{ id: "u-1", username: "axb", account_status: "active" }, { id: "u-team", username: "zankyo_team", account_status: "active" }],
  };
});

describe("who gets into the admin panel", () => {
  it("an invite opens only for exactly that email", async () => {
    const { loadStaff } = await import("@/lib/admin/guard.server");
    expect(await loadStaff(as("u-bad", "r_y@outlook.com"))).toBeNull();
    expect(await loadStaff(as("u-bad", "%@outlook.com"))).toBeNull();
    expect((await loadStaff(as("u-roy", "roy@outlook.com")))?.roleName).toBe("Manager");
  });
  it("a customer has no access", async () => {
    await expect(call("/src/lib/admin/settings.functions.ts", "adminSaveRole", { data: { name: "x", description: "", permissions: all }, context: as("u-1", "a@x.com") })).rejects.toThrow(/access/);
  });
});

describe("staff can't give themselves or friends more access", () => {
  const run = async (name: string, data: unknown, context: unknown = helper) => call("/src/lib/admin/settings.functions.ts", name, { data, context });
  it("own role can't grow", async () => {
    await expect(run("adminSaveRole", { id: "r-small", name: "Helper", description: "", permissions: all })).rejects.toThrow(/more access/);
    expect(h.tables["staff_roles"]![0]!["permissions"]).toEqual(["staff", "orders"]);
  });
  it("no bigger role for others, no touching a bigger member or role", async () => {
    await expect(run("adminInviteStaff", { email: "friend@x.com", name: "", role_id: "r-big" })).rejects.toThrow(/more access/);
    await expect(run("adminUpdateStaff", { id: "m-boss", remove: true })).rejects.toThrow(/more access/);
    await expect(run("adminDeleteRole", { id: "r-big" })).rejects.toThrow(/more access/);
    expect(h.tables["staff_members"]).toHaveLength(3);
  });
  it("normal work still goes: same or smaller roles, and the owner may do all", async () => {
    await run("adminSaveRole", { id: "r-orders", name: "Packer 2", description: "", permissions: ["orders"] });
    expect(h.tables["staff_roles"]![2]!["name"]).toBe("Packer 2");
    await run("adminSaveRole", { id: "r-small", name: "Helper", description: "", permissions: all }, owner);
    expect(h.tables["staff_roles"]![0]!["permissions"]).toHaveLength(10);
    await run("adminUpdateStaff", { id: "m-boss", remove: true }, owner);
    expect(h.tables["staff_members"]).toHaveLength(2);
  });
});

describe("usernames", () => {
  const save = async (username: string, context: unknown) => call("/src/lib/profile.functions.ts", "saveMyProfile", { data: { fullName: "Some One", username, bio: "" }, context });
  it("a_b is free although axb exists", async () => { await expect(save("a_b", as("u-2", "b@x.com"))).resolves.toBeTruthy(); });
  it("nobody can look like the store, the team and the present owner of the name can", async () => {
    await expect(save("zankyo_official", as("u-2", "b@x.com"))).rejects.toThrow(/taken/);
    await expect(save("zankyo_team", as("u-team", "t@x.com"))).resolves.toBeTruthy();
    await expect(save("zankyo_help", owner)).resolves.toBeTruthy();
  });
});

describe("limits", () => {
  it("stops after the allowed number, and when the database says so", async () => {
    const { takeTurn } = await import("@/lib/turns.server");
    const r = []; for (let i = 0; i < 4; i++) r.push(await takeTurn("t", "me", 3, 60));
    expect(r).toEqual([true, true, true, false]);
    h.turn = false;
    expect(await takeTurn("t", "other", 3, 60)).toBe(false);
  });
});
