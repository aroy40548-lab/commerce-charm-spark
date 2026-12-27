import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Pencil, Plus } from "lucide-react";
import { toast } from "sonner";
import {
  adminCancelMembership, adminGetMembership, adminGrantMembership, adminListMembers, adminSaveTier, adminUpdateMembershipSettings,
} from "@/lib/admin/membership.functions";
import { BADGES, daysUntil, durationLabel, tryOnMode, type MemberBadge as Badge, type TryOnMode } from "@/lib/membership";
import { MemberBadge } from "@/components/club/MemberBadge";
import { Card, Empty, Field, PageHeader, ReadOnlyNote, Spinner, Stat, Tabs, Toggle, btn, btnDanger, btnGhost, dateOnly, inputCls, inr, useCanEdit } from "@/components/admin/ui";

export const Route = createFileRoute("/admin/membership")({ component: AdminMembership });

// Schedule times are entered and shown in India time (IST, UTC+5:30), whatever the device's clock says.
const IST = 5.5 * 3_600_000;
const toIstInput = (iso: string | null) => (iso ? new Date(Date.parse(iso) + IST).toISOString().slice(0, 16) : "");
const fromIstInput = (v: string) => (v ? new Date(Date.parse(`${v}:00Z`) - IST).toISOString() : null);

const STATUS: Record<string, { label: string; dot: string; hint: string }> = {
  live: { label: "Live now", dot: "bg-green-500", hint: "Passes are on sale and promos are showing." },
  scheduled: { label: "Scheduled", dot: "bg-yellow-400", hint: "Sales start automatically at the start time." },
  paused: { label: "Paused", dot: "bg-red-500", hint: "No new passes are sold. Existing members keep their perks until their pass ends." },
  ended: { label: "Ended", dot: "bg-red-500", hint: "The scheduled window is over. Clear or move the end time to sell again." },
};

function AdminMembership() {
  const can = useCanEdit("marketing");
  const q = useQuery({ queryKey: ["admin-membership"], queryFn: () => adminGetMembership() });
  const [tab, setTab] = useState<"program" | "tiers" | "members">("program");
  if (!q.data) return <Spinner />;
  const st = STATUS[q.data.status] ?? STATUS["paused"]!;
  return (
    <div>
      <PageHeader title="Membership" subtitle="ZANKYO Club passes: prices, perks, schedule and members." />
      {!can && <ReadOnlyNote section="marketing" />}
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Status" value={<span className="flex items-center gap-2"><span className={`h-2.5 w-2.5 rounded-full ${st.dot}`} />{st.label}</span>} />
        <Stat label="Active members" value={q.data.stats.activeMembers} />
        <Stat label="Pass sales this month" value={inr(q.data.stats.revenueThisMonth)} />
        <Stat label="Customer savings (all time)" value={inr(q.data.stats.totalSavings)} />
      </div>
      <Tabs value={tab} onChange={setTab} options={[["program", "Switch & schedule"], ["tiers", "Tiers & perks"], ["members", "Members"]]} />
      <div className="mt-4">
        {tab === "program" && <ProgramCard data={q.data} can={can} hint={st.hint} />}
        {tab === "tiers" && <TiersCard tiers={q.data.tiers} can={can} />}
        {tab === "members" && <MembersCard tiers={q.data.tiers} can={can} />}
      </div>
    </div>
  );
}

type Data = Awaited<ReturnType<typeof adminGetMembership>>;

