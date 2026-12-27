import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { AREAS } from "@/lib/blocks";
import { adminGetBlocks, adminLiftBlock, adminSetBlock } from "@/lib/blocks.functions";
import { Card, Field, btn, btnDanger, btnGhost, dateTime, inputCls, useAction, useCanRestrictAccounts } from "@/components/admin/ui";

type What = "social" | "store" | "affiliate" | "device";
const TIMES = [["1", "1 day"], ["3", "3 days"], ["7", "7 days"], ["30", "30 days"], ["90", "90 days"], ["date", "Until a date"], ["", "Permanent"]] as const;
const KEYS = ["admin-blocks", "admin-account-status"];

/** Admin → Customers → one person: stop Social, Store or Affiliate for a while or for good, with a message they will read. */
export function BlocksCard({ userId }: { userId: string }) {
  const q = useQuery({ queryKey: ["admin-blocks", userId], queryFn: () => adminGetBlocks({ data: { userId } }) });
  const can = useCanRestrictAccounts();
  const { busy, run } = useAction();
  const [open, setOpen] = useState<What | null>(null);
  const [time, setTime] = useState("7");
  const [date, setDate] = useState("");
  const [reason, setReason] = useState("");
  if (!q.data) return <Card title="Block or suspend"><Loader2 className="h-4 w-4 animate-spin" /></Card>;
  const { blocks, devices, isOwner, ready } = q.data;
  const rows: Array<{ key: What; label: string; hint: string }> = [...AREAS, ...(isOwner ? [{ key: "device" as const, label: "Full ban: account and device", hint: `Serious cases only. The website does not open for them any more, only the ban page, whatever account is used. ${devices.length ? `Known: ${devices.length}, last ${devices[0]!.label} ${dateTime(devices[0]!.seenAt)}.` : "No device known yet."} A new browser or cleared cookies can get around it.` }] : [])];

  const until = () => (time === "" ? null : time === "date" ? new Date(`${date}:00+05:30`).toISOString() : new Date(Date.now() + Number(time) * 864e5).toISOString());
  const save = (e: React.FormEvent) => {
    e.preventDefault();
    if (!open) return;
    void run(`set-${open}`, () => adminSetBlock({ data: { userId, area: open, until: until(), reason } }), "Blocked. They have been told.", KEYS).then(() => { setOpen(null); setReason(""); });
  };

  return (
    <Card title="Block or suspend">
      {!ready && <p className="mb-3 text-sm text-destructive">This works after the database update (safety.sql).</p>}
      <ul className="divide-y divide-border">
        {rows.map((r) => {
          const b = blocks.find((x) => x.area === r.key);
          return (
            <li key={r.key} className="py-3" data-area={r.key}>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-semibold">{r.label}: <span className={b ? "text-destructive" : "font-normal text-muted-foreground"}>{b ? (b.until ? `suspended until ${dateTime(b.until)}` : "blocked permanently") : "open"}</span></p>
                  <p className="mt-0.5 text-xs leading-5 text-muted-foreground">{b ? `Message: ${b.reason} (by ${b.actor})` : r.hint}</p>
                </div>
                {can && ready && (b
                  ? <button type="button" className={btnGhost} disabled={!!busy} onClick={() => void run(`lift-${r.key}`, () => adminLiftBlock({ data: { userId, area: r.key } }), "Open again. They have been told.", KEYS)}>Remove</button>
                  : <button type="button" className={btnGhost} disabled={!!busy} aria-expanded={open === r.key} onClick={() => setOpen(open === r.key ? null : r.key)}>{open === r.key ? "Close" : "Block"}</button>)}
              </div>
              {open === r.key && !b && (
                <form onSubmit={save} className="mt-3 space-y-3 rounded-lg bg-muted/50 p-3">
                  <Field label="How long"><select value={time} onChange={(e) => setTime(e.target.value)} className={inputCls}>{TIMES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Field>
                  {time === "date" && <Field label="Until (India time)"><input type="datetime-local" required value={date} onChange={(e) => setDate(e.target.value)} className={inputCls} /></Field>}
                  <Field label="Message for this person"><textarea required minLength={3} maxLength={300} rows={3} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Why? They will read this." className={inputCls} /></Field>
                  <button className={time === "" || r.key === "device" ? btnDanger : btn} disabled={!!busy}>{busy && <Loader2 className="h-4 w-4 animate-spin" />} {r.key === "device" ? "Ban account and device" : time === "" ? `Ban from ${r.label} permanently` : `Suspend from ${r.label}`}</button>
                </form>
              )}
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
