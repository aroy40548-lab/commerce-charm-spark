import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Loader2, Search } from "lucide-react";
import { PeopleList } from "@/components/PeopleList";
import { TrendingTags, useTags } from "@/components/social/Hashtags";
import { TileGrid, TileWall } from "@/components/social/ProfileGrid";
import { cleanTag } from "@/lib/hashtags";
import { searchProfiles } from "@/lib/profile.functions";
import { searchPosts } from "@/lib/social.functions";

type Tab = "people" | "posts" | "reels" | "tags";
type SocialSearch = { q?: string | undefined; tab?: Tab | undefined };

export const Route = createFileRoute("/search")({
  validateSearch: (s: Record<string, unknown>): SocialSearch => ({
    // "2024" in the address arrives as a number.
    q: (typeof s["q"] === "string" || typeof s["q"] === "number") && s["q"] !== "" ? String(s["q"]).slice(0, 40) : undefined,
    tab: (["people", "posts", "reels", "tags"] as const).find((t) => t === s["tab"]),
  }),
  head: () => ({
    meta: [
      { title: "Search — ZANKYO Social" },
      { name: "description", content: "Search ZANKYO Social: people, posts, reels, pieces and hashtags." },
      { property: "og:title", content: "Find people on ZANKYO" },
      { property: "og:description", content: "Search ZANKYO creators and follow their reels." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: SearchPage,
});

const TABS = [["all", "All"], ["people", "People"], ["posts", "Posts"], ["reels", "Reels"], ["tags", "Tags"]] as const;

/** A wall of posts and reels first; people, posts, reels and hashtags as you type. The address keeps the search, so Back returns to it. */
function SearchPage() {
  const { q: saved = "", tab = "all" } = Route.useSearch();
  const navigate = Route.useNavigate();
  const [q, setQ] = useState(saved);
  const term = saved.trim(), tag = term.startsWith("#");
  useEffect(() => {
    const v = q.trim();
    if (v === saved) return;
    const t = setTimeout(() => void navigate({ search: (s) => ({ ...s, q: v || undefined }), replace: true, resetScroll: false }), 300);
    return () => clearTimeout(t);
  }, [q, saved, navigate]);
  const people = useQuery({ queryKey: ["people-search", term], enabled: !tag, queryFn: () => searchProfiles({ data: { q: term } }), staleTime: 60_000, placeholderData: keepPreviousData });
  const found = useQuery({ queryKey: ["post-search", term], queryFn: () => searchPosts({ data: { q: term } }), staleTime: 60_000, placeholderData: keepPreviousData });
  const tags = useTags(cleanTag(term)).data ?? [];
  const ppl = tag ? [] : people.data ?? [], posts = found.data?.posts ?? [], reels = found.data?.reels ?? [];
  const busy = found.isFetching || people.isFetching, waiting = q.trim() !== term || busy;
  const n = { all: posts.length + reels.length + (term ? ppl.length + tags.length : 0), people: ppl.length, posts: posts.length, reels: reels.length, tags: tags.length }[tab];

  return (
    <div className="mx-auto w-full max-w-3xl pb-10 lg:pt-6">
      <h1 className="sr-only">Search</h1>
      <div className="sticky top-14 z-20 bg-background/95 pt-3 backdrop-blur-xl lg:top-0">
        <label className="mx-4 flex min-h-12 items-center gap-2 rounded-2xl border border-border bg-muted/30 px-4 focus-within:border-accent">
          <Search className="h-4 w-4 text-muted-foreground" />
          <input type="search" enterKeyHint="search" value={q} onChange={(e) => setQ(e.target.value.slice(0, 40))} onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }} placeholder="People, posts, reels or #hashtag" aria-label="Search Social" className="min-w-0 flex-1 bg-transparent text-base outline-none sm:text-sm" />
          {busy && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />}
        </label>
        <div className="mt-2 grid grid-cols-5 border-b border-border">
          {TABS.map(([k, label]) => <button key={k} type="button" aria-pressed={tab === k} onClick={() => void navigate({ search: (s) => ({ ...s, tab: k === "all" ? undefined : k }), replace: true, resetScroll: false })} className={`min-h-11 border-b-[3px] text-sm font-semibold transition-colors ${tab === k ? "border-accent" : "border-transparent text-muted-foreground hover:text-foreground"}`}>{label}</button>)}
        </div>
      </div>
      {((tab === "all" && term) || tab === "people") && ppl.length > 0 && <div className="px-4"><PeopleList key={term} people={tab === "all" ? ppl.slice(0, 5) : ppl} empty="" /></div>}
      {((tab === "all" && term) || tab === "tags") && <TrendingTags q={term} title={term ? "Hashtags" : "Trending hashtags"} className="px-4 py-4" />}
      {tab === "all" && <TileWall posts={posts} reels={reels} />}
      {tab === "posts" && <TileGrid tiles={posts} />}
      {tab === "reels" && <TileGrid tiles={reels} tall />}
      {!n && <p role="status" className="px-6 py-14 text-center text-sm text-muted-foreground">{waiting ? "Searching…" : found.isError ? "Couldn't search right now. Please try again." : term ? `Nothing for “${term}”. Try a name or a tag like #fitcheck.` : "Nothing here yet."}</p>}
    </div>
  );
}
