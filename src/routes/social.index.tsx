import { useEffect, useRef } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useInfiniteQuery } from "@tanstack/react-query";
import { Avatar } from "@/components/social/Avatar";
import { useMyProfile } from "@/components/ProfileEditor";
import { ArrowRight, Crown, PlusSquare } from "lucide-react";
import { SlashLoader } from "@/components/zk/Flair";
import { T } from "@/components/zk/content";
import { useAuth } from "@/hooks/useAuth";
import { PostCardView, ReelTileView } from "@/components/social/PostCard";
import { TrendingTags } from "@/components/social/Hashtags";
import { StoryRail } from "@/components/social/StoryRail";
import { useStoryViewer } from "@/components/social/stories";
import { listSocialFeed } from "@/lib/social.functions";

export const Route = createFileRoute("/social/")({
  head: () => ({
    meta: [
      { title: "ZANKYO Social — Fits, reels and the community" },
      { name: "description", content: "See photos and reels from the ZANKYO community, follow creators and shop their fits." },
      { property: "og:title", content: "ZANKYO Social" },
      { property: "og:description", content: "Photos and reels from the ZANKYO streetwear community." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Feed,
});

function Feed() {
  const { user } = useAuth();
  const feed = useInfiniteQuery({
    queryKey: ["social-feed", user?.id ?? null],
    queryFn: ({ pageParam }) => listSocialFeed({ data: { seen: pageParam } }),
    initialPageParam: [] as string[],
    getNextPageParam: (last, pages) => (last.more ? pages.flatMap((p) => p.items.map((i) => i.key)).slice(-600) : undefined),
    staleTime: 5 * 60_000,
    refetchOnWindowFocus: false,
  });
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = end.current; if (!el) return;
    const io = new IntersectionObserver(([e]) => { if (e?.isIntersecting && feed.hasNextPage && !feed.isFetchingNextPage) void feed.fetchNextPage(); }, { rootMargin: "800px 0px" });
    io.observe(el); return () => io.disconnect();
  }, [feed.hasNextPage, feed.isFetchingNextPage, feed]);

  const items = feed.data?.pages.flatMap((p) => p.items) ?? [];
  return (
    <div className="mx-auto grid w-full max-w-xl pb-6 lg:max-w-5xl lg:grid-cols-[minmax(0,36rem)_minmax(0,1fr)] lg:gap-10">
    <div className="min-w-0">
      <div className="zks-strip" aria-hidden="true"><div>{Array.from({ length: 8 }, (_, i) => <span key={i}><T k="soc.strip1" /><b>✦</b><T k="soc.strip2" /><b>✦</b><T k="soc.strip3" /><b>✦</b></span>)}</div></div>
      <StoryRail />
      <div className="lg:hidden"><WeekCard /></div>
      {feed.isLoading && <div className="grid min-h-[50vh] place-items-center"><SlashLoader /></div>}
      {feed.isError && <p className="p-6 text-center text-sm text-muted-foreground">Couldn't load the feed. Try again.</p>}
      {!feed.isLoading && !items.length && !feed.isError && (
        <div className="p-10 text-center">
          <p className="zk-display text-3xl">Nothing here yet</p>
          <p className="mt-2 text-sm text-muted-foreground">Post the first fit on ZANKYO Social.</p>
          <button type="button" onClick={() => useStoryViewer.setState({ create: true })} className="zk-label mt-5 inline-flex min-h-11 items-center gap-2 rounded-full bg-foreground px-6 text-xs text-background"><PlusSquare className="h-4 w-4" /> Create</button>
        </div>
      )}
      {items.map((it, i) => it.type === "post" ? <PostCardView key={it.key} post={it.post} eager={i === 0} /> : <ReelTileView key={it.key} reel={it.reel} />)}
      <div ref={end} />
      {feed.isFetchingNextPage && <p className="my-6 text-center"><SlashLoader /></p>}
      {!feed.hasNextPage && items.length > 0 && <p className="py-8 text-center text-xs text-muted-foreground">You're all caught up.</p>}
    </div>
    <aside className="hidden lg:block"><div className="sticky top-4 space-y-4 pt-4"><Me /><WeekCard /><TrendingTags className="rounded-2xl border border-border p-4" /></div></aside>
    </div>
  );
}

function WeekCard() {
  return <Link to="/social/fit-of-the-week" className="zks-week mx-3 my-3 flex lg:mx-0 items-center justify-between gap-3 px-4 py-4"><i /><i /><i /><span className="relative"><span className="zk-label block text-[10px] opacity-80"><T k="soc.tag" /></span><span className="zk-display mt-1 block text-3xl leading-none"><T k="soc.title" /></span></span><span className="relative flex items-center gap-3"><Crown className="zks-crown h-8 w-8" aria-hidden="true" /><ArrowRight className="h-5 w-5" aria-hidden="true" /></span></Link>;
}

/** Laptop side card: your profile, or an invitation to join. */
function Me() {
  const { user } = useAuth();
  const me = useMyProfile();
  const p = me.data;
  return (
    <div className="rounded-2xl border border-border p-4">
      {user && p?.username ? (
        <Link to="/u/$username" params={{ username: p.username }} className="flex items-center gap-3"><Avatar url={p.avatarUrl} label={p.username} size="h-12 w-12 text-lg" /><span className="min-w-0"><b className="block truncate text-sm">{p.username}</b><span className="block truncate text-sm text-muted-foreground">{p.fullName}</span></span></Link>
      ) : <p className="text-sm">Join ZANKYO Social to like, comment, post and earn from the pieces you tag.</p>}
      {user ? <button type="button" onClick={() => useStoryViewer.setState({ create: true })} className="zk-label mt-4 flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-accent text-xs text-accent-foreground"><PlusSquare className="h-4 w-4" /> Create</button>
        : <Link to="/auth" search={{ next: "/social" }} className="zk-label mt-4 flex min-h-11 w-full items-center justify-center rounded-full bg-foreground text-xs text-background">Create account</Link>}
    </div>
  );
}