function ProgramCard({ data, can, hint }: { data: Data; can: boolean; hint: string }) {
  const qc = useQueryClient();
  const [v, setV] = useState({ ...data.settings, start: toIstInput(data.settings.start), end: toIstInput(data.settings.end), tryonFreeUntil: toIstInput(data.settings.tryonFreeUntil) });
  const [busy, setBusy] = useState(false);
  useEffect(() => setV({ ...data.settings, start: toIstInput(data.settings.start), end: toIstInput(data.settings.end), tryonFreeUntil: toIstInput(data.settings.tryonFreeUntil) }), [data.settings]);
  const save = async () => {
    setBusy(true);
    try {
      await adminUpdateMembershipSettings({ data: { ...v, start: fromIstInput(v.start), end: fromIstInput(v.end), tryonFreeUntil: fromIstInput(v.tryonFreeUntil) } });
      toast.success("Saved");
      qc.invalidateQueries({ queryKey: ["admin-membership"] });
      qc.invalidateQueries({ queryKey: ["club-program"] });
    } catch (e) { toast.error(e instanceof Error ? e.message : "Couldn't save"); } finally { setBusy(false); }
  };
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card title="Master switch">
        <Toggle checked={v.enabled} disabled={!can} onChange={(x) => setV({ ...v, enabled: x })} label="Sell ZANKYO Club passes on the website" />
        <p className="mt-2 text-xs text-muted-foreground">{hint}</p>
      </Card>
      <Card title="Schedule (India time)">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Start" hint="Leave empty to start now"><input type="datetime-local" disabled={!can} value={v.start} onChange={(e) => setV({ ...v, start: e.target.value })} className={inputCls} /></Field>
          <Field label="End" hint="Shows a countdown in the top bar"><input type="datetime-local" disabled={!can} value={v.end} onChange={(e) => setV({ ...v, end: e.target.value })} className={inputCls} /></Field>
        </div>
        {can && (v.start || v.end) && <button type="button" className="mt-2 text-xs underline" onClick={() => setV({ ...v, start: "", end: "" })}>Clear schedule</button>}
      </Card>
      <Card title="Perk switches" className="lg:col-span-2">
        <div className="grid gap-3 sm:grid-cols-2">
          <Toggle checked={v.freeShipping} disabled={!can} onChange={(x) => setV({ ...v, freeShipping: x })} label="Free standard shipping for members" />
          <Toggle checked={v.earlyAccess} disabled={!can} onChange={(x) => setV({ ...v, earlyAccess: x })} label="Early drop access for members" />
        </div>
      </Card>
      <TryOnAccessCard v={v} setV={setV} can={can} />
      {can && <div className="lg:col-span-2"><button className={btn} disabled={busy} onClick={save}>{busy ? "Saving…" : "Save"}</button></div>}
    </div>
  );
}

type TryOnForm = { tryonMembersOnly: boolean; tryonFreeUntil: string; tryonLockModal: boolean };

const TRYON_STATUS: Record<TryOnMode, { dot: string; text: (until: string | null) => string }> = {
  public: { dot: "bg-green-500", text: () => "Free public access active (no end date)" },
  public_until: { dot: "bg-green-500", text: (u) => `Free public access active (ends in ${daysUntil(u!)} ${daysUntil(u!) === 1 ? "day" : "days"})` },
  members: { dot: "bg-yellow-400", text: () => "Members only (set by hand)" },
  members_auto: { dot: "bg-yellow-400", text: () => "Members only (free period ended automatically)" },
};

/** Add whole months to an IST "YYYY-MM-DDTHH:mm" value; starts from now if empty or already past. */
function addMonthsIst(v: string, months: number) {
  const nowIst = new Date(Date.now() + IST).toISOString().slice(0, 16);
  const base = v && v > nowIst ? v : nowIst;
  const d = new Date(`${base}:00Z`);
  const day = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + months);
  const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  d.setUTCDate(Math.min(day, last));
  return d.toISOString().slice(0, 16);
}

