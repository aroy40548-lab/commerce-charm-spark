import { createMiddleware } from "@tanstack/react-start";

const CHECK = "Something you typed isn't right. Please check it and try again.";

/** A refused form comes back as a list in JSON. This gives the sentence written for people, or null for any other error. */
export function plainMessage(message: string): string | null {
  if (!/^\s*\[\s*\{/.test(message)) return null;
  try {
    const list = JSON.parse(message) as Array<{ code?: unknown; message?: unknown }>;
    if (!Array.isArray(list) || typeof list[0]?.code !== "string") return null;
    // The checker's own English ("Too small: expected string...") says nothing to a shopper.
    const ours = list.map((i) => i.message).find((m): m is string => typeof m === "string" && !!m && !/^(invalid|too (small|big)|required|expected|unrecognized|(string|number|array) must)/i.test(m));
    return ours ?? CHECK;
  } catch { return null; }
}

/** Every call from the page to the server: nobody sees JSON in a message. */
export const plainErrors = createMiddleware({ type: "function" }).client(async ({ next }) => {
  try { return await next(); } catch (e) {
    const say = e instanceof Error ? plainMessage(e.message) : null;
    throw say ? new Error(say) : e;
  }
});
