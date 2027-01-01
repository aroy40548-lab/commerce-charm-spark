import { z } from "zod";
import { toE164 } from "./phone";
import { valueOf, type StoreContent } from "./storeContent";

/** Waist sizes of the black raw denim, in inches. */
export const PREBOOK_SIZES = ["28", "30", "32", "34", "36", "38"] as const;
export const PREBOOK_NAME = "ZANKYO Black Raw Denim";
/** One person may keep this many paid bookings. */
export const PREBOOK_MAX = 4;

/** People who started to pay keep their place among the first pairs for this long. */
export const HOLD_MINUTES = 10;

export type PrebookTerms = { front: boolean; taking: boolean; /** The full price. */ price: number; /** A lower price for the first pairs, or null. */ early: { price: number; pairs: number } | null; now: number; later: number; opens: number; /** Show how many people booked, from this many on. 0 = never. */ countFrom: number };

const rupees = (v: string, fallback: number) => { const n = Math.round(Number(v)); return Number.isFinite(n) && n > 0 ? n : fallback; };

/** Price, amount to pay now and opening time, as set in Admin → Edit Store → Pre-book page. */
export function prebookTerms(data: StoreContent): PrebookTerms {
  const price = rupees(valueOf(data, "pre.price"), 2500), now = Math.min(rupees(valueOf(data, "pre.now"), 1000), price);
  const pairs = Math.round(Number(valueOf(data, "pre.pairs"))), first = rupees(valueOf(data, "pre.early"), price);
  const t = Date.parse(`${valueOf(data, "pre.opens")}:00+05:30`);
  return { front: valueOf(data, "pre.front") === "1", taking: valueOf(data, "pre.taking") === "1", price, early: pairs > 0 && first < price ? { price: first, pairs } : null, now, later: price - now, opens: Number.isFinite(t) ? t : 0, countFrom: valueOf(data, "pre.count") === "1" ? rupees(valueOf(data, "pre.countfrom"), 10) : 0 };
}

type Row = { id: string; user_id: string | null; status: string; created_at: string };
/** How many of the first pairs are taken for this person: all paid ones, and everybody else who started to pay in the last minutes (before `mine`, when given). */
export function pairsTaken(rows: Row[], userId: string | null, now = Date.now(), mine?: { id: string; created_at: string }): number {
  const before = (r: Row) => !mine || Date.parse(r.created_at) < Date.parse(mine.created_at) || (Date.parse(r.created_at) === Date.parse(mine.created_at) && r.id < mine.id);
  const paying = new Set(rows.filter((r) => r.status === "pending" && r.user_id !== userId && now - Date.parse(r.created_at) < HOLD_MINUTES * 60_000 && before(r)).map((r) => r.user_id));
  return rows.filter((r) => r.status === "paid" || r.status === "refunding").length + paying.size;
}

export const prebookSchema = z.object({
  size: z.enum(PREBOOK_SIZES, { message: "Choose your waist size." }),
  name: z.string().trim().min(2, "Enter your name.").max(80),
  phone: z.string().trim().max(20).transform((v, ctx) => { const n = toE164(v); if (!n) { ctx.addIssue({ code: "custom", message: "Enter a 10-digit mobile number." }); return z.NEVER; } return n; }),
});

/** A booking taken outside the website: cash, UPI, Instagram or WhatsApp. */
export const handBookingSchema = prebookSchema.extend({ email: z.string().trim().toLowerCase().max(200).email("Enter a valid email.").or(z.literal("")), paid: z.number().int().min(1, "Enter what they paid.").max(100_000), how: z.string().trim().min(2, "Write how they paid, for example UPI.").max(60), price: z.number().int().positive().optional() });
/** `seen` is the price on the customer's screen. Nobody pays more than that. */
export const startSchema = prebookSchema.extend({ seen: z.number().int().positive().max(1_000_000).optional() });

/** Short number people can read out on the phone. */
export const bookingNo = (id: string) => `PB-${id.replace(/-/g, "").slice(0, 6).toUpperCase()}`;
/** A booking can be cancelled for its money for this many days. */
export const CANCEL_DAYS = 7;
export const cancelUntil = (bookedAt: string) => new Date(Date.parse(bookedAt) + CANCEL_DAYS * 86_400_000);

/** Where the pair is. The owner moves it on in Admin, the customer sees it in the account. */
export const STAGES = ["booked", "making", "shipped", "delivered"] as const;
export type Stage = (typeof STAGES)[number];
export const STAGE_WORD: Record<Stage, string> = { booked: "Booked", making: "Being made", shipped: "On the way", delivered: "Delivered" };
export const stageSchema = z.object({ id: z.string().uuid(), stage: z.enum(STAGES), track: z.string().trim().max(500).regex(/^https:\/\/\S+$/, "The tracking link must start with https://").or(z.literal("")).optional() });
export type Booking = { id: string; size: string; price: number; paid: number; left: number; status: "paid" | "refunded"; at: string; stage: Stage; track: string | null };
