import { useEffect, useState } from "react";
import { createFileRoute, Link, Outlet, useLocation } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import word from "@/assets/zk/launch-word.png";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { SignInPanel } from "@/components/SignInPanel";
import { ZankyoStar } from "@/components/ZankyoStar";
import { OldShell } from "@/components/admin/OldShell";
import { setAdminLook, useAdminLook } from "@/components/admin/look";
import { NewVersion } from "@/components/admin/NewVersion";
import { OrderPeek } from "@/components/admin/OrderPeek";
import { StaffProvider, btn, inputCls, inr } from "@/components/admin/ui";
import { signOut, useAuth } from "@/hooks/useAuth";
import { adminSearch, adminToShip, getAdminMe } from "@/lib/admin/core.functions";
import type { StaffSession } from "@/lib/admin/permissions";

export const Route = createFileRoute("/admin")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "ZANKYO Admin" },
      { name: "description", content: "ZANKYO store admin." },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: AdminLayout,
});

type NavItem = { to: string; label: string; exact?: boolean; search?: Record<string, string>; also?: string };
/** Everything in the admin, grouped by what you want to do. */
const NAV: Array<{ group: string; items: NavItem[] }> = [
  { group: "", items: [{ to: "/admin", label: "Home", exact: true }] },
  { group: "Selling", items: [{ to: "/admin/orders", label: "Orders" }, { to: "/admin/prebook", label: "Pre-bookings", also: "denim booking preorder" }, { to: "/admin/payments", label: "Payments" }, { to: "/admin/abandoned", label: "Left at checkout" }, { to: "/admin/discounts", label: "Discounts" }, { to: "/admin/gift-cards", label: "Gift cards" }] },
  { group: "Products", items: [{ to: "/admin/products", label: "All products" }, { to: "/admin/inventory", label: "Inventory" }, { to: "/admin/collections", label: "Collections" }, { to: "/admin/drops", label: "Drops" }] },
  { group: "People", items: [{ to: "/admin/customers", label: "Customers", also: "bans block suspend" }, { to: "/admin/live", label: "Live visitors" }, { to: "/admin/membership", label: "ZANKYO Club", also: "membership passes" }, { to: "/admin/marketing", label: "Affiliate partners", also: "marketing commissions" }, { to: "/admin/reviews", label: "Reviews" }] },
  { group: "Social", items: [{ to: "/admin/reels", label: "Reels, posts and reports", also: "social stories verified" }] },
  { group: "Website", items: [{ to: "/admin/store", label: "Edit store", also: "texts photos test store" }, { to: "/admin/content", label: "Files" }, { to: "/admin/blog", label: "Blog posts" }, { to: "/admin/analytics", label: "Numbers", also: "analytics" }, { to: "/admin/settings", label: "Settings", also: "staff shipping features" }, { to: "/admin/connections", label: "Logins and messages", also: "google whatsapp email otp keys resend" }, { to: "/admin/activity", label: "Team activity", also: "log history who changed" }] },
];
const PAGES = NAV.flatMap((g) => g.items);

function AdminLayout() {
  const { user, loading } = useAuth();
  const me = useQuery({ queryKey: ["admin-me", user?.id], enabled: !!user, queryFn: () => getAdminMe(), staleTime: 60_000 });

  if (loading || (user && me.isLoading)) return <div className="grid min-h-screen place-items-center"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>;
  if (!user) return <AdminLogin />;
  if (!me.data) {
    return (
      <div className="grid min-h-screen place-items-center px-4 text-center">
        <div className="max-w-sm">
          <ZankyoStar className="mx-auto h-8 w-8" />
          <h1 className="mt-4 text-2xl font-bold">No admin access</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {me.isError ? "Couldn't check your access. Refresh to try again." : `${user.email} isn't on the ZANKYO team yet. Ask the store owner to add you in Settings → Staff.`}
          </p>
          <button onClick={() => signOut()} className="mt-6 text-sm underline">Sign out</button>
        </div>
      </div>
    );
  }
  return (
    <StaffProvider value={me.data}>
      <Looks me={me.data} />
      <NewVersion />
    </StaffProvider>
  );
}

