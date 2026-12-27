import { createFileRoute } from "@tanstack/react-router";

/** Sends people straight to Google, with the store's own name on Google's page. */
export const Route = createFileRoute("/api/public/google-login")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const [{ conn }, { googleReady }, o, { safeNext }] = await Promise.all([import("@/lib/connections.server"), import("@/lib/connections"), import("@/lib/ownLogin.server"), import("@/lib/safeNext")]);
        const c = await conn(), origin = o.originOf(request);
        if (!googleReady(c)) return new Response(null, { status: 302, headers: { location: "/auth?problem=google", "cache-control": "no-store" } });
        const state = o.randomText(24), nonce = o.randomText(24), verifier = o.randomText(48), next = safeNext(new URL(request.url).searchParams.get("next")) ?? "/account";
        const to = new URL("https://accounts.google.com/o/oauth2/v2/auth");
        to.search = new URLSearchParams({ client_id: c.GOOGLE_CLIENT_ID!, redirect_uri: `${origin}/api/public/google-back`, response_type: "code", scope: "openid email profile", state, nonce, code_challenge: await o.sha256(verifier), code_challenge_method: "S256", prompt: "select_account" }).toString();
        return new Response(null, { status: 302, headers: { location: to.toString(), "cache-control": "no-store", "set-cookie": o.cookie("zk_g", [state, nonce, verifier, encodeURIComponent(next).replace(/\./g, "%2E")].join("."), 600, origin.startsWith("https:")) } });
      },
    },
  },
});
