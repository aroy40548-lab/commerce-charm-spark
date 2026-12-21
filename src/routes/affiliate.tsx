import { useEffect, useState } from "react";
import { usePartnerRate } from "@/hooks/usePartnerRate";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { SignInPanel } from "@/components/SignInPanel";
import { useAuth } from "@/hooks/useAuth";
import { getAffiliateProgram, getMyAffiliate, joinAffiliate, updateMyPayout } from "@/lib/affiliate.functions";
import { productAffiliateLink } from "@/lib/reels";
import { useFeatures } from "@/hooks/useFeatures";
import { T } from "@/components/zk/content";
import { money, useItems } from "@/components/zk/item";
import { openPanel, zkToast } from "@/components/zk/ui";
import { TourButton } from "@/components/zk/Tour";

export const Route = createFileRoute("/affiliate")({
  head: () => ({
    meta: [
      { title: "Affiliate Partner program — ZANKYO" },
      { name: "description", content: "Share your ZANKYO link and earn commission on every order your friends place." },
      { property: "og:title", content: "Become a ZANKYO Affiliate Partner" },
      { property: "og:description", content: "Share your link, earn commission on every order." },
    ],
  }),
  component: AffiliatePage,
});

const STATUS: Record<string, string> = { pending: "Waiting for approval", approved: "Approved", paid: "Paid out", rejected: "Not eligible" };

function AffiliatePage() {
  const { user, loading } = useAuth();
  // A ZANKYO Club pass with a higher commission (Obsidian VIP 4%) shows everywhere on this page.
  const { rate, base, perk, program: p } = usePartnerRate();
  const program = { data: p };
  const days = p?.cookieDays ?? 365;
  return (
    <div className="page on wrap zk-hide-vton" id="p-affiliate">
      <header className="af-hero">
        <i aria-hidden="true" /><i aria-hidden="true" /><i aria-hidden="true" />
        <div><span className="mono"><T k="aff.eyebrow" /></span><h1 className="an"><T k="aff.title" vars={{ rate }} /></h1><p><T k="aff.text" vars={{ rate }} /></p>{perk && <p className="af-perk">★ {perk}: {rate}% instead of {base}%, while your pass is active</p>}</div>
        <b className="af-rate an" aria-hidden="true">{rate}%</b>
        <TourButton id="affiliate" className="btn o sm af-tut">? How it works</TourButton>
      </header>
      <div id="aff">
        {loading ? <p className="note">Loading…</p>
          : program.data && !program.data.enabled ? <p>The affiliate program is paused right now. Check back soon.</p>
          : user ? <Dashboard rate={rate} days={days} />
          : <div className="af-two"><Pitch rate={rate} days={days} /><div className="af-card af-join"><h2 className="an"><T k="aff.join" /></h2><p className="note">Sign in to get your own code and links.</p><SignInPanel /></div></div>}
      </div>
    </div>
  );
}

/** How it works, and what it could bring. */
function Pitch({ rate, days }: { rate: number; days: number }) {
  const { items } = useItems();
  const [n, setN] = useState(10);
  const price = items.length ? Math.round(items.reduce((s, i) => s + i.price, 0) / items.length) : 0;
  return (
    <div className="af-pitch">
      <ol className="af-steps">
        {[["Pick a piece", "Every product gets your own link."], ["Share it", "Story, reel, WhatsApp or your bio."], [`Earn ${rate}%`, `On that piece, for ${days} days after the click.`]].map(([a, b], i) => <li key={a}><span className="an">{i + 1}</span><div><b>{a}</b><small>{b}</small></div></li>)}
      </ol>
      {price > 0 && (
        <div className="af-card af-calc">
          <label htmlFor="af-n">If people buy <b>{n}</b> {n === 1 ? "piece" : "pieces"} a month through you</label>
          <input id="af-n" type="range" min={1} max={100} value={n} onChange={(e) => setN(Number(e.target.value))} style={{ "--v": `${((n - 1) / 99) * 100}%` } as React.CSSProperties} />
          <p><strong className="an">{money((n * price * rate) / 100)}</strong><small>at our average price of {money(price)}. An example, not a promise.</small></p>
        </div>
      )}
    </div>
  );
}