/** Shows the look this person chose, or asks the first time. */
function Looks({ me }: { me: StaffSession }) {
  const look = useAdminLook();
  useEffect(() => { document.documentElement.dataset["adm"] = look ?? "new"; return () => { delete document.documentElement.dataset["adm"]; }; }, [look]);
  if (!look) return <ChooseLook name={me.name.split(" ")[0] ?? ""} />;
  return look === "old" ? <OldShell me={me} /> : <Shell me={me} />;
}

function ChooseLook({ name }: { name: string }) {
  const card = "group flex w-full flex-col justify-start overflow-hidden rounded-xl border-2 border-border bg-background text-left transition-[border-color,transform] duration-200 hover:-translate-y-1 hover:border-foreground motion-reduce:hover:translate-y-0";
  const bar = (n: number, c: string) => Array.from({ length: n }, (_, i) => <i key={i} className={`mb-2 block h-2 rounded-sm ${c}`} style={{ width: `${88 - ((i * 17) % 40)}%` }} />);
  return (
    <div className="grid min-h-screen place-items-center bg-[var(--adm-page)] px-4 py-10 font-[family-name:var(--zk-body)] text-foreground">
      <div className="w-full max-w-3xl">
        <img src={word} alt="ZANKYO" width={2400} height={292} className="h-6 w-auto dark:invert" />
        <h1 className="mt-6 text-3xl font-extrabold tracking-tight">Hi {name}, which admin do you want?</h1>
        <p className="mt-1 text-muted-foreground">Both have the same tools. This device remembers it, and you can change it in the menu.</p>
        <div className="mt-7 grid gap-4 sm:grid-cols-2">
          <button type="button" onClick={() => setAdminLook("new")} className={card} data-look="new">
            <span aria-hidden="true" className="grid h-44 grid-cols-[64px_1fr] bg-[#f3f1ec]"><span className="bg-[#101012] p-2.5 pt-4">{bar(6, "bg-[#4a4a52]")}</span><span className="p-4"><i className="mb-4 block h-4 w-3/4 rounded-sm bg-[#101012]" />{[0, 1, 2].map((i) => <i key={i} className="flex items-center gap-3 border-t border-[#cfccc3] py-2"><b className={`h-5 w-3 ${i ? "bg-[#101012]" : "bg-[#d3202c]"}`} /><b className="h-2 w-1/2 rounded-sm bg-[#8c8a84]" /></i>)}</span></span>
            <span className="block p-5"><b className="block text-xl font-extrabold">New look</b><span className="text-muted-foreground">What to do first, search over everything, orders open from the side.</span></span>
          </button>
          <button type="button" onClick={() => setAdminLook("old")} className={card} data-look="old">
            <span aria-hidden="true" className="grid h-44 grid-cols-[64px_1fr] bg-black"><span className="border-r border-[#2c2c2c] p-2.5 pt-4">{bar(6, "bg-[#3a3a3a]")}</span><span className="p-4"><i className="mb-4 block h-4 w-1/2 rounded-sm bg-[#f3f1ec]" /><i className="grid grid-cols-3 gap-2">{[0, 1, 2].map((i) => <b key={i} className="h-10 rounded border border-[#333] bg-[#141414]" />)}</i><i className="mt-2 block h-14 rounded border border-[#333] bg-[#141414]" /></span></span>
            <span className="block p-5"><b className="block text-xl font-extrabold">Old look</b><span className="text-muted-foreground">The dark panel as it was, with boxes and icons.</span></span>
          </button>
        </div>
      </div>
    </div>
  );
}

const THEME_KEY = "zankyo-admin-look";
/** Light or night, remembered per device. Admin is client-only, so storage is safe to read here. */
function useAdminTheme() {
  const [dark, setDark] = useState(() => { try { return localStorage.getItem(THEME_KEY) === "night"; } catch { return false; } });
  useEffect(() => {
    const root = document.documentElement;
    const had = root.classList.contains("dark");
    root.classList.toggle("dark", dark);
    try { localStorage.setItem(THEME_KEY, dark ? "night" : "light"); } catch { /* private mode */ }
    return () => { if (!had) root.classList.remove("dark"); else root.classList.add("dark"); };
  }, [dark]);
  return [dark, () => setDark((d) => !d)] as const;
}

