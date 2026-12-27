import { createFileRoute } from "@tanstack/react-router";

/** Google sends people back here. The code is exchanged by the server; the browser only gets a one-time ticket it can't read. */
export const Route = createFileRoute("/api/public/google-back")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const [{ conn }, o] = await Promise.all([import("@/lib/connections.server"), import("@/lib/ownLogin.server")]);
        const origin = o.originOf(request), secure = origin.startsWith("https:"), q = new URL(request.url).searchParams;
        const go = (to: string, ...cookies: string[]) => { const h = new Headers({ location: to, "cache-control": "no-store", "referrer-policy": "no-referrer" }); for (const x of [o.cookie("zk_g", "", 0, secure), ...cookies]) h.append("set-cookie", x); return new Response(null, { status: 302, headers: h }); };
        const [state, nonce, verifier, next] = o.cookieOf(request, "zk_g").split(".");
        const code = q.get("code");
        // Only the browser that started this sign-in may finish it.
        if (!code || !state || q.get("state") !== state || !nonce || !verifier) return go(q.get("error") === "access_denied" ? "/auth" : "/auth?problem=google");
        try {
          const c = await conn();
          const r = await fetch(process.env["GOOGLE_TOKEN_URL"] ?? "https://oauth2.googleapis.com/token", { method: "POST", signal: AbortSignal.timeout(10_000), headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ code, client_id: c.GOOGLE_CLIENT_ID ?? "", client_secret: c.GOOGLE_CLIENT_SECRET ?? "", redirect_uri: `${origin}/api/public/google-back`, grant_type: "authorization_code", code_verifier: verifier }) });
          const t = (await r.json()) as { id_token?: string; error?: string; error_description?: string };
          if (!r.ok || !t.id_token) throw new Error(`Google: ${t.error ?? r.status} ${t.error_description ?? ""}`);
          const p = o.readToken(t.id_token);
          if (!o.trustGoogle(p, c.GOOGLE_CLIENT_ID ?? "", nonce)) throw new Error("Google's answer can't be trusted");
          const ticket = await o.ticketForEmail(p.email!, p.name, p.picture);
          return go("/auth/done", o.cookie("zk_in", `${ticket}|${next ?? ""}`, 120, secure));
        } catch (e) {
          console.error("google sign-in", e instanceof Error ? e.message : e);
          return go("/auth?problem=google");
        }
      },
    },
  },
});
