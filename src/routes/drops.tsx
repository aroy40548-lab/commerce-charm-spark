import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { listDrops } from "@/lib/drops.functions";
import { getMyDropAccess } from "@/lib/membership.functions";
import { dropOpensAt, earlyLabel } from "@/lib/membership";
import { useAuth } from "@/hooks/useAuth";
import { openClub, useMembership } from "@/hooks/useMembership";
import { ProductGrid } from "@/components/ProductCard";
import { SectionHead } from "@/components/zk/SectionHead";
import { T, useContent } from "@/components/zk/content";
import { pad, useItems } from "@/components/zk/item";
import { zkToast } from "@/components/zk/ui";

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

const when = (iso: string) => new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });

function useNow() {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => { setNow(Date.now()); const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  return now;
}

function Countdown({ at, now }: { at: string; now: number | null }) {
  const ms = Math.max(0, Date.parse(at) - (now ?? Date.parse(at)));
  const parts: Array<[number, string]> = [[Math.floor(ms / 864e5), "DAYS"], [Math.floor(ms / 36e5) % 24, "HRS"], [Math.floor(ms / 6e4) % 60, "MIN"], [Math.floor(ms / 1e3) % 60, "SEC"]];
  return <div className="cd">{parts.map(([n, l]) => <div key={l}><b key={now === null ? "x" : n} className={now === null ? "" : "fl"}>{now === null ? "--" : pad(n)}</b><small>{l}</small></div>)}</div>;
}

function Drops() {
  const q = useQuery({ queryKey: ["drops"], queryFn: () => listDrops() });
  const { user } = useAuth();
  const club = useMembership();
  const { items } = useItems();
  const { text } = useContent();
  const access = useQuery({ queryKey: ["my-drop-access", user?.id], enabled: !!user, queryFn: () => getMyDropAccess() });
  const early = access.data?.earlyHours ?? 0;
  const now = useNow();
  // Vault drops (VIP only) sit alongside public ones, in date order.
  const drops = [...(access.data?.vault ?? []), ...(q.data ?? [])].sort((a, b) => Date.parse(a.drop_at) - Date.parse(b.drop_at));
  const earlyTiers = club.tiers.filter((t) => t.earlyDropHours > 0 || t.vaultAccess);
  return (
    <div className="page on wrap" id="p-drops">
      <div className="pt">
        <span className="mono"><T k="drops.eyebrow" /></span>
        <h1 className="an"><T k="drops.title" /></h1>
        <p><T k="drops.text" /></p>
        <Countdown at={`${text("drops.date")}:00+05:30`} now={now} />
        <form id="notify" className="row" onSubmit={(e) => {
          e.preventDefault();
          const mail = String(new FormData(e.currentTarget).get("e") ?? "");
          window.location.href = `mailto:help@zankyo.in?subject=${encodeURIComponent("Notify me: Drop 001")}&body=${encodeURIComponent(`Please tell me when Drop 001 goes live.\nMy email: ${mail}`)}`;
          zkToast("Opening your email app. Press send there.");
        }}>
          <input name="e" type="email" required placeholder="Your email" aria-label="Email" style={{ maxWidth: 300, background: "var(--z-paper)", border: "1px solid var(--z-line)", padding: 13 }} /><button className="btn r"><T k="drops.btn" /></button>
        </form>
        {club.member && early > 0 && <p className="note" style={{ marginTop: 14 }}>★ {club.member.tier.name}: you can shop every drop {earlyLabel(early)} before everyone else.</p>}
        {!club.member && club.live && club.program?.earlyAccess && earlyTiers.length > 0 && <p className="note" style={{ marginTop: 14 }}>★ <button type="button" className="lnk" onClick={() => openClub(earlyTiers[earlyTiers.length - 1]?.id)}>ZANKYO Club</button> members shop drops early{earlyTiers.some((t) => t.vaultAccess) ? " and unlock the Vault's VIP-only pieces" : ""}.</p>}
      </div>
      {drops.length > 0 && <>
        <SectionHead title="Upcoming" red="drops" style={{ marginTop: 50 }} />
        <div className="links zk-drops">
          {drops.map((d) => {
            const opensAt = early > 0 ? dropOpensAt(d.drop_at, early) : d.drop_at;
            const live = now !== null && Date.parse(opensAt) <= now;
            return (
              <article className="box" key={d.id}>
                {d.image_url && <img src={d.image_url} alt={d.title} loading="lazy" />}
                <span className="mono">{when(d.drop_at)}{d.vip_only ? " · Vault, VIP only" : ""}</span>
                <h3 className="an">{d.title}</h3>
                {d.description && <p className="note">{d.description}</p>}
                {early > 0 && !live && <p className="note">Opens for you {when(opensAt)}</p>}
                {live ? (d.product_handle ? <Link className="btn r" to="/product/$handle" params={{ handle: d.product_handle }}>{now !== null && Date.parse(d.drop_at) > now ? "Member early access →" : "Live now. Shop →"}</Link> : <p className="mono">Live now</p>) : <Countdown at={opensAt} now={now} />}
                {!live && d.whatsapp_url && <a className="btn o sm" href={d.whatsapp_url} target="_blank" rel="noopener noreferrer">VIP early access on WhatsApp</a>}
              </article>
            );
          })}
        </div>
      </>}
      <SectionHead k="vault" style={{ marginTop: 50 }}><span className="mono"><T k="vault.note" /></span></SectionHead>
      <ProductGrid items={items.filter((i) => i.tags.includes("vault"))} empty="The vault is empty." />
    </div>
  );
}