function Shell({ me }: { me: StaffSession }) {
  const [open, setOpen] = useState(false);
  const [dark, toggleTheme] = useAdminTheme();
  const { pathname } = useLocation();
  const toShip = useQuery({ queryKey: ["admin-to-ship"], queryFn: () => adminToShip(), staleTime: 60_000, refetchInterval: 120_000 }).data ?? 0;
  const side = <Sidebar me={me} dark={dark} onTheme={toggleTheme} toShip={toShip} onNavigate={() => setOpen(false)} />;
  const bar = "relative grid min-h-14 place-items-center px-1 text-[13px] font-semibold text-[#a5a5ad] data-[status=active]:text-white data-[status=active]:shadow-[inset_0_3px_#d3202c]";
  return (
    <div className="zk-hide-vton flex min-h-screen bg-[var(--adm-page)] font-[family-name:var(--zk-body)] text-foreground">
      <a href="#adm-main" className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-50 focus:bg-background focus:p-3">Skip the menu</a>
      <aside className="print:hidden sticky top-0 hidden h-screen w-60 shrink-0 bg-[var(--adm-side)] text-[#f3f1ec] lg:block">{side}</aside>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="left" className="w-72 border-0 bg-[var(--adm-side)] p-0 text-[#f3f1ec]">
          <SheetTitle className="sr-only">Admin menu</SheetTitle>
          <SheetDescription className="sr-only">Navigate the admin panel</SheetDescription>
          {side}
        </SheetContent>
      </Sheet>
      <div className="min-w-0 flex-1">
        <main id="adm-main" className="mx-auto max-w-[1240px] px-4 py-4 pb-28 sm:px-8 sm:py-6 lg:pb-16 print:max-w-none print:p-0">
          <div className="mb-6 flex gap-3 print:hidden"><Finder /><Link to="/admin/products/$id" params={{ id: "new" }} className={`${btn} !min-h-11 shrink-0`}>Add product</Link></div>
          <div key={pathname} className="duration-200 animate-in fade-in slide-in-from-bottom-1 motion-reduce:animate-none"><Outlet /></div>
        </main>
      </div>
      <nav aria-label="Main pages" className="print:hidden fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 bg-[var(--adm-side)] pb-[env(safe-area-inset-bottom)] lg:hidden">
        <Link to="/admin" activeOptions={{ exact: true }} className={bar}>Home</Link>
        <Link to="/admin/orders" className={bar}>Orders{toShip > 0 && <Mark n={toShip} className="absolute right-1 top-1" />}</Link>
        <Link to="/admin/payments" className={bar}>Payments</Link>
        <Link to="/admin/inventory" className={bar}>Inventory</Link>
        <button type="button" onClick={() => setOpen(true)} aria-expanded={open} className={bar} data-status={["/admin", "/admin/payments", "/admin/inventory"].includes(pathname) || pathname.startsWith("/admin/orders") ? undefined : "active"}>Menu</button>
      </nav>
    </div>
  );
}

const Mark = ({ n, className = "" }: { n: number; className?: string }) => <b aria-label={`${n} to pack or ship`} className={`rounded-full bg-[#d3202c] px-2 text-xs leading-5 text-white ${className}`}>{n > 99 ? "99+" : n}</b>;