function TryOnAccessCard<T extends TryOnForm>({ v, setV, can }: { v: T; setV: (v: T) => void; can: boolean }) {
  const mode = tryOnMode({ membersOnly: v.tryonMembersOnly, freeUntil: fromIstInput(v.tryonFreeUntil) });
  const st = TRYON_STATUS[mode];
  const auto = !!v.tryonFreeUntil;
  return (
    <Card title="AI try-on access (Decart)" className="lg:col-span-2">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Current mode">
          <select
            disabled={!can} value={v.tryonMembersOnly ? "members" : "public"} className={inputCls}
            onChange={(e) => setV({ ...v, tryonMembersOnly: e.target.value === "members" })}
          >
            <option value="public">Public (free for all)</option>
            <option value="members">Members only</option>
          </select>
        </Field>
        <div className="space-y-2">
          <Toggle
            checked={auto} disabled={!can || v.tryonMembersOnly} label="Auto-switch to members only"
            onChange={(x) => setV({ ...v, tryonFreeUntil: x ? addMonthsIst("", 12) : "" })}
          />
          {auto && !v.tryonMembersOnly && (
            <>
              <Field label="Free until (India time)" hint="After this moment try-on becomes members only by itself">
                <input type="datetime-local" disabled={!can} value={v.tryonFreeUntil} onChange={(e) => setV({ ...v, tryonFreeUntil: e.target.value })} className={inputCls} />
              </Field>
              {can && (
                <div className="flex flex-wrap gap-2">
                  <button type="button" className={btnGhost} onClick={() => setV({ ...v, tryonFreeUntil: addMonthsIst(v.tryonFreeUntil, 1) })}>Extend 1 month</button>
                  <button type="button" className={btnGhost} onClick={() => setV({ ...v, tryonFreeUntil: addMonthsIst(v.tryonFreeUntil, 3) })}>Extend 3 months</button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
      <p className="mt-4 flex items-center gap-2 rounded-lg bg-muted px-3 py-2 text-sm">
        <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${st.dot}`} />
        <span><span className="font-medium">Status:</span> {st.text(fromIstInput(v.tryonFreeUntil))}</span>
      </p>
      <div className="mt-4 border-t border-border pt-4">
        <p className="mb-2 text-sm font-medium">For non-members once it's members only</p>
        <Toggle checked={v.tryonLockModal} disabled={!can} onChange={(x) => setV({ ...v, tryonLockModal: x })} label="Show the Club upgrade popup when they tap Try-On" />
        <p className="mt-2 text-xs text-muted-foreground">
          {v.tryonLockModal ? "Non-members still see the Try-On button; tapping it opens the \"Club exclusive\" popup." : "Non-members won't see a Try-On button at all."}
          {" "}Members (any pass) always get the live try-on. The Decart script never loads for locked shoppers, so it costs nothing for them.
        </p>
      </div>
    </Card>
  );
}

type Tier = Data["tiers"][number];
const blank = (n: number): Omit<Tier, "id" | "created_at" | "members"> & { id?: string } => ({
  slug: "", name: "", badge: "silver", price: 99, duration_days: 30, discount_per_item: 150, monthly_pieces: 3, affiliate_rate: null,
  early_drop_hours: 0, feed_boost: 1, free_shipping: true, vault_access: false, is_active: true, sort_order: n,
});

function TiersCard({ tiers, can }: { tiers: Tier[]; can: boolean }) {
  const [edit, setEdit] = useState<ReturnType<typeof blank> | null>(null);
  return (
    <div className="space-y-4">
      {edit && <TierForm value={edit} onClose={() => setEdit(null)} />}
      <Card title="Tiers" action={can && <button className={btnGhost} onClick={() => setEdit(blank(tiers.length + 1))}><Plus className="h-4 w-4" /> New tier</button>}>
        {!tiers.length ? <Empty>No tiers yet.</Empty> : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-sm">
              <thead className="text-left text-xs text-muted-foreground">
                <tr><th className="py-2">Tier</th><th>Price</th><th>Length</th><th>Off per item</th><th>Commission</th><th>Early drops</th><th>Feed</th><th>Vault</th><th>Members</th><th /></tr>
              </thead>
              <tbody>
                {tiers.map((t) => (
                  <tr key={t.id} className={`border-t border-border ${t.is_active ? "" : "opacity-50"}`}>
                    <td className="py-2.5"><span className="flex items-center gap-1.5 font-medium"><MemberBadge badge={t.badge as Badge} />{t.name}</span>{!t.is_active && <span className="text-xs">Paused</span>}</td>
                    <td>{inr(t.price)}</td>
                    <td>{durationLabel(t.duration_days)}</td>
                    <td>{inr(t.discount_per_item)}{t.monthly_pieces ? ` on ${t.monthly_pieces} a month` : ""}</td>
                    <td>{t.affiliate_rate == null ? "Standard" : `${t.affiliate_rate}%`}</td>
                    <td>{t.early_drop_hours ? `${t.early_drop_hours}h` : "—"}</td>
                    <td>{t.feed_boost}×</td>
                    <td>{t.vault_access ? "Yes" : "—"}</td>
                    <td>{t.members}</td>
                    <td className="text-right">{can && <button aria-label={`Edit ${t.name}`} className="grid h-9 w-9 place-items-center rounded-lg border border-border" onClick={() => setEdit(t)}><Pencil className="h-4 w-4" /></button>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="mt-3 text-xs text-muted-foreground">Price changes apply to new passes only. Discount and perk changes apply to everyone on that tier straight away.</p>
      </Card>
    </div>
  );
}

function TierForm({ value, onClose }: { value: ReturnType<typeof blank>; onClose: () => void }) {
  const qc = useQueryClient();
  const [v, setV] = useState(value);
  const [busy, setBusy] = useState(false);
  const num = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement>) => setV({ ...v, [k]: e.target.value === "" ? 0 : Number(e.target.value) });
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const { id, slug, name, badge, price, duration_days, discount_per_item, monthly_pieces, affiliate_rate, early_drop_hours, feed_boost, free_shipping, vault_access, is_active, sort_order } = v;
      await adminSaveTier({ data: { ...(id ? { id } : {}), slug, name, badge: badge as Badge, price, duration_days, discount_per_item, monthly_pieces, affiliate_rate, early_drop_hours, feed_boost, free_shipping, vault_access, is_active, sort_order } });
      toast.success("Tier saved");
      qc.invalidateQueries({ queryKey: ["admin-membership"] });
      qc.invalidateQueries({ queryKey: ["club-program"] });
      onClose();
    } catch (err) { toast.error(err instanceof Error ? err.message : "Couldn't save"); } finally { setBusy(false); }
  };
  return (
    <Card title={v.id ? `Edit ${value.name}` : "New tier"}>
      <form onSubmit={save} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Field label="Name"><input required maxLength={40} value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} className={inputCls} /></Field>
        <Field label="Short id" hint="e.g. gold — can't be shared"><input required value={v.slug} onChange={(e) => setV({ ...v, slug: e.target.value.toLowerCase() })} className={inputCls} /></Field>
        <Field label="Badge">
          <select value={v.badge} onChange={(e) => setV({ ...v, badge: e.target.value })} className={inputCls}>
            {BADGES.map((b) => <option key={b.value} value={b.value}>{b.label}</option>)}
          </select>
        </Field>
        <Field label="Order on the site"><input type="number" min={0} max={100} value={v.sort_order} onChange={num("sort_order")} className={inputCls} /></Field>
        <Field label="Price (₹)"><input type="number" min={0} step="1" required value={v.price} onChange={num("price")} className={inputCls} /></Field>
        <Field label="Length (days)" hint="30 = 1 month"><input type="number" min={1} max={3650} required value={v.duration_days} onChange={num("duration_days")} className={inputCls} /></Field>
        <Field label="₹ off every item"><input type="number" min={0} step="1" required value={v.discount_per_item} onChange={num("discount_per_item")} className={inputCls} /></Field>
        <Field label="Pieces a month with the discount" hint="Empty = no limit"><input type="number" min={1} step="1" value={v.monthly_pieces ?? ""} onChange={(e) => setV({ ...v, monthly_pieces: e.target.value === "" ? null : Number(e.target.value) })} className={inputCls} /></Field>
        <Field label="Partner commission %" hint="Empty = standard rate">
          <input type="number" min={0} max={50} step="0.5" value={v.affiliate_rate ?? ""} onChange={(e) => setV({ ...v, affiliate_rate: e.target.value === "" ? null : Number(e.target.value) })} className={inputCls} />
        </Field>
        <Field label="Early drop access (hours)"><input type="number" min={0} max={720} value={v.early_drop_hours} onChange={num("early_drop_hours")} className={inputCls} /></Field>
        <Field label="Reel & post feed boost" hint="1 = normal, 2.5 = top creator"><input type="number" min={1} max={10} step="0.5" value={v.feed_boost} onChange={num("feed_boost")} className={inputCls} /></Field>
        <div className="grid content-start gap-2 sm:col-span-2">
          <Toggle checked={v.free_shipping} onChange={(x) => setV({ ...v, free_shipping: x })} label="Free standard shipping" />
          <Toggle checked={v.vault_access} onChange={(x) => setV({ ...v, vault_access: x })} label="Vault (VIP-only drops)" />
          <Toggle checked={v.is_active} onChange={(x) => setV({ ...v, is_active: x })} label="On sale (off = pause this tier)" />
        </div>
        <div className="flex gap-2 sm:col-span-2 lg:col-span-4">
          <button className={btn} disabled={busy}>{busy ? "Saving…" : "Save tier"}</button>
          <button type="button" className={btnGhost} onClick={onClose}>Cancel</button>
        </div>
      </form>
    </Card>
  );
}

function MembersCard({ tiers, can }: { tiers: Tier[]; can: boolean }) {
  const qc = useQueryClient();
  const [q, setQ] = useState("");
  const [show, setShow] = useState<"active" | "all">("active");
  const list = useQuery({ queryKey: ["admin-members", q, show], queryFn: () => adminListMembers({ data: { q: q || undefined, show } }) });
  const [g, setG] = useState({ who: "", tierId: tiers[0]?.id ?? "", days: "", note: "" });
  const [busy, setBusy] = useState(false);
  const refresh = () => { qc.invalidateQueries({ queryKey: ["admin-members"] }); qc.invalidateQueries({ queryKey: ["admin-membership"] }); };

  const grant = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await adminGrantMembership({ data: { who: g.who, tierId: g.tierId, days: g.days ? Number(g.days) : null, note: g.note || undefined } });
      toast.success("Pass granted"); setG({ ...g, who: "", note: "" }); refresh();
    } catch (err) { toast.error(err instanceof Error ? err.message : "Couldn't grant"); } finally { setBusy(false); }
  };

  return (
    <div className="space-y-4">
      {can && (
        <Card title="Grant or extend a pass">
          <form onSubmit={grant} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <Field label="Customer" hint="Email or @username"><input required value={g.who} onChange={(e) => setG({ ...g, who: e.target.value })} className={inputCls} /></Field>
            <Field label="Tier">
              <select value={g.tierId} onChange={(e) => setG({ ...g, tierId: e.target.value })} className={inputCls}>
                {tiers.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
            </Field>
            <Field label="Days" hint="Empty = tier length"><input type="number" min={1} max={3650} value={g.days} onChange={(e) => setG({ ...g, days: e.target.value })} className={inputCls} /></Field>
            <Field label="Note (optional)"><input maxLength={200} value={g.note} onChange={(e) => setG({ ...g, note: e.target.value })} className={inputCls} /></Field>
            <div className="flex items-end"><button className={btn} disabled={busy || !g.tierId}>{busy ? "Granting…" : "Grant"}</button></div>
          </form>
          <p className="mt-2 text-xs text-muted-foreground">Granting the same tier again adds the days on top of their current pass.</p>
        </Card>
      )}
      <Card title="Members" action={<Tabs value={show} onChange={setShow} options={[["active", "Active"], ["all", "All"]]} />}>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, @username, email or phone" className={`${inputCls} mb-3`} aria-label="Search members" />
        {list.isLoading ? <Spinner /> : !list.data?.length ? <Empty>No members found.</Empty> : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-sm">
              <thead className="text-left text-xs text-muted-foreground">
                <tr><th className="py-2">Customer</th><th>Tier</th><th>Joined</th><th>Expires</th><th>Paid</th><th>Saved</th><th>Status</th><th /></tr>
              </thead>
              <tbody>
                {list.data.map((m) => {
                  const live = m.status === "active" && !!m.expiresAt && Date.parse(m.expiresAt) > Date.now();
                  return (
                    <tr key={m.id} className="border-t border-border">
                      <td className="py-2.5"><span className="block font-medium">{m.name || m.email}</span><span className="text-xs text-muted-foreground">{m.username ? `@${m.username} · ` : ""}{m.email}{m.phone ? ` · ${m.phone}` : ""}</span></td>
                      <td><span className="flex items-center gap-1.5"><MemberBadge badge={m.badge as Badge} className="h-3.5 w-3.5" />{m.tier}</span></td>
                      <td>{m.startsAt ? dateOnly(m.startsAt) : "—"}</td>
                      <td>{m.expiresAt ? dateOnly(m.expiresAt) : "—"}</td>
                      <td>{m.source === "grant" ? <span className="text-xs">Granted{m.grantedBy ? ` by ${m.grantedBy}` : ""}</span> : <>{inr(m.amount)}{m.source === "autopay" && <span className="block text-xs text-muted-foreground">Autopay</span>}</>}</td>
                      <td>{inr(m.saved)}</td>
                      <td className="text-xs">{live ? "Active" : m.status === "active" ? "Expired" : m.status}</td>
                      <td className="text-right">
                        {can && live && (
                          <button className={btnDanger} onClick={async () => {
                            if (!confirm(`Cancel ${m.tier} for ${m.name || m.email}? Their perks and their autopay stop now. Refund any payment in Razorpay separately.`)) return;
                            await adminCancelMembership({ data: { id: m.id } }); toast.success("Pass cancelled"); refresh();
                          }}>Cancel</button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
