/** How often open pages ask for news. Spread out a little per visitor, so thousands of pages never ask in the same second. */
const spread = Math.random();
export const every = (ms: number) => Math.round(ms * (0.85 + spread * 0.3));
export const PACE = { features: 120_000, content: 120_000, launch: 20_000, announcement: 180_000, product: 60_000 } as const;

/** From 10 minutes before the launch until an hour after it the launch page looks often, so the store opens for everybody together. */
export function nearLaunch(iso: string, now: number) {
  const at = Date.parse(`${iso}:00+05:30`);
  return Number.isFinite(at) && now > at - 10 * 60_000 && now < at + 60 * 60_000;
}
