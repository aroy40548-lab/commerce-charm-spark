import { Link, useLocation } from "@tanstack/react-router";
import { useFeatures } from "@/hooks/useFeatures";
import { ALL } from "@/components/zk/item";
import { openPanel } from "@/components/zk/ui";
import { BagIcon, ChatIcon, GridIcon, HomeIcon, PlusIcon } from "@/components/zk/Icons";

/** Opens the bag from anywhere: window.dispatchEvent(new Event(OPEN_BAG_EVENT)). */
export const OPEN_BAG_EVENT = "zk-open-bag";

/** Phone tab bar. Tabs follow the admin feature switches. */
export function BottomTabBar() {
  const { pathname } = useLocation();
  const f = useFeatures();
  const on = (p: string) => (pathname === p || (p !== "/" && pathname.startsWith(`${p}/`)) ? "page" : undefined);
  return (
    <div className="tabs" id="tabs" role="navigation" aria-label="Main tabs">
      <Link to="/" activeProps={{}} aria-current={on("/")}><HomeIcon />Home</Link>
      <Link to="/shop" search={ALL} activeProps={{}} aria-current={on("/shop")}><GridIcon />Shop</Link>
      {f.social ? <Link to="/social" activeProps={{}} aria-current={on("/social")}><ChatIcon />Social</Link> : f.reels && <Link to="/reels" activeProps={{}} aria-current={on("/reels")}><ChatIcon />Reels</Link>}
      {f.affiliates && <Link to="/affiliate" activeProps={{}} aria-current={on("/affiliate")}><PlusIcon />Earn</Link>}
      <button type="button" onClick={() => openPanel({ kind: "bag" })}><BagIcon />Bag</button>
    </div>
  );
}