/** Finds an order, a person, a product or a page of the admin. */
function Finder() {
  const [q, setQ] = useState("");
  const [term, setTerm] = useState("");
  const [peek, setPeek] = useState<string | null>(null);
  const { pathname } = useLocation();
  useEffect(() => { const t = window.setTimeout(() => setTerm(q.trim()), 250); return () => window.clearTimeout(t); }, [q]);
  useEffect(() => { setQ(""); }, [pathname]);
  const res = useQuery({ queryKey: ["admin-search", term], enabled: term.length > 0, queryFn: () => adminSearch({ data: { q: term } }), staleTime: 30_000 });
  const t = q.trim().toLowerCase(), pages = t ? PAGES.filter((p) => `${p.label} ${p.also ?? ""}`.toLowerCase().includes(t)).slice(0, 4) : [];
  const d = res.data, none = t && t === term.toLowerCase() && !res.isFetching && !pages.length && !d?.orders.length && !d?.people.length && !d?.products.length;
  const row = "flex min-h-11 w-full items-center gap-2 rounded-md px-3 text-left text-sm hover:bg-muted focus-visible:bg-muted";
  const close = () => setQ("");
  return (
    <div className="relative min-w-0 flex-1" onKeyDown={(e) => { if (e.key === "Escape") close(); }} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) window.setTimeout(close, 150); }}>
      <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find an order, person, product or page" aria-label="Search the admin" className={`${inputCls} !min-h-11 !px-4`} />
      {t && (
        <div className="absolute inset-x-0 top-12 z-40 max-h-[70svh] overflow-auto rounded-lg border border-border bg-popover p-1.5 shadow-2xl" data-found>
          {pages.map((p) => <Link key={p.to} to={p.to} onClick={close} className={row}>Go to <b>{p.label}</b></Link>)}
          {d?.orders.map((o) => <button key={o.id} type="button" onClick={() => { setPeek(o.id); close(); }} className={row}><b>ZK{o.order_number}</b><span className="truncate">{o.customer_name || o.email}</span><span className="ml-auto text-muted-foreground">{inr(o.total)}</span></button>)}
          {d?.people.map((p) => <Link key={p.id} to="/admin/customers/$id" params={{ id: p.id }} onClick={close} className={row}><b className="truncate">{p.full_name || p.username || p.email}</b><span className="truncate text-muted-foreground">{p.username ? `@${p.username}` : p.email}</span></Link>)}
          {d?.products.map((p) => <Link key={p.id} to="/admin/products/$id" params={{ id: p.id }} onClick={close} className={row}><span className="truncate">{p.title}</span><span className="ml-auto text-muted-foreground">{p.status === "active" ? "Product" : p.status}</span></Link>)}
          {res.isFetching && !d && <p className="flex min-h-11 items-center px-3"><Loader2 className="h-4 w-4 animate-spin" /></p>}
          {none && <p className="p-3 text-sm">Nothing found. Try an order number or a name.</p>}
        </div>
      )}
      <OrderPeek id={peek} onClose={() => setPeek(null)} />
    </div>
  );
}

function Sidebar({ me, dark, onTheme, toShip, onNavigate }: { me: StaffSession; dark: boolean; onTheme: () => void; toShip: number; onNavigate: () => void }) {
  const storeUrl = window.location.hostname.startsWith("admin.") ? "https://zankyo.in" : "/";
  const link = "flex min-h-[38px] items-center rounded-[7px] px-3 text-[15px] font-medium hover:bg-[#26262a] data-[status=active]:bg-[#f3f1ec] data-[status=active]:font-bold data-[status=active]:text-[#101012]";
  const quiet = "min-h-10 text-left text-sm text-[#c9c9cf] underline underline-offset-4";
  return (
    <div className="flex h-full flex-col overflow-y-auto px-3 py-5">
      <img src={word} alt="ZANKYO" width={2400} height={292} className="mx-2.5 mb-4 h-[22px] w-auto self-start invert" />
      <nav aria-label="Admin">
        {NAV.map((g) => (
          <div key={g.group || "home"}>
            {g.group && <p className="px-3 pb-1 pt-4 text-[13px] text-[#a5a5ad]">{g.group}</p>}
            {g.items.map((n) => <Link key={n.to} to={n.to} activeOptions={{ exact: !!n.exact }} onClick={onNavigate} className={link}>{n.label}{n.to === "/admin/orders" && toShip > 0 && <Mark n={toShip} className="ml-auto" />}</Link>)}
          </div>
        ))}
      </nav>
      <div className="mt-auto grid px-3 pt-6">
        <p className="truncate text-sm font-semibold">{me.name}</p><p className="mb-1 truncate text-[13px] text-[#a5a5ad]">{me.roleName}</p>
        <a href={storeUrl} target="_blank" rel="noreferrer" className={`${quiet} flex items-center`}>Open the store</a>
        <button type="button" onClick={() => setAdminLook("old")} className={quiet}>Use the old look</button>
        <button type="button" onClick={onTheme} className={quiet}>{dark ? "Light look" : "Night look"}</button>
        <button type="button" onClick={() => signOut()} className={quiet}>Sign out</button>
      </div>
    </div>
  );
}

function AdminLogin() {
  return (
    <div className="grid min-h-screen place-items-center bg-[var(--adm-page)] px-4 font-[family-name:var(--zk-body)]">
      <div className="w-full max-w-sm space-y-5 rounded-2xl border border-border bg-background p-6 sm:p-8">
        <img src={word} alt="ZANKYO" width={2400} height={292} className="h-6 w-auto dark:invert" /><h1 className="text-2xl font-extrabold tracking-tight">Admin</h1>
        <p className="text-sm text-muted-foreground">Sign in with the email the store owner added you with.</p>
        <SignInPanel />
      </div>
    </div>
  );
}
