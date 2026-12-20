import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { TrendingTags } from "@/components/social/Hashtags";
import { TileGrid } from "@/components/social/ProfileGrid";
import { SlashLoader } from "@/components/zk/Flair";
import { useStoryViewer } from "@/components/social/stories";
import { cleanTag, shortCount, tagOk } from "@/lib/hashtags";
import { tagPage } from "@/lib/hashtags.functions";

export const Route = createFileRoute("/tag/$tag")({
  head: ({ params }) => {
    const tag = cleanTag(params.tag).slice(0, 30);
    return { meta: [
      { title: `#${tag} — ZANKYO Social` }, { name: "description", content: `Fits and reels tagged #${tag} by the ZANKYO community.` },
      { property: "og:title", content: `#${tag} on ZANKYO Social` }, { property: "og:description", content: `See every fit tagged #${tag}.` },
      { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
    ] };
  },
  component: TagRoute,
});

function TagRoute() {
  const tag = cleanTag(Route.useParams().tag), ok = tagOk(tag);
  const q = useQuery({ queryKey: ["tag-page", tag], enabled: ok, queryFn: () => tagPage({ data: { tag } }), staleTime: 60_000 });
  const n = q.data?.tiles.length ?? 0;
  return (
    <div className="mx-auto grid w-full max-w-xl gap-8 pb-8 lg:max-w-5xl lg:grid-cols-[minmax(0,1fr)_280px] lg:gap-10 lg:pt-6">
      <div className="min-w-0">
        <header className="zkt-head relative overflow-hidden px-5 py-7 text-white lg:rounded-3xl">
          <i aria-hidden="true" /><i aria-hidden="true" />
          <h1 className="zk-display relative break-words text-5xl leading-none sm:text-6xl">#{tag}</h1>
          <p className="relative mt-2 text-sm text-white/85">{q.isLoading ? "Loading…" : `${shortCount(n)}${n === 90 ? "+" : ""} ${n === 1 ? "post" : "posts"}`}</p>
          {ok && <button type="button" onClick={() => useStoryViewer.setState({ create: true, tag })} className="zk-label relative mt-5 inline-flex min-h-11 items-center gap-2 rounded-full bg-white px-5 text-xs text-black transition-transform active:scale-95"><Plus className="h-4 w-4" /> Post with #{tag}</button>}
        </header>
        <div className="mt-1">
          {q.isLoading && <p className="grid min-h-40 place-items-center"><SlashLoader /></p>}
          {q.data && <TileGrid tiles={q.data.tiles} />}
          {(!ok || (q.data && !n)) && <p className="px-5 py-14 text-center text-sm text-muted-foreground">Nobody has used this hashtag yet. Yours can be the first post.</p>}
          {q.isError && <p className="px-5 py-14 text-center text-sm text-muted-foreground">Couldn't load this hashtag. <Link to="/social" className="underline">Back to Social</Link></p>}
        </div>
      </div>
      <aside className="px-4 lg:px-0"><TrendingTags className="lg:sticky lg:top-6" /></aside>
    </div>
  );
}
