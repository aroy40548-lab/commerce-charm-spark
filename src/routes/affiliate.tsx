import { useState } from "react";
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
import { zkToast } from "@/components/zk/ui";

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
const upiBox = { maxWidth: 440, marginTop: 16 } as const;

function AffiliatePage() {
  const { user, loading } = useAuth();
  const program = useQuery({ queryKey: ["affiliate-program"], queryFn: () => getAffiliateProgram() });
  const rate = program.data?.rate ?? 2;
  return (
    <div className="page on wrap zk-hide-vton" id="p-affiliate">
      <div className="pt"><span className="mono"><T k="aff.eyebrow" /></span><h1 className="an"><T k="aff.title" vars={{ rate }} /></h1><p><T k="aff.text" vars={{ rate }} /></p></div>
      <div id="aff">
        {loading ? <p className="note">Loading…</p>
          : !user ? <div className="box" style={{ maxWidth: 440 }}><h2 className="an" style={{ fontSize: 32, lineHeight: 1.04, marginBottom: 10 }}><T k="aff.join" /></h2><p className="note" style={{ margin: "4px 0 14px" }}>Sign in to get your own code and links.</p><SignInPanel /></div>
          : program.data && !program.data.enabled ? <p>The affiliate program is paused right now. Check back soon.</p>
          : <Dashboard rate={rate} />}
      </div>
    </div>
  );
}

function Dashboard({ rate: defaultRate }: { rate: number }) {
  const qc = useQueryClient();
  const reelsOn = useFeatures().reels;
  const { items } = useItems();
  const me = useQuery({ queryKey: ["my-affiliate"], queryFn: () => getMyAffiliate() });
  const [busy, setBusy] = useState(false);
  const [find, setFind] = useState("");
  const refresh = () => qc.invalidateQueries({ queryKey: ["my-affiliate"] });

  if (me.isLoading) return <p className="note">Loading…</p>;
  if (me.isError) return <p role="alert">Couldn't load your partner page. Please refresh.</p>;
  if (!me.data) {
    return (
      <form className="box" id="join" style={{ maxWidth: 440 }} onSubmit={async (e) => {
        e.preventDefault();
        const upi = String(new FormData(e.currentTarget).get("u") ?? "").trim();
        setBusy(true);
        try { await joinAffiliate({ data: upi ? { upi } : {} }); await refresh(); zkToast("Your link is ready!"); }
        catch (err) { toast.error(err instanceof Error ? err.message : "Couldn't create your link"); }
        finally { setBusy(false); }
      }}>
        <h2 className="an" style={{ fontSize: 32, lineHeight: 1.04, marginBottom: 10 }}><T k="aff.join" /></h2>
        <p className="note" style={{ margin: "4px 0 10px" }}>Get your own code and link.</p>
        <div className="fm" style={{ margin: 0 }}><label>UPI ID<input name="u" maxLength={80} placeholder="name@upi" /></label><button className="btn r" disabled={busy}>{busy ? "One moment…" : "Become a partner"}</button></div>
      </form>
    );
  }

  const { affiliate: a, totals, commissions, memberRate, memberTierName } = me.data;
  const baseRate = a.commission_rate != null ? Number(a.commission_rate) : defaultRate;
  const rate = memberRate != null && memberRate > baseRate ? memberRate : baseRate;
  const list = items.filter((i) => i.name.toLowerCase().includes(find.trim().toLowerCase())).slice(0, 40);
  const linkOf = (id: string) => productAffiliateLink(window.location.origin, id, a.code);
  const copy = async (id: string) => { try { await navigator.clipboard.writeText(linkOf(id)); zkToast("Link copied"); } catch { window.prompt("Copy this link", linkOf(id)); } };

  return (
    <>
      {rate !== defaultRate && <p className="note"><b>Your special rate: {rate}%</b> on every product you share{rate !== baseRate && memberTierName ? `, a ${memberTierName} perk` : ""}.</p>}
      {a.status !== "active" && <p role="alert">Your affiliate account is paused. Contact help@zankyo.in.</p>}
      <div className="stats">
        {([["Link visits", a.clicks], ["Orders", totals.orders], ["Waiting approval", money(totals.pending)], ["Approved", money(totals.approved)], ["Paid out", money(totals.paid)]] as const).map(([l, v]) => <div key={l}><small>{l}</small><b>{v}</b></div>)}
      </div>
      <div className="box">
        <small className="mono">Your product links</small>
        <p className="note">Code {a.code} · Your link credits you for 365 days after each click, on the product it points to.{reelsOn && <> Want more reach? <Link to="/reels/studio"><b>Post a reel</b></Link>: tagged products credit you too.</>}</p>
        <input value={find} onChange={(e) => setFind(e.target.value)} placeholder="Search products" aria-label="Search products" style={{ width: "100%", marginTop: 10 }} />
      </div>
      <div className="links" style={{ marginTop: 16 }}>
        {list.map((i) => (
          <div className="li" key={i.id}><img src={i.img} alt="" loading="lazy" /><div><b>{i.name}</b><br /><small>You earn {money((i.price * rate) / 100)}</small></div>
            <div className="r"><button type="button" onClick={() => void copy(i.id)}>Copy link</button><br /><a className="mono" href={`https://wa.me/?text=${encodeURIComponent(`${i.name} on ZANKYO: ${linkOf(i.id)}`)}`} target="_blank" rel="noopener noreferrer">WhatsApp</a></div></div>
        ))}
      </div>
      <form className="box" style={upiBox} onSubmit={async (e) => {
        e.preventDefault();
        try { await updateMyPayout({ data: { upi: String(new FormData(e.currentTarget).get("u") ?? "") } }); zkToast("Payout details saved"); void refresh(); }
        catch (err) { toast.error(err instanceof Error ? err.message : "Couldn't save"); }
      }}>
        <div className="fm" style={{ margin: 0 }}><label>Payout UPI ID<input name="u" defaultValue={a.payout_upi ?? ""} placeholder="name@upi" /></label><button className="btn sm">Save</button></div>
      </form>
      <h2 className="an" style={{ fontSize: 40, margin: "40px 0 10px" }}>Commission history</h2>
      {commissions.length === 0 ? <p>No orders yet. Share your link to get started.</p> : commissions.map((c) => (
        <div className="li" key={c.id}>
          <div><b>{c.order} · {money(c.amount)}</b><br /><small>{c.products.length ? `${c.products.join(", ")}${c.fromReel ? " (reel)" : ""} · ` : ""}{c.rate}% of {money(c.orderAmount)} · {new Date(c.createdAt).toLocaleDateString("en-IN")}</small></div>
          <div className="r"><small className="mono">{STATUS[c.status] ?? c.status}</small></div>
        </div>
      ))}
    </>
  );
}
