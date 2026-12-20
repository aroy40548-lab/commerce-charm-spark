import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { T, useContent } from "@/components/zk/content";
import { getAndroidApp } from "@/lib/app.functions";
import { useFeatures } from "@/hooks/useFeatures";
import { ALL } from "@/components/zk/item";
import { openPanel } from "@/components/zk/ui";

function AndroidLink() {
  const on = useFeatures().android_app;
  const q = useQuery({ queryKey: ["android-app"], queryFn: () => getAndroidApp(), staleTime: 10 * 60_000, enabled: on });
  if (!on || !q.data?.url) return null;
  return <a href={q.data.url} download rel="noopener noreferrer" title={q.data.notes ?? undefined}>Android app{q.data.version ? ` v${q.data.version}` : ""}</a>;
}

export function Footer() {
  const f = useFeatures();
  const { photo, text } = useContent();
  return (
    <footer className="z"><div className="wrap">
      <div>
        <Link className="logo" to="/" aria-label="ZANKYO home"><img data-asset="word_light" {...photo("logo.light")} alt="ZANKYO" /></Link>
        <p className="note" style={{ color: "#999", maxWidth: 300 }}><T k="foot.line" /></p>
      </div>
      <div className="mono">
        <h3>Shop</h3>
        <Link to="/shop" search={ALL}>All products</Link>
        <Link to="/collections">Collections</Link>
        {f.drops && <Link to="/drops">Drops</Link>}
        <Link to="/unboxing">Unboxing // 001</Link>
        <button type="button" onClick={() => openPanel({ kind: "club", tierId: null })}>ZANKYO Club</button>
      </div>
      <div className="mono">
        <h3>Community</h3>
        {f.social && <Link to="/social">Social</Link>}
        {f.affiliates && <Link to="/affiliate">Earn with ZANKYO</Link>}
        <Link to="/about">About</Link>
        <Link to="/blog">Journal</Link>
        <a href={text("foot.insta")} target="_blank" rel="noopener noreferrer">Instagram</a>
        <a href={text("foot.wa")} target="_blank" rel="noopener noreferrer">WhatsApp community</a>
      </div>
      <div className="mono">
        <h3>Support</h3>
        <Link to="/account">My orders</Link>
        <Link to="/returns">Return &amp; Refund</Link>
        <Link to="/terms">Terms</Link>
        <a href={`mailto:${text("foot.email")}`}><T k="foot.email" /></a>
        <span style={{ color: "#8d8d92", display: "block", padding: "5px 0" }}><T k="foot.dispatch" /></span>
        <AndroidLink />
        <Link to="/admin">Owner panel</Link>
      </div>
    </div></footer>
  );
}
