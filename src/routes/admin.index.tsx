import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { getDashboard } from "@/lib/admin/core.functions";
import { OldHome } from "@/components/admin/OldHome";
import { useAdminLook } from "@/components/admin/look";
import { OrderTable } from "@/components/admin/OrderTable";
import { Spinner, Tabs, dateTime, inr, useStaff } from "@/components/admin/ui";
import { SalesChart } from "@/components/admin/SalesChart";

export const Route = createFileRoute("/admin/")({ component: () => (useAdminLook() === "old" ? <OldHome /> : <Dashboard />) });

const many = (n: number, one: string, more: string) => `${n} ${n === 1 ? one : more}`;

function Dashboard() {
  const me = useStaff();
  const [days, setDays] = useState(7);
  const q = useQuery({ queryKey: ["admin-dashboard", days], queryFn: () => getDashboard({ data: { days } }), placeholderData: (d) => d });
  const d = q.data;
  if (q.isError && !d) return <p role="alert">Couldn't load the numbers. Please reload the page.</p>;
  if (!d) return <Spinner />;
  const out = d.lowStock.filter((v) => v.stock === 0), low = d.lowStock.filter((v) => v.stock > 0), name = (l: typeof out) => l.slice(0, 3).map((v) => `${v.product} ${v.variant}`).join(", ") + (l.length > 3 ? ` and ${l.length - 3} more` : "");
  const todo = [
    { n: d.toFulfil, to: "/admin/orders", search: { view: "unfulfilled" }, t: "Pack and ship", s: d.oldestToShip ? `The oldest is from ${dateTime(d.oldestToShip)}` : "", go: "Open" },
    { n: out.length, to: "/admin/inventory", search: { filter: "out" }, t: "Sizes sold out", s: name(out), go: "Refill" },
    { n: low.length, to: "/admin/inventory", search: { filter: "low" }, t: "Sizes running low", s: name(low), go: "Look" },
    { n: d.pendingCommissions, to: "/admin/marketing", t: "Partner commissions to approve", s: "Nothing is paid before you say yes", go: "Check" },
    { n: d.newReviews, to: "/admin/reviews", t: "New reviews this week", s: "", go: "Read" },
    { n: d.abandoned, to: "/admin/abandoned", t: "Bags left at checkout this week", s: "", go: "See" },
  ].filter((x) => x.n > 0);
  const change = d.salesBefore > 0 ? Math.round(((d.sales - d.salesBefore) / d.salesBefore) * 100) : null;
  const today = new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", timeZone: "Asia/Kolkata" });
  return (
    <div>
      <h1 className="text-[1.6rem] font-extrabold leading-tight tracking-tight sm:text-3xl">{d.toFulfil ? `${many(d.toFulfil, "order waits", "orders wait")} to be packed or shipped` : "Every order is on its way"}</h1>
      <p className="mb-6 mt-1 text-muted-foreground">{today}. {todo.length ? "Do these first." : `Nothing is waiting, ${me.name.split(" ")[0]}.`}</p>
      {todo.length > 0 && (
        <ul className="border-t-2 border-foreground" data-todo>
          {todo.map((x, i) => (
            <li key={x.t} className="border-b border-border">
              <Link to={x.to} search={(x.search ?? {}) as never} className="grid grid-cols-[72px_minmax(0,1fr)_auto] items-center gap-2 px-1 py-3 hover:bg-muted sm:grid-cols-[86px_minmax(0,1fr)_auto]">
                <span className={`font-[family-name:var(--zk-disp)] text-[2.4rem] leading-none ${i === 0 ? "text-accent" : ""}`}>{x.n}</span>
                <span className="min-w-0 font-bold">{x.t}{x.s && <span className="block text-sm font-normal text-muted-foreground">{x.s}</span>}</span>
                <span className="font-semibold underline underline-offset-4">{x.go}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-9 grid gap-9 xl:grid-cols-[1.45fr_minmax(0,1fr)]">
        <section>
          <div className="mb-1 flex items-baseline justify-between"><h2 className="text-lg font-extrabold">Newest orders</h2><Link to="/admin/orders" className="text-sm underline underline-offset-4">All orders</Link></div>
          {d.recent.length === 0 ? <p className="py-6 text-muted-foreground">No orders yet.</p> : <div className="overflow-x-auto"><OrderTable small rows={d.recent} /></div>}
        </section>
        <section>
          <h2 className="text-lg font-extrabold">Sales</h2>
          <Tabs value={String(days)} onChange={(v) => setDays(Number(v))} options={[["1", "Today"], ["7", "7 days"], ["30", "30 days"], ["90", "90 days"]]} />
          <div className="mb-4 flex flex-wrap gap-x-9 gap-y-4">
            <Num v={inr(d.sales)} l={<>{many(d.orders, "order", "orders")}{change !== null && <>, <span className={change >= 0 ? "text-emerald-700 dark:text-emerald-300" : "text-destructive"}>{change >= 0 ? "up" : "down"} {Math.abs(change)}%</span></>}</>} />
            <Num v={inr(d.aov)} l="each order" />
            <Num v={d.customers} l={d.customers === 1 ? "customer" : "customers"} />
          </div>
          {d.orders === 0 ? <p className="py-6 text-muted-foreground">No sales in this time.</p> : days > 1 && <SalesChart data={d.chart} height={190} />}
        </section>
      </div>
    </div>
  );
}

function Num({ v, l }: { v: React.ReactNode; l: React.ReactNode }) {
  return <div><b className="block font-[family-name:var(--zk-disp)] text-[2.1rem] font-normal leading-tight">{v}</b><span className="text-sm text-muted-foreground">{l}</span></div>;
}
