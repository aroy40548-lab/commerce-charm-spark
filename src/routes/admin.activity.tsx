import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useInfiniteQuery } from "@tanstack/react-query";
import { adminActivity } from "@/lib/admin/settings.functions";
import { Empty, PageHeader, Spinner, btnGhost, dateTime } from "@/components/admin/ui";

export const Route = createFileRoute("/admin/activity")({ component: Activity });

/** Who of the team changed what, and when. */
function Activity() {
  const [actor, setActor] = useState("");
  const q = useInfiniteQuery({ queryKey: ["admin-activity", actor], initialPageParam: null as string | null, queryFn: ({ pageParam }) => adminActivity({ data: { before: pageParam, actor } }), getNextPageParam: (l) => (l.more ? l.rows.at(-1)?.created_at ?? null : null), retry: false });
  const rows = q.data?.pages.flatMap((p) => p.rows) ?? [];
  return (
    <div>
      <PageHeader title="Team activity" subtitle="Every change made in the admin, with who and when. Steps of an order are in that order's timeline." />
      {actor && <p className="mb-3 text-sm">Only {actor}. <button type="button" className="underline underline-offset-4" onClick={() => setActor("")}>Show everybody</button></p>}
      {q.isLoading ? <Spinner /> : q.isError ? <Empty>{q.error.message}</Empty> : q.data?.pages[0]?.ready === false ? <Empty>This starts after the database update (safety.sql).</Empty> : !rows.length ? <Empty>Nothing was changed yet.</Empty> : (
        <ul className="divide-y divide-border border-t-2 border-foreground">
          {rows.map((r) => (
            <li key={r.id} className="grid gap-x-4 py-3 text-[15px] sm:grid-cols-[150px_minmax(0,1fr)_auto]">
              <span className="text-sm text-muted-foreground">{dateTime(r.created_at)}</span>
              <span className="min-w-0"><b className="font-bold">{r.what}</b>{r.detail && <span className="block break-words text-sm text-muted-foreground">{r.detail}</span>}</span>
              <button type="button" onClick={() => setActor(r.actor)} className="text-left text-sm underline-offset-4 hover:underline">{r.actor}</button>
            </li>
          ))}
        </ul>
      )}
      {q.hasNextPage && <button type="button" onClick={() => void q.fetchNextPage()} className={`${btnGhost} mt-4`}>Show older</button>}
    </div>
  );
}
