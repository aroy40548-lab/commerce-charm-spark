import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { AlertTriangle, CheckCircle2, Loader2 } from "lucide-react";
import { Card, Field, Spinner, Toggle, btn, btnGhost, inputCls, useAction, useCanEdit } from "@/components/admin/ui";
import { adminCheckOfferCode, adminGetAnnouncement, adminSaveAnnouncement } from "@/lib/announcement.functions";
import { announcementStatus, endLabel, isoToIstInput, istInputToIso, type Announcement } from "@/lib/announcement";

const STATUS = {
  live: { dot: "🟢", label: "Live now", cls: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300" },
  expired: { dot: "🟡", label: "Auto-expired", cls: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300" },
  paused: { dot: "🔴", label: "Paused", cls: "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300" },
} as const;

type Form = Omit<Announcement, "endsAt"> & { end: string };
const toForm = ({ endsAt, ...rest }: Announcement): Form => ({ ...rest, end: isoToIstInput(endsAt) });

/** Admin → Settings → Store details: the top offer bar and its popup. */
export function AnnouncementCard() {
  const can = useCanEdit("settings");
  const q = useQuery({ queryKey: ["admin-announcement"], queryFn: () => adminGetAnnouncement() });
  const { busy, run } = useAction();
  const [v, setV] = useState<Form | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [codeQuery, setCodeQuery] = useState("");

  useEffect(() => {
    if (q.data) {
      setV(toForm(q.data));
      setCodeQuery(q.data.code);
    }
  }, [q.data]);
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 15_000);
    return () => window.clearInterval(t);
  }, []);
  // Check the code against Discounts a moment after typing stops.
  useEffect(() => {
    if (!v) return;
    const t = window.setTimeout(() => setCodeQuery(v.code.trim().toUpperCase()), 500);
    return () => window.clearTimeout(t);
  }, [v?.code]); // eslint-disable-line react-hooks/exhaustive-deps
  const codeCheck = useQuery({
    queryKey: ["admin-offer-code", codeQuery],
    queryFn: () => adminCheckOfferCode({ data: { code: codeQuery } }),
    enabled: !!codeQuery,
    staleTime: 30_000,
  });

  if (!v) return <Card title="Announcement bar & offer popup"><Spinner /></Card>;

  const endsAt = istInputToIso(v.end);
  const status = announcementStatus({ enabled: v.enabled, endsAt }, now);
  const s = STATUS[status];
  const set = <K extends keyof Form>(k: K, val: Form[K]) => setV({ ...v, [k]: val });
  const preview = [v.tag.trim(), v.text.trim(), v.code.trim() ? `Use ${v.code.trim().toUpperCase()}` : "", endsAt ? `Ends ${endLabel(endsAt)}` : ""].filter(Boolean);
  const dirty = !!q.data && JSON.stringify(toForm(q.data)) !== JSON.stringify(v);

  const save = (patch?: Partial<Form>) => {
    const next = { ...v, ...patch };
    if (patch) setV(next);
    const { end, ...rest } = next;
    return run("save", () => adminSaveAnnouncement({ data: { ...rest, endsAt: istInputToIso(end) } }), "Announcement bar saved", ["admin-announcement", "announcement"]);
  };

  const quickEnd = (days: number) => set("end", isoToIstInput(new Date(Date.now() + days * 86_400_000).toISOString()));

  return (
    <Card
      title="Announcement bar & offer popup"
      action={<span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium ${s.cls}`}><span aria-hidden="true">{s.dot}</span>{s.label}</span>}
    >
      <p className="mb-3 text-xs text-muted-foreground">
        The black moving bar at the top of the store, and the popup first-time visitors see. It hides itself automatically when the end time passes.
      </p>

      {/* What shoppers see */}
      <div className="mb-4 overflow-hidden rounded-lg border border-border">
        <p className="bg-muted px-3 py-1.5 text-[11px] font-medium text-muted-foreground">Preview</p>
        <div className={`overflow-hidden bg-foreground py-2 text-background ${status === "live" ? "" : "opacity-40"}`}>
          <p className="zk-label truncate px-3 text-[10px] sm:text-[11px]">{preview.join("  //  ")}  ✦</p>
        </div>
        {status !== "live" && <p className="px-3 py-1.5 text-[11px] text-muted-foreground">{status === "paused" ? "Hidden — switched off." : "Hidden — end time has passed. Set a new end time to bring it back."}</p>}
      </div>

      <fieldset disabled={!can || !!busy} className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-muted/50 px-3 py-1">
          <Toggle checked={v.enabled} onChange={(on) => void save({ enabled: on })} label={v.enabled ? "Active — showing to shoppers" : "Paused — hidden from everyone"} disabled={!can || !!busy} />
          <span className="text-[11px] text-muted-foreground">Switch saves instantly</span>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Tag" hint="e.g. First drop, Archive sale, Flash deal"><input value={v.tag} maxLength={40} onChange={(e) => set("tag", e.target.value)} className={inputCls} /></Field>
          <Field label="Offer text"><input value={v.text} maxLength={120} required onChange={(e) => set("text", e.target.value)} className={inputCls} /></Field>
          <div>
            <Field label="Promo code" hint="Shoppers copy it with one tap. Leave empty for no code.">
              <input value={v.code} maxLength={30} onChange={(e) => set("code", e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, ""))} className={`${inputCls} uppercase tracking-wider`} />
            </Field>
            {v.code.trim() && codeQuery === v.code.trim().toUpperCase() && codeCheck.data && (
              codeCheck.data.state === "ok" ? (
                <p className="mt-1 flex items-center gap-1 text-[11px] text-emerald-700 dark:text-emerald-400"><CheckCircle2 className="h-3.5 w-3.5" /> Code works at checkout{codeCheck.data.expiresAt ? ` until ${endLabel(codeCheck.data.expiresAt)}` : ""}</p>
              ) : codeCheck.data.state !== "none" && (
                <p className="mt-1 flex items-start gap-1 text-[11px] text-amber-700 dark:text-amber-400">
                  <AlertTriangle className="mt-px h-3.5 w-3.5 shrink-0" />
                  <span>
                    {codeCheck.data.state === "missing" ? "This code doesn't exist yet — shoppers will see “code isn't valid”." : codeCheck.data.state === "inactive" ? "This code is switched off in Discounts." : "This code has expired in Discounts."}{" "}
                    <Link to="/admin/discounts" className="underline">Open Discounts</Link>
                  </span>
                </p>
              )
            )}
          </div>
          <Field label="Ends on (India time)" hint="Leave empty to run until you pause it">
            <input type="datetime-local" value={v.end} onChange={(e) => set("end", e.target.value)} className={inputCls} />
          </Field>
        </div>
        <div className="-mt-2 flex flex-wrap gap-2">
          <span className="self-center text-[11px] text-muted-foreground">Quick end:</span>
          {[[1, "24 hours"], [2, "48 hours"], [7, "1 week"], [30, "1 month"]].map(([d, l]) => (
            <button key={l} type="button" onClick={() => quickEnd(d as number)} className="min-h-8 rounded-full border border-border px-3 text-xs hover:bg-muted">{l}</button>
          ))}
          {v.end && <button type="button" onClick={() => set("end", "")} className="min-h-8 rounded-full px-3 text-xs text-muted-foreground underline">No end</button>}
        </div>

        <div className="grid gap-3 sm:grid-cols-[1fr_2fr]">
          <Field label="Popup headline"><input value={v.dialogTitle} maxLength={40} required onChange={(e) => set("dialogTitle", e.target.value)} className={inputCls} /></Field>
          <Field label="Popup message"><textarea value={v.dialogDesc} maxLength={240} rows={2} onChange={(e) => set("dialogDesc", e.target.value)} className={inputCls} /></Field>
        </div>

        {can && (
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={() => void save()} disabled={!!busy || !dirty} className={btn}>{busy === "save" && <Loader2 className="h-4 w-4 animate-spin" />} Save announcement</button>
            {dirty && <button type="button" onClick={() => q.data && setV(toForm(q.data))} className={btnGhost}>Undo changes</button>}
          </div>
        )}
      </fieldset>
    </Card>
  );
}
