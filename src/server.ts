import "./lib/error-capture";

import { consumeLastCapturedError } from "./lib/error-capture";
import { renderErrorPage } from "./lib/error-page";

type ServerEntry = {
  fetch: (request: Request, env: unknown, ctx: unknown) => Promise<Response> | Response;
};

let serverEntryPromise: Promise<ServerEntry> | undefined;

async function getServerEntry(): Promise<ServerEntry> {
  if (!serverEntryPromise) {
    serverEntryPromise = import("@tanstack/react-start/server-entry").then(
      (m) => (m.default ?? m) as ServerEntry,
    );
  }
  return serverEntryPromise;
}

// h3 swallows in-handler throws into a normal 500 Response with body
// {"unhandled":true,"message":"HTTPError"} — try/catch alone never fires for those.
async function normalizeCatastrophicSsrResponse(response: Response): Promise<Response> {
  if (response.status < 500) return response;
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) return response;

  const body = await response.clone().text();
  if (!isH3SwallowedErrorBody(body)) return response;

  console.error(consumeLastCapturedError() ?? new Error(`h3 swallowed SSR error: ${body}`));
  return new Response(renderErrorPage(), {
    status: 500,
    headers: { "content-type": "text/html; charset=utf-8" },
  });
}

function isH3SwallowedErrorBody(body: string): boolean {
  try {
    const payload = JSON.parse(body) as { unhandled?: unknown; message?: unknown };
    return payload.unhandled === true && payload.message === "HTTPError";
  } catch {
    return false;
  }
}

/** Tells browsers how this site may be used: not hidden inside another page, always over HTTPS, files are what they say they are. */
function protect(response: Response, request: Request): Response {
  const h = new Headers(response.headers);
  const host = (request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? "").split(",")[0]!.trim().replace(/^admin\./, "");
  // Edit Store shows the store inside the admin panel; the Lovable editor shows it in its preview.
  h.set("Content-Security-Policy", `frame-ancestors 'self' ${/^[a-z0-9.-]+(:\d+)?$/i.test(host) ? `https://${host} https://admin.${host}` : ""} https://lovable.dev https://*.lovable.dev https://*.lovable.app https://*.lovableproject.com; object-src 'none'; base-uri 'self'`);
  h.set("X-Content-Type-Options", "nosniff");
  h.set("Referrer-Policy", "strict-origin-when-cross-origin");
  h.set("Strict-Transport-Security", "max-age=31536000");
  if (new URL(request.url).pathname.startsWith("/admin")) h.set("X-Robots-Tag", "noindex, nofollow");
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers: h });
}

/** A banned browser gets the ban page instead of the website, and none of its calls are answered. */
async function banned(request: Request): Promise<Response | null> {
  const cookies = request.headers.get("cookie");
  if (!cookies?.includes("zk_dev=")) return null;
  try {
    const ban = await (await import("./lib/blocks.server")).deviceBan(cookies);
    if (!ban) return null;
    const headers = { "cache-control": "no-store", "x-zk-ban": "1", "x-robots-tag": "noindex" };
    if (/^\/(_serverFn|api)\//.test(new URL(request.url).pathname)) return new Response(JSON.stringify({ message: "Banned" }), { status: 403, headers: { ...headers, "content-type": "application/json" } });
    return new Response((await import("./lib/banPage")).banPage(ban), { status: 403, headers: { ...headers, "content-type": "text/html; charset=utf-8" } });
  } catch (e) {
    console.error("device check", e);
    return null;
  }
}

export default {
  async fetch(request: Request, env: unknown, ctx: unknown) {
    try {
      const shut = await banned(request);
      if (shut) return protect(shut, request);
      const handler = await getServerEntry();
      const response = await handler.fetch(request, env, ctx);
      return protect(await normalizeCatastrophicSsrResponse(response), request);
    } catch (error) {
      console.error(error);
      return new Response(renderErrorPage(), {
        status: 500,
        headers: { "content-type": "text/html; charset=utf-8" },
      });
    }
  },
};
