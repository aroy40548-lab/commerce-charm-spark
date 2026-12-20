import { createFileRoute } from "@tanstack/react-router";
import { SignInPanel } from "@/components/SignInPanel";
import { ComposerHead } from "@/components/social/Composer";
import { NewPost } from "@/components/social/NewPost";
import { NewStory } from "@/components/social/NewStory";
import { useAuth } from "@/hooks/useAuth";
import { cleanTag, tagOk } from "@/lib/hashtags";

export const Route = createFileRoute("/social/new")({
  validateSearch: (s: Record<string, unknown>): { type?: "story"; tag?: string } => ({ ...(s["type"] === "story" ? { type: "story" as const } : {}), ...(typeof s["tag"] === "string" && tagOk(cleanTag(s["tag"])) ? { tag: cleanTag(s["tag"]) } : {}) }),
  head: () => ({
    meta: [
      { title: "Create a post — ZANKYO Social" },
      { name: "description", content: "Share up to 10 photos of your ZANKYO fit and tag the products." },
      { property: "og:title", content: "Create a post — ZANKYO Social" },
      { property: "og:description", content: "Share your ZANKYO fit." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Create,
});

function Create() {
  const { type, tag } = Route.useSearch();
  const { user, loading } = useAuth();
  const kind = type ?? "post";
  return (
    <div className="mx-auto max-w-5xl px-4 pb-10 pt-6 lg:pt-10">
      <ComposerHead kind={kind} />
      {loading ? null : !user
        ? <div className="zkc-in mx-auto max-w-md rounded-3xl border border-border p-5"><p className="mb-4 text-sm">Create your ZANKYO account to post. You choose your username and photo next.</p><SignInPanel /></div>
        : <div key={kind} className="zkc-in">{kind === "story" ? <NewStory /> : <NewPost tag={tag} />}</div>}
    </div>
  );
}
