import { z } from "zod";
import { toE164 } from "./phone";
import { valueOf, type StoreContent } from "./storeContent";

/** Waist sizes of the black raw denim, in inches. */
export const PREBOOK_SIZES = ["28", "30", "32", "34", "36", "38"] as const;
export const PREBOOK_NAME = "ZANKYO Black Raw Denim";
/** One person may keep this many paid bookings. */
export const PREBOOK_MAX = 4;

export type PrebookTerms = { front: boolean; taking: boolean; price: number; now: number; later: number; opens: number; /** Show how many people booked, from this many on. 0 = never. */ countFrom: number };

const rupees = (v: string, fallback: number) => { const n = Math.round(Number(v)); return Number.isFinite(n) && n > 0 ? n : fallback; };

/** Price, amount to pay now and opening time, as set in Admin → Edit Store → Pre-book page. */
export function prebookTerms(data: StoreContent): PrebookTerms {
  const price = rupees(valueOf(data, "pre.price"), 2500), now = Math.min(rupees(valueOf(data, "pre.now"), 1000), price);
  const t = Date.parse(`${valueOf(data, "pre.opens")}:00+05:30`);
  return { front: valueOf(data, "pre.front") === "1", taking: valueOf(data, "pre.taking") === "1", price, now, later: price - now, opens: Number.isFinite(t) ? t : 0, countFrom: valueOf(data, "pre.count") === "1" ? rupees(valueOf(data, "pre.countfrom"), 10) : 0 };
}

export const prebookSchema = z.object({
  size: z.enum(PREBOOK_SIZES, { message: "Choose your waist size." }),
  name: z.string().trim().min(2, "Enter your name.").max(80),
  phone: z.string().trim().max(20).transform((v, ctx) => { const n = toE164(v); if (!n) { ctx.addIssue({ code: "custom", message: "Enter a 10-digit mobile number." }); return z.NEVER; } return n; }),
});

/** A booking taken outside the website: cash, UPI, Instagram or WhatsApp. */
export const handBookingSchema = prebookSchema.extend({ email: z.string().trim().toLowerCase().max(200).email("Enter a valid email.").or(z.literal("")), paid: z.number().int().min(1, "Enter what they paid.").max(100_000), how: z.string().trim().min(2, "Write how they paid, for example UPI.").max(60) });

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
