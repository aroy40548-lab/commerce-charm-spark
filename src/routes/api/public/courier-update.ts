import { createFileRoute } from "@tanstack/react-router";
import { timingSafeEqual } from "node:crypto";

// Shiprocket → Settings → API → Webhooks: https://YOUR-SITE/api/public/courier-update
// Token: the same text as COURIER_WEBHOOK_TOKEN in the site's secrets. Shiprocket sends it as x-api-key.
function known(given: string | null) {
  const want = Buffer.from(process.env["COURIER_WEBHOOK_TOKEN"]?.trim() ?? ""), got = Buffer.from(given ?? "");
  return want.length >= 16 && want.length === got.length && timingSafeEqual(want, got);
}

export const Route = createFileRoute("/api/public/courier-update")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        if (!known(request.headers.get("x-api-key"))) return new Response("Not allowed", { status: 401 });
        let awb = "", text = "";
        try {
          const b = (await request.json()) as { awb?: unknown; current_status?: unknown };
          awb = String(b.awb ?? "").trim(); text = String(b.current_status ?? "").trim();
        } catch { /* handled below */ }
        // Couriers repeat a call that isn't answered with 200, so unknown parcels are simply accepted.
        if (!/^[\w-]{4,80}$/.test(awb) || !text) return new Response("ok");
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data: o } = await supabaseAdmin.from("orders").select("id, status, payment_method, paid_at").eq("awb_code", awb).limit(1);
        if (o?.[0]) await (await import("@/lib/courier.server")).courierUpdate(o[0], text);
        return new Response("ok");
      },
    },
  },
});
