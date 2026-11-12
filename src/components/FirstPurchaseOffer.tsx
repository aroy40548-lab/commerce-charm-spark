import { useEffect, useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight, Check, Copy } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { getMyOrderCount } from "@/lib/account.functions";
import { useAuth } from "@/hooks/useAuth";
import { useAnnouncement } from "@/hooks/useAnnouncement";
import { announcementStatus, endLabel } from "@/lib/announcement";

const LEGACY_SEEN_KEY = "zankyo-first20-seen";

type Countdown = {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
};

function getCountdown(endsAt: string | null, now: number): Countdown | null {
  if (!endsAt) return null;
  const remaining = Date.parse(endsAt) - now;
  if (remaining <= 0) return null;
  return {
    days: Math.floor(remaining / 86_400_000),
    hours: Math.floor((remaining / 3_600_000) % 24),
    minutes: Math.floor((remaining / 60_000) % 60),
    seconds: Math.floor((remaining / 1_000) % 60),
  };
}

function readSeen(key: string, legacy: boolean) {
  try {
    return !!window.localStorage.getItem(key) || (legacy && !!window.localStorage.getItem(LEGACY_SEEN_KEY));
  } catch {
    return false;
  }
}

/**
 * Top offer marquee + first-time buyer popup. Text, code, end time and the on/off switch
 * all come from Admin → Settings → Store details. Hides itself the moment the end time passes.
 */
export function FirstPurchaseOffer() {
  const offer = useAnnouncement();
  const { user, loading } = useAuth();
  const userId = user?.id ?? null;
  const [now, setNow] = useState(() => Date.now());
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const live = !!offer && announcementStatus(offer, now) === "live";
  const endsAt = offer?.endsAt ?? null;
  const countdown = useMemo(() => getCountdown(endsAt, now), [endsAt, now]);
  const code = offer?.code ?? "";
  // A new code or end date counts as a new offer, so shoppers see the popup once more.
  const seenKey = `zankyo-offer-seen:${code || offer?.text || ""}:${endsAt ?? ""}`;

  useEffect(() => {
    if (!live) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1_000);
    return () => window.clearInterval(timer);
  }, [live]);

  useEffect(() => {
    if (loading || !live || readSeen(seenKey, code === "FIRST20")) return;
    let cancelled = false;

    const decide = async () => {
      let hasPreviousOrder = false;
      if (userId) {
        try {
          hasPreviousOrder = (await getMyOrderCount()) > 0;
        } catch {
          return;
        }
      }
      if (!cancelled && !hasPreviousOrder) setOpen(true);
    };

    void decide();
    return () => {
      cancelled = true;
    };
  }, [live, userId, loading, seenKey, code]);

  if (!offer || !live) return null;

  const rememberOffer = () => {
    try { window.localStorage.setItem(seenKey, "1"); } catch { /* private mode */ }
  };

  const handleOpenChange = (nextOpen: boolean) => {
    setOpen(nextOpen);
    if (!nextOpen) rememberOffer();
  };

  const copyCode = async () => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(code);
      } else {
        const field = document.createElement("textarea");
        field.value = code;
        field.setAttribute("readonly", "");
        field.style.position = "fixed";
        field.style.opacity = "0";
        document.body.appendChild(field);
        field.select();
        const copiedSuccessfully = document.execCommand("copy");
        field.remove();
        if (!copiedSuccessfully) throw new Error("Copy failed");
      }
      setCopied(true);
      rememberOffer();
      toast.success(`${code} copied`);
      window.setTimeout(() => setCopied(false), 2_000);
    } catch {
      toast.error("Could not copy the code", { description: `Enter ${code} at checkout.` });
    }
  };

  const parts = [
    offer.tag,
    offer.text,
    code ? `Use ${code}` : "",
    endsAt ? `Ends ${endLabel(endsAt)}` : "",
  ].filter(Boolean);

  const countdownItems = countdown
    ? ([
        [countdown.days, "Days"],
        [countdown.hours, "Hrs"],
        [countdown.minutes, "Min"],
        [countdown.seconds, "Sec"],
      ] as const)
    : null;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="block w-full overflow-hidden border-b border-border bg-foreground py-2 text-background"
        aria-label={`${parts.join(". ")}. Open offer details`}
      >
        <span className="zk-offer-marquee flex w-max items-center whitespace-nowrap" aria-hidden="true">
          {Array.from({ length: 4 }).map((_, index) => (
            <span key={index} className="zk-label flex items-center gap-5 px-5 text-[10px] sm:text-[11px]">
              {parts.map((p, i) => (
                <span key={i} className="flex items-center gap-5">
                  {i > 0 && <span>//</span>}
                  <span>{p}</span>
                </span>
              ))}
              <span>✦</span>
            </span>
          ))}
        </span>
      </button>

      <Dialog open={open} onOpenChange={handleOpenChange}>
        <DialogContent className="max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-md overflow-y-auto rounded-lg border-border bg-background p-0 shadow-2xl [&>button]:text-background">
          <div className="border-b border-border bg-foreground px-6 py-3 text-background">
            <p className="zk-label text-[10px]">新規{offer.tag ? ` // ${offer.tag}` : ""}</p>
          </div>
          <div className="px-5 pb-6 pt-3 text-center sm:px-8 sm:pb-8">
            <p className="zk-label text-[10px] text-muted-foreground">New customer privilege</p>
            <DialogTitle className="zk-display mt-3 text-5xl leading-none sm:text-6xl">{offer.dialogTitle}</DialogTitle>
            <DialogDescription className="mx-auto mt-3 max-w-xs leading-6">
              {offer.dialogDesc || offer.text}
            </DialogDescription>

            {countdownItems && (
              <div className="mt-5 grid grid-cols-4 gap-1.5" role="timer" aria-label={endsAt ? `Offer ends ${endLabel(endsAt)}` : undefined}>
                {countdownItems.map(([value, label]) => (
                  <div key={label} className="border border-border bg-muted px-1 py-2.5">
                    <span className="block text-xl font-bold tabular-nums sm:text-2xl">{String(value).padStart(2, "0")}</span>
                    <span className="zk-label mt-1 block text-[8px] text-muted-foreground">{label}</span>
                  </div>
                ))}
              </div>
            )}

            {code && (
              <Button
                type="button"
                variant="outline"
                onClick={copyCode}
                className="mt-5 h-14 w-full justify-between rounded-none border-dashed px-4"
                aria-label={`Copy discount code ${code}`}
              >
                <span className="zk-label text-base">{code}</span>
                <span className="flex items-center gap-2 text-xs text-muted-foreground">
                  {copied ? <Check /> : <Copy />}
                  {copied ? "Copied" : "Tap to copy"}
                </span>
              </Button>
            )}

            <Button asChild size="lg" className="mt-3 h-12 w-full rounded-full">
              <Link
                to="/shop"
                search={{ q: undefined, category: undefined }}
                onClick={() => {
                  rememberOffer();
                  setOpen(false);
                }}
              >
                Shop now <ArrowRight />
              </Link>
            </Button>
            <p className="mt-3 text-[11px] text-muted-foreground">First order only. Terms apply.</p>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
