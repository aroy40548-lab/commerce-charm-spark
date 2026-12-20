import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Crown } from "lucide-react";
import { SlashLoader } from "@/components/zk/Flair";
import { T } from "@/components/zk/content";
import { PostCardView } from "@/components/social/PostCard";
import { fitOfTheWeek } from "@/lib/social.functions";

export const Route = createFileRoute("/social/fit-of-the-week")({
  head: () => ({
    meta: [
      { title: "Fit of the Week — ZANKYO Social" },
      { name: "description", content: "The most-liked ZANKYO fits of the last 7 days. Post yours and climb the board." },
      { property: "og:title", content: "Fit of the Week — ZANKYO Social" },
      { property: "og:description", content: "Top-voted streetwear fits from the ZANKYO community this week." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: FitOfTheWeek,
});

function FitOfTheWeek() {
  const q = useQuery({ queryKey: ["fit-of-the-week"], queryFn: () => fitOfTheWeek(), staleTime: 60_000 });
  const list = q.data ?? [];
  return (
    <div className="mx-auto w-full max-w-xl px-3 py-4 pb-8">
      <div className="zks-week px-5 py-7"><i /><i /><i />
        <p className="zk-label relative text-[11px] opacity-85"><T k="soc.tag" /> · last 7 days</p>
        <h1 className="zk-display relative mt-1 pr-12 text-[2.6rem] leading-none sm:text-5xl"><T k="soc.title" /></h1>
        <Crown className="zks-crown absolute right-5 top-6 h-10 w-10" aria-hidden="true" />
      </div>
      <p className="mt-3 text-sm text-muted-foreground"><T k="soc.text" /></p>
      {q.isLoading && <p className="mt-10 text-center"><SlashLoader /></p>}
      {!q.isLoading && !list.length && (
        <div className="py-14 text-center">
          <p className="text-sm text-muted-foreground">No fits on the board yet this week.</p>
          <Link to="/social/new" className="zk-label mt-4 inline-flex min-h-11 items-center bg-foreground px-6 text-xs text-background">Post your fit</Link>
        </div>
      )}
      {list.map((p, i) => (
        <div key={p.id} className="mt-5">
          <div className="mb-1 flex items-center gap-2 px-1">
            <span className={`zk-display text-2xl ${i === 0 ? "text-accent" : ""}`}>#{i + 1}</span>
            {i === 0 && <Crown className="zks-crown h-6 w-6 text-accent" />}
            <span className="text-xs text-muted-foreground">{p.likes} likes</span>
          </div>
          <div className={i === 0 ? "zks-first" : ""}><PostCardView post={p} eager={i === 0} /></div>
        </div>
      ))}
    </div>
  );
}
