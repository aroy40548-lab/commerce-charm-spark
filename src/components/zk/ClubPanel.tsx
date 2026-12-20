import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { SignInPanel } from "@/components/SignInPanel";
import { MemberBadge } from "@/components/club/MemberBadge";
import { tierPerks } from "@/components/club/perks";
import { useMembership } from "@/hooks/useMembership";
import { createMembershipOrder, verifyMembershipPayment } from "@/lib/membership.functions";
import { durationLabel } from "@/lib/membership";
import { loadRazorpay, type RazorpayResponse } from "@/lib/razorpayCheckout";
import { money } from "@/components/zk/item";
import { closePanel, zkToast } from "@/components/zk/ui";

/** One place to join the Club: product page, bar, account, try-on lock. Paid through Razorpay. */
export function ClubPanel({ tierId }: { tierId: string | null }) {
  const club = useMembership();
  const qc = useQueryClient();
  const [picked, setPicked] = useState<string | null>(tierId);
  const [busy, setBusy] = useState(false);
  const tiers = club.tiers;
  const chosen = tiers.find((t) => t.id === picked) ?? club.headline ?? tiers[0] ?? null;
  const opts = { freeShipping: club.program?.freeShipping ?? true, earlyAccess: club.program?.earlyAccess ?? true };

  const done = (name: string) => {
    zkToast(`Welcome to ${name}! Member prices are on.`);
    void qc.invalidateQueries({ queryKey: ["club-mine"] });
    void qc.invalidateQueries({ queryKey: ["quote"] });
    void qc.invalidateQueries({ queryKey: ["my-drop-access"] });
    closePanel();
  };
  const join = async () => {
    if (!chosen) return;
    setBusy(true);
    try {
      const res = await createMembershipOrder({ data: { tierId: chosen.id } });
      if (res.kind === "done") { done(chosen.name); return; }
      if (!(await loadRazorpay()) || !window.Razorpay) throw new Error("Couldn't load the payment window. Check your connection and try again.");
      const rzp = new window.Razorpay({
        key: res.keyId, amount: res.amount, currency: "INR", name: "ZANKYO Club", description: res.tierName,
        order_id: res.razorpayOrderId, prefill: { email: res.email }, theme: { color: "#111111" },
        handler: async (r: RazorpayResponse) => {
          try {
            await verifyMembershipPayment({ data: { membershipId: res.membershipId, ...r } });
            done(res.tierName);
          } catch (err) {
            zkToast(err instanceof Error ? err.message : "We couldn't confirm the payment. If money was taken, contact help@zankyo.in.");
          } finally { setBusy(false); }
        },
        modal: { ondismiss: () => setBusy(false) },
      });
      rzp.on("payment.failed", () => zkToast("Payment failed. Please try again."));
      rzp.open();
    } catch (err) {
      zkToast(err instanceof Error ? err.message : "Couldn't start the payment");
      setBusy(false);
    }
  };

  return (
    <div className="club">
      <h2 className="an">ZANKYO <i>Club</i></h2>
      <p className="note">Member prices on every piece, applied automatically at checkout. No codes.{club.member && <> You are on <b>{club.member.tier.name}</b>, {club.member.daysLeft} days left.</>}</p>
      {club.member ? <p style={{ marginTop: 16 }}><button type="button" className="btn" onClick={closePanel}>Start shopping</button></p>
        : !club.live ? (
          <p style={{ margin: "14px 0" }}>{club.program?.status === "scheduled" && club.program.startsAt
            ? `Passes go on sale ${new Date(club.program.startsAt).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}.`
            : "Passes aren't on sale right now. Check back soon."}</p>
        ) : <>
          <div className="tiers">
            {tiers.map((t) => (
              <button type="button" key={t.id} className={`tier ${t.badge === "obsidian" ? "vip" : t.badge}`} onClick={() => setPicked(t.id)} aria-pressed={t.id === chosen?.id}>
                <span className="tn"><i className="ti"><MemberBadge badge={t.badge} /></i> {t.name}</span>
                <b className="an">{money(t.price)}</b><small>for {durationLabel(t.durationDays)}</small>
                {t.discountPerItem > 0 && <strong>{money(t.discountPerItem)} off every item</strong>}
                {t.vaultAccess && <em>Best value</em>}
              </button>
            ))}
          </div>
          {chosen && <ul className="perks">{tierPerks(chosen, opts).map((p) => <li key={p}>{p}</li>)}</ul>}
          {club.signedIn
            ? <button type="button" className="btn cjoin" onClick={() => void join()} disabled={busy || !chosen}>{busy ? "Opening payment…" : chosen ? `Join ${chosen.name} for ${money(chosen.price)}` : "Choose a pass"}</button>
            : <div className="box" style={{ marginTop: 14 }}><p className="note" style={{ marginBottom: 12 }}>Sign in first so your pass is saved to your account.</p><SignInPanel /></div>}
          <p className="cfine">One-time payment by Razorpay. No auto-renewal. Discount applies to each item, never below ₹0.</p>
        </>}
    </div>
  );
}
