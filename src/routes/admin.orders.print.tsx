import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Printer } from "lucide-react";
import word from "@/assets/zk/launch-word.png";
import { adminOrdersFull } from "@/lib/admin/orders.functions";
import { code128 } from "@/lib/code128";
import { Empty, PageHeader, Spinner, btn, dateOnly, inr } from "@/components/admin/ui";

export const Route = createFileRoute("/admin/orders/print")({
  validateSearch: (s: Record<string, unknown>): { ids: string } => ({ ids: String(s["ids"] ?? "").replace(/[^0-9a-f,-]/gi, "").slice(0, 8000) }),
  component: Slips,
});

function Bars({ text }: { text: string }) {
  let x = 0; const bars: Array<[number, number]> = [];
  code128(text).forEach((w, i) => { if (i % 2 === 0) bars.push([x, w]); x += w; });
  return <svg viewBox={`0 0 ${x} 30`} preserveAspectRatio="none" className="h-14 w-52" aria-label={text}>{bars.map(([a, w]) => <rect key={a} x={a} width={w} height="30" fill="#000" />)}</svg>;
}

/** One packing slip for each chosen order, each on its own page. */
function Slips() {
  const ids = Route.useSearch().ids.split(",").filter(Boolean).slice(0, 200);
  const q = useQuery({ queryKey: ["admin-slips", ids.join()], enabled: ids.length > 0, queryFn: () => adminOrdersFull({ data: { ids } }) });
  return (
    <div>
      <div className="print:hidden"><PageHeader back="/admin/orders" title="Packing slips" subtitle={q.data ? `${q.data.length} order${q.data.length === 1 ? "" : "s"}, one page each` : undefined} action={<button type="button" disabled={!q.data} onClick={() => window.print()} className={btn}><Printer className="h-4 w-4" /> Print</button>} /></div>
      {!ids.length ? <Empty>Choose orders first.</Empty> : q.isLoading ? <Spinner /> : q.isError ? <Empty>Couldn't load these orders.</Empty> : q.data?.map((o) => {
        const a = (o.shipping_address ?? {}) as Record<string, string | null>, due = o.payment_method === "cod" && !o.paid_at;
        return (
          <article key={o.id} className="mb-6 break-after-page last:break-after-auto border border-border bg-white p-8 text-black print:mb-0 print:border-0 print:p-0" data-slip>
            <header className="flex items-start justify-between gap-6 border-b-2 border-black pb-5"><img src={word} alt="ZANKYO" width={2400} height={292} className="h-7 w-auto" /><div className="text-right"><Bars text={`ZK${o.order_number}`} /><b className="text-lg">ZK{o.order_number}</b></div></header>
            <div className="grid grid-cols-2 gap-8 py-6">
              <div><p className="text-sm">Deliver to</p><p className="mt-1 text-xl font-bold leading-7">{a["full_name"] || o.customer_name}</p><p className="text-lg leading-7">{a["address1"]}{a["address2"] ? <><br />{a["address2"]}</> : null}<br />{a["city"]}, {a["state"]}<br /><b>{a["pincode"]}</b><br />{a["phone"] || o.phone}</p></div>
              <div className="text-right"><p>Ordered {dateOnly(o.created_at)}</p><p>{o.shipping_method === "express" ? "Express delivery" : "Standard delivery"}</p>{o.awb_code && <p>{o.courier_name}, {o.awb_code}</p>}<p className="mt-4 inline-block border-2 border-black px-4 py-2 text-lg font-bold">{due ? `Collect ${inr(o.total)} in cash` : "Paid. Collect nothing."}</p></div>
            </div>
            <table className="w-full text-base"><thead><tr className="border-y border-black text-left"><th className="py-2">Piece</th><th>Size</th><th>SKU</th><th className="text-right">Pieces</th></tr></thead>
              <tbody>{o.order_items.map((i) => <tr key={i.id} className="border-b border-gray-300"><td className="py-2.5 font-bold">{i.title}</td><td>{i.variant_title}</td><td>{i.sku}</td><td className="text-right text-lg font-bold">{i.quantity}</td></tr>)}</tbody></table>
            {o.customer_note && <p className="mt-5">Note from the customer: <b>{o.customer_note}</b></p>}
            <footer className="mt-8 text-sm">Thank you for wearing ZANKYO. Questions or an exchange: help@zankyo.in, zankyo.in/account</footer>
          </article>
        );
      })}
    </div>
  );
}