function CopyButton({ value, label, className = "btn sm" }: { value: string; label: string; className?: string }) {
  const [done, setDone] = useState(false);
  useEffect(() => { if (!done) return; const t = window.setTimeout(() => setDone(false), 1600); return () => window.clearTimeout(t); }, [done]);
  const copy = async () => { try { await navigator.clipboard.writeText(value); setDone(true); } catch { window.prompt("Copy this", value); } };
  return <button type="button" className={`${className} af-copy`} data-done={done || undefined} onClick={() => void copy()}><span>{label}</span><span aria-live="polite">{done ? "Copied ✓" : ""}</span></button>;
}

function Dashboard({ rate: defaultRate, days }: { rate: number; days: number }) {
  const qc = useQueryClient();
  const reelsOn = useFeatures().reels;
  const { items } = useItems();
  const me = useQuery({ queryKey: ["my-affiliate"], queryFn: () => getMyAffiliate() });
  const [busy, setBusy] = useState(false);
  const [find, setFind] = useState("");
  const [all, setAll] = useState(false);
  const refresh = () => qc.invalidateQueries({ queryKey: ["my-affiliate"] });

  if (me.isLoading) return <p className="note">Loading…</p>;
  if (me.isError) return <p role="alert">Couldn't load your partner page. Please refresh.</p>;
  if (!me.data) {
    return (
      <div className="af-two">
        <Pitch rate={defaultRate} days={days} />
        <form className="af-card af-join" id="join" onSubmit={async (e) => {
          e.preventDefault();
          const upi = String(new FormData(e.currentTarget).get("u") ?? "").trim();
          setBusy(true);
          try { await joinAffiliate({ data: upi ? { upi } : {} }); await refresh(); zkToast("Your link is ready!"); }
          catch (err) { toast.error(err instanceof Error ? err.message : "Couldn't create your link"); }
          finally { setBusy(false); }
        }}>
          <h2 className="an"><T k="aff.join" /></h2>
          <p className="note">Get your own code and link. It takes one tap.</p>
          <label className="af-field">UPI ID for payouts <small>(you can add it later)</small><input name="u" maxLength={80} placeholder="name@upi" autoComplete="off" /></label>
          <button className="btn r" disabled={busy}>{busy ? "One moment…" : "Become a partner"}</button>
        </form>
      </div>
    );
  }

  const { affiliate: a, totals, commissions, memberRate, memberTierName } = me.data;
  const baseRate = a.commission_rate != null ? Number(a.commission_rate) : defaultRate;
  const rate = memberRate != null && memberRate > baseRate ? memberRate : baseRate;
  const found = items.filter((i) => i.name.toLowerCase().includes(find.trim().toLowerCase()));
  const list = all || find ? found : found.slice(0, 8);
  const linkOf = (id: string) => productAffiliateLink(window.location.origin, id, a.code);
  const earned = totals.pending + totals.approved + totals.paid;

  return (
    <>
      {a.status !== "active" && <p role="alert" className="af-card">Your affiliate account is paused. Contact help@zankyo.in.</p>}
      <div className="af-top">
        <section className="af-pass" aria-label="Your partner code">
          <i aria-hidden="true" /><i aria-hidden="true" />
          <small className="mono">Your code</small><strong className="an">{a.code}</strong>
          <p>You earn {rate}% on every piece you share{rate !== baseRate && memberTierName ? `, a ${memberTierName} perk` : ""}.</p>
          <CopyButton value={a.code} label="Copy code" className="btn sm" />
        </section>
        <section className="af-card af-money" aria-label="Your earnings">
          <small className="mono">Earned so far</small><strong className="an">{money(earned)}</strong>
          <div className="af-bar" aria-hidden="true">{earned > 0 && ([["p", totals.paid], ["a", totals.approved], ["w", totals.pending]] as const).map(([k, v]) => <i key={k} data-k={k} style={{ flexGrow: v }} />)}</div>
          <dl>{([["p", "Paid out", totals.paid], ["a", "Approved", totals.approved], ["w", "Waiting", totals.pending]] as const).map(([k, l, v]) => <div key={k}><dt data-k={k}>{l}</dt><dd>{money(v)}</dd></div>)}</dl>
        </section>
        <section className="af-card af-nums" aria-label="Your reach"><div><strong className="an">{a.clicks}</strong><small>Link visits</small></div><div><strong className="an">{totals.orders}</strong><small>{totals.orders === 1 ? "Order" : "Orders"}</small></div></section>
      </div>

      <section>
        <div className="af-h"><h2 className="an">Your product links</h2><input type="search" value={find} onChange={(e) => setFind(e.target.value)} placeholder="Search products" aria-label="Search products" /></div>
        <p className="note">A link credits you for {days} days after each click, on the product it points to.{reelsOn && <> Want more reach? <Link to="/reels/studio"><b>Post a reel</b></Link>: tagged products credit you too.</>}</p>
        <div className="af-links">
          {list.map((i) => (
            <article key={i.id}>
              <button type="button" className="af-ph" onClick={() => openPanel({ kind: "product", id: i.id })} aria-label={`View ${i.name}`}><img src={i.img} alt="" loading="lazy" decoding="async" /><span>Earn {money((i.price * rate) / 100)}</span></button>
              <b>{i.name}</b><small>{money(i.price)}</small>
              <div><CopyButton value={linkOf(i.id)} label="Copy link" /><a className="btn o sm" href={`https://wa.me/?text=${encodeURIComponent(`${i.name} on ZANKYO: ${linkOf(i.id)}`)}`} target="_blank" rel="noopener noreferrer" aria-label={`Share ${i.name} on WhatsApp`}>WhatsApp</a></div>
            </article>
          ))}
        </div>
        {!list.length && <p className="note">No product matches.</p>}
        {!find && found.length > 8 && <p className="af-more"><button type="button" className="btn o" onClick={() => setAll(!all)}>{all ? "Show fewer" : `Show all ${found.length} products`}</button></p>}
      </section>

      <div className="af-two af-end">
        <section>
          <div className="af-h"><h2 className="an">Commission history</h2></div>
          {commissions.length === 0 ? <p className="af-card note">No orders yet. Share your link to get started.</p> : <ul className="af-hist">{commissions.map((c) => (
            <li key={c.id}><div><b>{c.order}</b><small>{c.products.length ? `${c.products.join(", ")}${c.fromReel ? " (reel)" : ""} · ` : ""}{c.rate}% of {money(c.orderAmount)} · {new Date(c.createdAt).toLocaleDateString("en-IN")}</small></div><div><b>{money(c.amount)}</b><span data-s={c.status}>{STATUS[c.status] ?? c.status}</span></div></li>
          ))}</ul>}
        </section>
        <form className="af-card af-join" onSubmit={async (e) => {
          e.preventDefault();
          try { await updateMyPayout({ data: { upi: String(new FormData(e.currentTarget).get("u") ?? "") } }); zkToast("Payout details saved"); void refresh(); }
          catch (err) { toast.error(err instanceof Error ? err.message : "Couldn't save"); }
        }}>
          <h2 className="an">Payout</h2><p className="note">Approved commission is sent to this UPI ID.</p>
          <label className="af-field">UPI ID<input name="u" defaultValue={a.payout_upi ?? ""} placeholder="name@upi" maxLength={80} autoComplete="off" /></label><button className="btn">Save</button>
        </form>
      </div>
    </>
  );
}
