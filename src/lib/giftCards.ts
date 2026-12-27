import { z } from "zod";

/** What a buyer may send. The amount is in whole rupees; everything else is only text on the card. */
export const giftOrderSchema = z.object({
  amount: z.number().int().min(100, "Choose at least ₹100.").max(99_999_999),
  finish: z.enum(["steel", "bone", "red"]),
  forMe: z.boolean(),
  toEmail: z.string().trim().max(200).email("Enter a valid email.").or(z.literal("")),
  toName: z.string().trim().max(24), fromName: z.string().trim().max(24), message: z.string().trim().max(140),
});
export const GIFT_CODE = /^[A-Z0-9-]{16,40}$/;
export const giftLink = (code: string) => `https://zankyo.in/gift-card/open#${code}`;
