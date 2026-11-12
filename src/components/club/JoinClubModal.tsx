import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Check, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { SignInPanel } from "@/components/SignInPanel";
import { MemberBadge } from "@/components/club/MemberBadge";
import { OPEN_CLUB_EVENT, useMembership } from "@/hooks/useMembership";
import { createMembershipOrder, verifyMembershipPayment } from "@/lib/membership.functions";
import { durationLabel } from "@/lib/membership";
import { tierPerks } from "@/components/club/perks";
import { formatMoney } from "@/lib/catalog";
import { loadRazorpay, type RazorpayResponse } from "@/lib/razorpayCheckout";

/** One sheet for joining the Club from anywhere: product page, banner, account, try-on lock. */
export function JoinClubModal() {
  const [open, setOpen] = useState(false);
  const [tierId, setTierId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const club = useMembership();
  const qc = useQueryClient();

  useEffect(() => {
    const on = (e: Event) => {
      const want = (e as CustomEvent<{ tierId?: string }>).detail?.tierId;
      setTierId(want ?? null);
      setOpen(true);
    };
    window.addEventListener(OPEN_CLUB_EVENT, on);
    return () => window.removeEventListener(OPEN_CLUB_EVENT, on);
  }, []);

  const tiers = club.tiers;
  const chosen = tiers.find((t) => t.id === tierId) ?? club.headline ?? tiers[0] ?? null;
  const opts = { freeShipping: club.program?.freeShipping ?? true, earlyAccess: club.program?.earlyAccess ?? true };

  const done = (name: string) => {
    toast.success(`Welcome to ${name}! Member prices are on.`, { position: "top-center" });
    qc.invalidateQueries({ queryKey: ["club-mine"] });
    qc.invalidateQueries({ queryKey: ["quote"] });
    qc.invalidateQueries({ queryKey: ["my-drop-access"] });
    setOpen(false);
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
            toast.error(err instanceof Error ? err.message : "We couldn't confirm the payment. If money was taken, contact help@zankyo.in.");
          } finally { setBusy(false); }
        },
        modal: { ondismiss: () => setBusy(false) },
      });
      rzp.on("payment.failed", () => toast.error("Payment failed. Please try again."));
      rzp.open();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't start the payment");
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!busy) setOpen(o); }}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="zk-display text-3xl">ZANKYO Club</DialogTitle>
          <DialogDescription>Member prices on every piece, applied automatically at checkout. No codes.</DialogDescription>
        </DialogHeader>

        {club.member ? (
          <div className="zk-club-box rounded-2xl p-4 text-sm">
            <p className="flex items-center gap-2 font-semibold"><MemberBadge badge={club.member.tier.badge} /> You're a {club.member.tier.name} member</p>
            <p className="mt-1 text-muted-foreground">{club.member.daysLeft} days left. Member prices are already on for you.</p>
          </div>
        ) : !club.live ? (
          <p className="rounded-2xl bg-muted px-4 py-3 text-sm text-muted-foreground">
            {club.program?.status === "scheduled" && club.program.startsAt
              ? `Passes go on sale ${new Date(club.program.startsAt).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}.`
              : "Passes aren't on sale right now. Check back soon."}
          </p>
        ) : (
          <>
            <div role="radiogroup" aria-label="Choose a pass" className="grid gap-3 sm:grid-cols-3">
              {tiers.map((t) => {
                const on = chosen?.id === t.id;
                return (
                  <button
                    key={t.id} type="button" role="radio" aria-checked={on} onClick={() => setTierId(t.id)}
                    className={`flex flex-col rounded-2xl border p-4 text-left transition-colors ${on ? "zk-club-box border-[#D4AF37] ring-1 ring-[#D4AF37]" : "border-border hover:border-foreground/40"}`}
                  >
                    <span className="flex items-center gap-1.5 text-sm font-semibold"><MemberBadge badge={t.badge} className="h-4 w-4" />{t.name}</span>
                    <span className="mt-2 text-2xl font-bold">{formatMoney(t.price)}</span>
                    <span className="text-xs text-muted-foreground">for {durationLabel(t.durationDays)}</span>
                    {t.discountPerItem > 0 && <span className="zk-club-gold mt-2 text-sm font-semibold">{formatMoney(t.discountPerItem)} off every item</span>}
                    {t.vaultAccess && <span className="zk-label mt-2 w-fit rounded-full px-2 py-0.5 text-[9px] zk-club-pill">Best value</span>}
                  </button>
                );
              })}
            </div>

            {chosen && (
              <ul className="mt-1 grid gap-1.5 text-sm sm:grid-cols-2">
                {tierPerks(chosen, opts).map((p) => (
                  <li key={p} className="flex gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-[#B8941F]" /> {p}</li>
                ))}
              </ul>
            )}

            {!club.signedIn ? (
              <div className="rounded-2xl border border-border p-4">
                <p className="mb-3 text-sm text-muted-foreground">Sign in first so your pass is saved to your account.</p>
                <SignInPanel />
              </div>
            ) : (
              <button
                type="button" onClick={join} disabled={busy || !chosen}
                className="zk-label flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-foreground text-xs text-background active:opacity-80 disabled:opacity-60"
              >
                {busy && <Loader2 className="h-4 w-4 animate-spin" />}
                {chosen ? `Join ${chosen.name} for ${formatMoney(chosen.price)}` : "Choose a pass"}
              </button>
            )}
            <p className="text-center text-[11px] text-muted-foreground">One-time payment by Razorpay. No auto-renewal. Discount applies to each item, never below ₹0.</p>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
