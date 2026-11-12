/** Top marquee + first-time buyer popup. Rules shared by the server, the storefront and the admin. */

export type Announcement = {
  enabled: boolean;
  tag: string;
  text: string;
  code: string;
  /** ISO time the bar hides itself; null = runs until switched off. */
  endsAt: string | null;
  dialogTitle: string;
  dialogDesc: string;
};

export const ANNOUNCEMENT_DEFAULTS: Announcement = {
  enabled: true,
  tag: "First drop",
  text: "20% off for first-time buyers",
  code: "FIRST20",
  endsAt: "2026-12-27T18:29:59.999Z",
  dialogTitle: "20% Off",
  dialogDesc: "Your first ZANKYO order. Use the code before the archive closes.",
};

export type AnnouncementStatus = "live" | "expired" | "paused";

/** Manual switch wins; otherwise the bar runs until its end time. */
export function announcementStatus(a: Pick<Announcement, "enabled" | "endsAt">, now = Date.now()): AnnouncementStatus {
  if (!a.enabled) return "paused";
  if (a.endsAt && Date.parse(a.endsAt) <= now) return "expired";
  return "live";
}

type Row = {
  announcement_enabled?: boolean | null;
  announcement_tag?: string | null;
  announcement_text?: string | null;
  announcement_code?: string | null;
  announcement_ends_at?: string | null;
  announcement_dialog_title?: string | null;
  announcement_dialog_desc?: string | null;
};

export function announcementFromRow(r: Row | null | undefined): Announcement {
  if (!r) return ANNOUNCEMENT_DEFAULTS;
  const d = ANNOUNCEMENT_DEFAULTS;
  return {
    enabled: r.announcement_enabled ?? d.enabled,
    tag: r.announcement_tag?.trim() ?? d.tag,
    text: r.announcement_text?.trim() || d.text,
    code: (r.announcement_code ?? d.code).trim().toUpperCase(),
    endsAt: r.announcement_ends_at === undefined ? d.endsAt : r.announcement_ends_at,
    dialogTitle: r.announcement_dialog_title?.trim() || d.dialogTitle,
    dialogDesc: r.announcement_dialog_desc?.trim() ?? d.dialogDesc,
  };
}

/** "27 Dec 2026" in India time. */
export function endLabel(iso: string) {
  return new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });
}

/** ISO time → value for <input type="datetime-local"> in IST, and back. */
export function isoToIstInput(iso: string | null) {
  if (!iso) return "";
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return "";
  return new Date(t + 5.5 * 3_600_000).toISOString().slice(0, 16);
}
export function istInputToIso(v: string) {
  if (!v) return null;
  const t = Date.parse(`${v}:00+05:30`);
  return Number.isFinite(t) ? new Date(t).toISOString() : null;
}
