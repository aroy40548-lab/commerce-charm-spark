import { useEffect, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { FileSpreadsheet, Loader2, Send } from "lucide-react";
import { ManyBar, manyBtn } from "@/components/admin/ManyBar";
import { PersonalAnnouncement } from "@/components/admin/PersonalAnnouncement";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { adminListCustomers } from "@/lib/admin/customers.functions";
import { Empty, PageHeader, Spinner, Tabs, btnGhost, dateOnly, inputCls, inr, useAction, useCanEdit } from "@/components/admin/ui";

export const Route = createFileRoute("/admin/customers/")({ component: Customers });

const GROUPS = [["all", "Everybody"], ["new", "New this month"], ["repeat", "Bought again"], ["big", "Spent ₹5,000 or more"], ["recent", "Bought in 30 days"], ["sleeping", "Not back for 60 days"], ["none", "Never bought"], ["club", "Club members"], ["affiliates", "Partners"], ["banned", "Banned"]] as const;
type Group = (typeof GROUPS)[number][0];

function Customers() {
  const navigate = useNavigate();
  const [group, setGroup] = useState<Group>("all");
  const [q, setQ] = useState("");
  const [term, setTerm] = useState("");
  const [sort, setSort] = useState<"new" | "spent" | "orders" | "last">("new");
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [write, setWrite] = useState(false);
  const canEdit = useCanEdit("customers");
  const { busy, run } = useAction();
  useEffect(() => { const t = window.setTimeout(() => setTerm(q.trim()), 300); return () => window.clearTimeout(t); }, [q]);
  const res = useQuery({ queryKey: ["admin-customers", group, term, sort], queryFn: () => adminListCustomers({ data: { segment: group, q: term, sort } }), placeholderData: keepPreviousData });
  const d = res.data, rows = d?.rows ?? [], label = GROUPS.find(([g]) => g === group)![1];
  const tick = (ids: string[], on: boolean) => setPicked((c) => { const n = new Set(c); ids.forEach((i) => (on ? n.add(i) : n.delete(i))); return n; });
  const excel = () => run("x", async () => {
    const [all, { makeXlsx }, { save }] = await Promise.all([adminListCustomers({ data: { segment: group, q: term, sort, all: true } }), import("@/lib/export/xlsx"), import("@/lib/export/pdf")]);
    const list = picked.size ? all.rows.filter((r) => picked.has(r.id)) : all.rows;
    save(makeXlsx([{ name: "Customers", head: ["Name", "Username", "Email", "Phone", "Joined", "Orders", "Spent", "Last order", "Club", "Partner", "Banned", "Tags"], widths: [26, 18, 32, 17, 19, 9, 14, 19, 8, 9, 9, 24], money: [6],
      rows: list.map((c) => [c.name, c.username, c.email, c.phone, new Date(c.joined), c.orders, c.spent, c.last ? new Date(c.last) : null, c.club ? "Yes" : "", c.affiliate ? "Yes" : "", c.banned ? "Yes" : "", c.tags.join(", ")]) }]), `ZANKYO customers ${label.replace(/[^\w ]/g, "")}.xlsx`, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
  }, "Excel file saved");
  return (
    <div className={picked.size ? "pb-28" : ""}>
      <PageHeader title="Customers" subtitle={d ? `${label}: ${d.total}` : undefined} action={canEdit && <button type="button" disabled={!!busy || !rows.length} onClick={() => void excel()} className={btnGhost}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileSpreadsheet className="h-4 w-4" />} Excel</button>} />
      <Tabs value={group} onChange={(g) => { setGroup(g); setPicked(new Set()); }} options={GROUPS.map(([g, l]) => [g, d ? `${l} ${d.counts[g]}` : l])} />
      <div className="mb-3 grid gap-2 sm:grid-cols-[minmax(0,1fr)_190px]">
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name, username, email, phone or tag" aria-label="Search customers" className={inputCls} />
        <select aria-label="Sort" value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} className={inputCls}><option value="new">Newest first</option><option value="spent">Most spent</option><option value="orders">Most orders</option><option value="last">Last order first</option></select>
      </div>
      {res.isLoading ? <Spinner /> : res.isError ? <Empty>Couldn't load the customers. Please try again.</Empty> : !rows.length ? <Empty>Nobody in this group.</Empty> : (
        <div className={`overflow-x-auto transition-opacity ${res.isPlaceholderData ? "opacity-50" : ""}`}>
          <table className="w-full text-[15px]">
            <thead className="text-left text-[13px] text-muted-foreground"><tr className="border-b border-border">
              {canEdit && <th className="w-9 px-2"><input type="checkbox" className="h-4 w-4" aria-label="Select all customers" checked={rows.every((r) => picked.has(r.id))} onChange={(e) => tick(rows.map((r) => r.id), e.target.checked)} /></th>}
              <th className="px-2 py-2.5 font-medium">Customer</th><th className="hidden px-2 py-2.5 font-medium md:table-cell">Joined</th><th className="hidden px-2 py-2.5 font-medium sm:table-cell">Last order</th><th className="px-2 py-2.5 font-medium">Orders</th><th className="px-2 py-2.5 text-right font-medium">Spent</th></tr></thead>
            <tbody className="divide-y divide-border">
              {rows.map((c) => (
                <tr key={c.id} onClick={() => void navigate({ to: "/admin/customers/$id", params: { id: c.id } })} className={`cursor-pointer transition-colors hover:bg-muted ${picked.has(c.id) ? "bg-muted" : ""}`}>
                  {canEdit && <td className="px-2" onClick={(e) => e.stopPropagation()}><input type="checkbox" className="h-4 w-4" aria-label={`Select ${c.name || c.email}`} checked={picked.has(c.id)} onChange={(e) => tick([c.id], e.target.checked)} /></td>}
                  <td className="max-w-64 px-2 py-3"><Link to="/admin/customers/$id" params={{ id: c.id }} onClick={(e) => e.stopPropagation()} className="block truncate font-bold">{c.name || c.username || c.email || c.phone || "No name yet"}</Link><span className="block truncate text-[13px] text-muted-foreground">{[c.email || c.phone, c.club && "Club", c.affiliate && "Partner", ...c.tags].filter(Boolean).join(", ")}{c.banned && <b className="text-destructive"> Banned</b>}</span></td>
                  <td className="hidden px-2 py-3 text-muted-foreground md:table-cell">{dateOnly(c.joined)}</td>
                  <td className="hidden px-2 py-3 text-muted-foreground sm:table-cell">{c.last ? dateOnly(c.last) : "None"}</td>
                  <td className="px-2 py-3">{c.orders}</td><td className="px-2 py-3 text-right font-bold tabular-nums">{inr(c.spent)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {d && d.total > rows.length && <p className="mt-3 text-sm text-muted-foreground">The first {rows.length} of {d.total}. Search, or use Excel for all.</p>}
      <ManyBar n={picked.size} what={picked.size === 1 ? "customer" : "customers"} onClear={() => setPicked(new Set())}>
        <button type="button" className={manyBtn} disabled={picked.size > 200} title={picked.size > 200 ? "At most 200 at a time" : undefined} onClick={() => setWrite(true)}><Send className="h-4 w-4" /> Send a message</button>
        <button type="button" className={manyBtn} disabled={!!busy} onClick={() => void excel()}><FileSpreadsheet className="h-4 w-4" /> Excel</button>
      </ManyBar>
      <Dialog open={write} onOpenChange={setWrite}><DialogContent><DialogTitle className="text-xl font-extrabold">Message to {picked.size} customer{picked.size === 1 ? "" : "s"}</DialogTitle><DialogDescription>It shows on their screen and under their bell in ZANKYO.</DialogDescription><PersonalAnnouncement userIds={[...picked]} /></DialogContent></Dialog>
    </div>
  );
}
