import { useEffect, useRef } from "react";
import { Link, useLocation } from "@tanstack/react-router";
import { OPEN_BAG_EVENT } from "@/components/BottomTabBar";
import { OPEN_CLUB_EVENT } from "@/hooks/useMembership";
import { useMenu } from "@/components/Navbar";
import { BagPanel, WishPanel } from "@/components/zk/BagPanel";
import { ClubPanel } from "@/components/zk/ClubPanel";
import { LookPanel } from "@/components/zk/LookPanel";
import { ProductPanel } from "@/components/zk/ProductPanel";
import { looksFrom } from "@/components/zk/looks";
import { useContent } from "@/components/zk/content";
import { SearchPanel } from "@/components/zk/Find";
import { useItems } from "@/components/zk/item";
import { closePanel, openPanel, useUi } from "@/components/zk/ui";

function MenuPanel() {
  const menu = useMenu();
  const row = { fontSize: 44, padding: "6px 0", borderBottom: "1px solid var(--z-line)" } as const;
  return (
    <div style={{ clear: "both", display: "grid", gap: 2 }}>
      {menu.map((m) => <Link key={m.to} to={m.to} onClick={closePanel} className="an" style={row}>{m.long ?? m.label}</Link>)}
      <Link to="/account" onClick={closePanel} className="an" style={row}>My orders</Link>
    </div>
  );
}

const SHAPE = { product: "modal", look: "modal lk", club: "modal", search: "top", bag: "drawer", wish: "drawer", menu: "drawer" } as const;

/** The one popup layer of the store: product, bag, saved, search, Club, looks and the phone menu. */
export function Overlay() {
  const { panel, message } = useUi();
  const { pathname } = useLocation();
  const { items, loading } = useItems();
  const content = useContent();
  const box = useRef<HTMLDivElement>(null);
  const back = useRef<HTMLElement | null>(null);
  const key = panel ? (panel.kind === "product" ? `product:${panel.id}` : panel.kind === "look" ? `look:${panel.index}` : panel.kind) : "";
  const open = !!panel;

  useEffect(() => {
    const bag = () => openPanel({ kind: "bag" });
    const club = (e: Event) => openPanel({ kind: "club", tierId: (e as CustomEvent<{ tierId?: string }>).detail?.tierId ?? null });
    window.addEventListener(OPEN_BAG_EVENT, bag);
    window.addEventListener(OPEN_CLUB_EVENT, club);
    return () => { window.removeEventListener(OPEN_BAG_EVENT, bag); window.removeEventListener(OPEN_CLUB_EVENT, club); };
  }, []);
  // A new page always starts with the popup closed.
  useEffect(() => closePanel(), [pathname]);

  useEffect(() => {
    if (!open) return;
    back.current = document.activeElement as HTMLElement | null;
    document.body.style.overflow = "hidden";
    const on = (e: KeyboardEvent) => {
      // Payment and sign-in windows sit on top and handle their own keys.
      if (e.key === "Escape") { closePanel(); return; }
      if (e.key !== "Tab" || !box.current?.contains(document.activeElement)) return;
      const f = [...box.current.querySelectorAll<HTMLElement>("a[href],button:not([disabled]),input,select,textarea,summary")].filter((x) => x.offsetParent);
      const a = f[0], z = f[f.length - 1];
      if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z?.focus(); }
      else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a?.focus(); }
    };
    document.addEventListener("keydown", on);
    return () => { document.removeEventListener("keydown", on); document.body.style.overflow = ""; back.current?.focus?.({ preventScroll: true }); };
  }, [open]);
  useEffect(() => {
    if (!key || !box.current) return;
    box.current.scrollTop = 0;
    (box.current.querySelector<HTMLElement>("#live") ?? box.current.querySelector<HTMLElement>(".x"))?.focus({ preventScroll: true });
  }, [key]);

  const product = panel?.kind === "product" ? items.find((i) => i.id === panel.id) : undefined;
  return (
    <>
      <div className={`ov${open ? " on" : ""}`} id="ov" role="dialog" aria-modal="true" aria-label="Store panel" hidden={!open} onClick={(e) => { if (e.target === e.currentTarget) closePanel(); }}>
        {panel && (
          <div className={`panel ${SHAPE[panel.kind]}`} id="panel" ref={box}>
            <button type="button" className="x" onClick={closePanel} aria-label="Close">✕</button>
            {panel.kind === "product" && (product ? <ProductPanel key={product.id} item={product} items={items} /> : <p style={{ padding: 24 }}>{loading ? "Loading…" : "This piece isn't available."}</p>)}
            {panel.kind === "look" && <LookPanel looks={looksFrom(items, content.text, content.url)} index={panel.index} />}
            {panel.kind === "club" && <ClubPanel key={panel.tierId ?? ""} tierId={panel.tierId} />}
            {panel.kind === "search" && <SearchPanel items={items} loading={loading} />}
            {panel.kind === "bag" && <BagPanel />}
            {panel.kind === "wish" && <WishPanel items={items} />}
            {panel.kind === "menu" && <MenuPanel />}
          </div>
        )}
      </div>
      <div className={`toast mono${message ? " on" : ""}`} id="toast" role="status">{message}</div>
    </>
  );
}
