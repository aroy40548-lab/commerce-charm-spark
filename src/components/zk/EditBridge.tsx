import { useEffect } from "react";
import { useNavigate } from "@tanstack/react-router";
import { cleanContent } from "@/lib/storeContent";
import { useEditing, useLoadedContent } from "@/components/zk/content";
import { closePanel } from "@/components/zk/ui";

export const PLAY_INTRO_EVENT = "zk-play-intro";
/** Edit Store runs on the same site or on admin.<site>; messages from anywhere else are ignored. */
const fromAdmin = (origin: string) => origin === window.location.origin || origin === `${window.location.protocol}//admin.${window.location.host}`;

/** Lets Admin → Edit Store show unsaved edits inside its preview frame. Does nothing for shoppers. */
export function EditBridge() {
  const navigate = useNavigate();
  useEffect(() => {
    if (window.parent === window) return;
    let admin = "";
    const on = (e: MessageEvent) => {
      if (e.source !== window.parent || !fromAdmin(e.origin) || typeof e.data?.zk !== "string") return;
      admin = e.origin;
      if (e.data.zk === "content") useEditing.setState({ data: cleanContent(e.data.data), picking: !!e.data.picking });
      if (e.data.zk === "content") document.documentElement.classList.toggle("zk-picking", !!e.data.picking);
      if (e.data.zk === "go" && typeof e.data.path === "string" && e.data.path.startsWith("/")) { closePanel(); void navigate({ to: e.data.path }); }
      if (e.data.zk === "intro") window.dispatchEvent(new Event(PLAY_INTRO_EVENT));
      if (e.data.zk === "show") {
        const el = document.querySelector<HTMLElement>(`[data-edit="${CSS.escape(String(e.data.k))}"]`);
        el?.scrollIntoView({ block: "center", behavior: "smooth" });
        el?.animate([{ outline: "3px solid #d3202c", outlineOffset: "4px" }, { outline: "3px solid transparent", outlineOffset: "10px" }], { duration: 1400 });
      }
    };
    const click = (e: MouseEvent) => {
      if (!admin || !useEditing.getState().picking) return;
      // Photos can sit under other layers, so look through everything at the pointer.
      const hit = (e.target as Element | null)?.closest?.("[data-edit]") ?? document.elementsFromPoint(e.clientX, e.clientY).find((x) => x.matches("[data-edit]"));
      if (!hit) return;
      e.preventDefault(); e.stopPropagation();
      window.parent.postMessage({ zk: "pick", k: hit.getAttribute("data-edit") }, admin);
    };
    window.addEventListener("message", on);
    document.addEventListener("click", click, true);
    // Says nothing private, so it may go to any parent; the reply is checked above.
    window.parent.postMessage({ zk: "ready" }, "*");
    return () => { window.removeEventListener("message", on); document.removeEventListener("click", click, true); };
  }, [navigate]);
  return null;
}

/** Small bar that shows you are looking at the test store. */
export function TestBar() {
  const { version } = useLoadedContent();
  const editing = useEditing((s) => !!s.data);
  if (version !== "test" || editing) return null;
  const leave = () => { document.cookie = "zk_preview=; path=/; max-age=0; samesite=lax"; window.location.href = "/"; };
  return <div className="zk-testbar mono" role="status"><span>Test store. Shoppers don't see this.</span><button type="button" onClick={leave}>Go to main store</button></div>;
}
