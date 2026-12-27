import { useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { SignInPanel } from "@/components/SignInPanel";
import { useMembership } from "@/hooks/useMembership";
import { createMembershipOrder, verifyMembershipPayment } from "@/lib/membership.functions";
import type { PublicTier } from "@/lib/membership";
import { loadRazorpay, type RazorpayResponse } from "@/lib/razorpayCheckout";
import { ClubCards } from "@/components/zk/ClubCards";
import { joined } from "@/components/zk/motion";
import { closePanel, zkToast } from "@/components/zk/ui";

/** One place to join the Club: product page, bar, account, try-on lock. Paid through Razorpay. */
export function ClubPanel({ tierId }: { tierId: string | null }) {
  const club = useMembership();
  const qc = useQueryClient();
  const [picked, setPicked] = useState<string | null>(tierId);
  const [busy, setBusy] = useState(false);
  const signIn = useRef<HTMLDivElement>(null);
  const tiers = club.tiers;
  const opts = { freeShipping: club.program?.freeShipping ?? true, earlyAccess: club.program?.earlyAccess ?? true };

  const done = (name: string) => {
    zkToast(`Welcome to ${name}! Member prices are on.`);
    void qc.invalidateQueries({ queryKey: ["club-mine"] });
    void qc.invalidateQueries({ queryKey: ["quote"] });
    void qc.invalidateQueries({ queryKey: ["my-drop-access"] });
    closePanel();
    joined(name);
  };
  const join = async (chosen: PublicTier) => {
    setPicked(chosen.id);
    // Not signed in: the sign-in box is right below the passes.
    if (!club.signedIn) { requestAnimationFrame(() => signIn.current?.scrollIntoView({ behavior: "smooth", block: "nearest" })); return; }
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
    <div className="club clubw">
      <h2 className="an">ZANKYO <i>Club</i></h2>
      <p className="note">Member prices come off by themselves at checkout, on the number of pieces your pass has each month. No codes.{club.member && <> You are on <b>{club.member.tier.name}</b>, {club.member.daysLeft} days left.</>}</p>
      {club.member ? <p style={{ marginTop: 16 }}><button type="button" className="btn" onClick={closePanel}>Start shopping</button></p>
        : !club.live ? (
          <p style={{ margin: "14px 0" }}>{club.program?.status === "scheduled" && club.program.startsAt
            ? `Passes go on sale ${new Date(club.program.startsAt).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}.`
            : "Passes aren't on sale right now. Check back soon."}</p>
        ) : <>
          <ClubCards tiers={tiers} opts={opts} picked={club.signedIn ? picked : null} busy={busy} onPick={(t) => void join(t)} />
          {!club.signedIn && picked && <div className="box" ref={signIn} style={{ marginTop: 14 }}><p className="note" style={{ marginBottom: 12 }}>Sign in first so your pass is saved to your account.</p><SignInPanel /></div>}
          <p className="cfine">One-time payment by Razorpay. No auto-renewal. Discount applies to each item, never below ₹0.</p>
        </>}
    </div>
  );
}
