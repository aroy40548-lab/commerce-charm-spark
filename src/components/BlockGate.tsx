import type { ReactNode } from "react";
import { useLocation } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { signOut, useAuth } from "@/hooks/useAuth";
import { BAN_CSS, banBody } from "@/lib/banPage";
import { areaOf, blockText, isActive, type Block } from "@/lib/blocks";
import { getMyBlocks } from "@/lib/blocks.functions";

const KEY = "zk-blocks";
/** The last answer is kept, so a banned part never flashes open while the page loads. The server decides anyway. */
function lastKnown(id: string | undefined): Block[] | undefined {
  try { const v = JSON.parse(localStorage.getItem(KEY) ?? "null") as { id: string; list: Block[] } | null; return v && v.id === id ? v.list.filter((b) => isActive(b)) : undefined; } catch { return undefined; }
}

/** Puts the ban page in place of the part a person is banned from. On the account page all bans are listed. */
export function BlockGate({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const q = useQuery({
    queryKey: ["my-blocks", user?.id], enabled: !!user, staleTime: 5 * 60_000, retry: false, placeholderData: () => lastKnown(user?.id),
    queryFn: async () => {
      const list = await getMyBlocks();
      try { if (list.length) localStorage.setItem(KEY, JSON.stringify({ id: user?.id, list })); else localStorage.removeItem(KEY); } catch { /* private mode */ }
      return list;
    },
  });
  const list = user ? q.data ?? [] : [];
  const page = (b: Block, whole: boolean) => (
    <div className={whole ? "zkban" : "zkban part"} role={whole ? "alertdialog" : "alert"} aria-label="You're banned" data-ban={b.area} onClick={(e) => { if ((e.target as HTMLElement).closest("button")) void signOut(); }}>
      <style>{BAN_CSS}</style>
      <div style={{ display: "contents" }} dangerouslySetInnerHTML={{ __html: banBody(b, whole ? "<button type=button>Sign out</button>" : "") }} />
    </div>
  );
  // The server already shuts a banned browser. This is the same page for that account on any other one.
  const all = list.find((b) => b.area === "device");
  if (all) return page(all, true);
  const here = areaOf(pathname), part = here && list.find((b) => b.area === here);
  if (part) return page(part, false);
  return (
    <>
      {pathname === "/account" && list.length > 0 && (
        <div role="alert" className="bg-[#d3202c] px-4 py-3 text-white" data-block-bar>
          {list.map((b) => <p key={b.area} className="mx-auto max-w-3xl py-0.5 text-sm font-medium leading-6">{blockText(b)}</p>)}
        </div>
      )}
      {children}
    </>
  );
}
