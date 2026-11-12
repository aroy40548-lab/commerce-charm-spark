import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { listDrops } from "@/lib/drops.functions";
import { getMyDropAccess } from "@/lib/membership.functions";
import { dropOpensAt, earlyLabel } from "@/lib/membership";
import { useAuth } from "@/hooks/useAuth";
import { openClub, useMembership } from "@/hooks/useMembership";
import { MemberBadge } from "@/components/club/MemberBadge";

export const Route = createFileRoute("/drops")({
  head: () => ({
    meta: [
      { title: "Upcoming Drops & Vault — ZANKYO" },
      { name: "description", content: "Countdown to the next ZANKYO streetwear drop. Join the VIP WhatsApp list for early access." },
      { property: "og:title", content: "Upcoming Drops & Vault — ZANKYO" },
      { property: "og:description", content: "Limited ZANKYO drops. Set your alarm, join VIP early access." },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://zankyo.in/drops" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Drops,
});

function useNow() {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => { setNow(Date.now()); const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  return now;
}

function Countdown({ at, now }: { at: string; now: number | null }) {
  const ms = Math.max(0, Date.parse(at) - (now ?? Date.parse(at)));
  const parts: Array<[number, string]> = [[Math.floor(ms / 864e5), "Days"], [Math.floor(ms / 36e5) % 24, "Hrs"], [Math.floor(ms / 6e4) % 60, "Min"], [Math.floor(ms / 1e3) % 60, "Sec"]];
  return (
    <div className="mt-4 grid grid-cols-4 gap-2">
      {parts.map(([n, l]) => (
        <div key={l} className="border border-border py-3 text-center">
          <div className="zk-display text-3xl tabular-nums">{now === null ? "--" : String(n).padStart(2, "0")}</div>
          <div className="zk-label text-[10px] text-muted-foreground">{l}</div>
        </div>
      ))}
    </div>
  );
}

function Drops() {
  const q = useQuery({ queryKey: ["drops"], queryFn: () => listDrops() });
  const { user } = useAuth();
  const club = useMembership();
  const access = useQuery({ queryKey: ["my-drop-access", user?.id], enabled: !!user, queryFn: () => getMyDropAccess() });
  const early = access.data?.earlyHours ?? 0;
  const now = useNow();
  // Vault drops (VIP only) sit alongside public ones, in date order.
  const drops = [...(access.data?.vault ?? []), ...(q.data ?? [])].sort((a, b) => Date.parse(a.drop_at) - Date.parse(b.drop_at));
  const earlyTiers = club.tiers.filter((t) => t.earlyDropHours > 0 || t.vaultAccess);
  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <p className="zk-label text-xs text-accent">The Vault</p>
      <h1 className="zk-display mt-1 text-5xl sm:text-6xl">Upcoming Drops</h1>
      <p className="mt-2 max-w-xl text-sm text-muted-foreground">Limited runs. When it's gone, it's gone. Join VIP for early access before the public drop.</p>
      {club.member && early > 0 && (
        <p className="zk-club-box mt-5 flex w-fit items-center gap-2 rounded-full px-4 py-2 text-sm">
          <MemberBadge badge={club.member.tier.badge} /> {club.member.tier.name}: you can shop every drop {earlyLabel(early)} before everyone else.
        </p>
      )}
      {!club.member && club.live && club.program?.earlyAccess && earlyTiers.length > 0 && (
        <button type="button" onClick={() => openClub(earlyTiers[earlyTiers.length - 1]?.id)} className="zk-club-box mt-5 rounded-2xl px-4 py-3 text-left text-sm">
          <b className="zk-club-gold">ZANKYO Club</b> members shop drops early{earlyTiers.some((t) => t.vaultAccess) ? " and unlock the Vault's VIP-only pieces" : ""}. <span className="underline">See passes</span>
        </button>
      )}
      {q.isLoading && <Loader2 className="mt-10 h-6 w-6 animate-spin text-muted-foreground" />}
      {!q.isLoading && !drops.length && <p className="mt-12 text-sm text-muted-foreground">No drops announced right now. Follow us on Instagram so you don't miss the next one.</p>}
      <div className="mt-8 grid gap-6 sm:grid-cols-2">
        {drops.map((d) => {
          const opensAt = early > 0 ? dropOpensAt(d.drop_at, early) : d.drop_at;
          const live = now !== null && Date.parse(opensAt) <= now;
          const vault = "vip_only" in d && d.vip_only;
          return (
            <article key={d.id} className={`border bg-card ${vault ? "border-[#D4AF37]" : "border-border"}`}>
              {d.image_url && <img src={d.image_url} alt={d.title} loading="lazy" className={`aspect-[4/5] w-full object-cover ${live ? "" : "brightness-75"}`} />}
              <div className="p-4">
                <p className="zk-label text-[11px] text-muted-foreground">{new Date(d.drop_at).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}</p>
                {vault && <p className="zk-label zk-club-pill mt-2 w-fit rounded-full px-2 py-0.5 text-[10px]">Vault · VIP only</p>}
                {early > 0 && !live && <p className="zk-club-gold mt-1 text-xs font-semibold">Opens for you {new Date(opensAt).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}</p>}
                <h2 className="zk-display mt-1 text-3xl">{d.title}</h2>
                {d.description && <p className="mt-1 text-sm text-muted-foreground">{d.description}</p>}
                {live ? (
                  d.product_handle
                    ? <a href={`/product/${d.product_handle}`} className="zk-label mt-4 flex min-h-11 items-center justify-center bg-accent text-xs text-accent-foreground">{now !== null && Date.parse(d.drop_at) > now ? "Member early access — Shop" : "Live now — Shop"}</a>
                    : <p className="zk-label mt-4 text-xs text-accent">Live now</p>
                ) : <Countdown at={opensAt} now={now} />}
                {!live && d.whatsapp_url && <a href={d.whatsapp_url} target="_blank" rel="noopener noreferrer" className="zk-label mt-3 flex min-h-11 items-center justify-center border border-foreground text-xs">Get VIP early access on WhatsApp</a>}
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
