import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, Trash2 } from "lucide-react";
import { Comments } from "@/components/social/Comments";
import { PostCardView } from "@/components/social/PostCard";
import { useAuth } from "@/hooks/useAuth";
import { deleteMyPost, getPost } from "@/lib/social.functions";

export const Route = createFileRoute("/p/$id")({
  head: () => ({
    meta: [
      { title: "Post — ZANKYO Social" },
      { name: "description", content: "A ZANKYO fit shared by the community. Shop the look." },
      { property: "og:title", content: "A fit on ZANKYO Social" },
      { property: "og:description", content: "See this ZANKYO fit and shop the look." },
      { property: "og:type", content: "article" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: PostPage,
});

function PostPage() {
  const { id } = Route.useParams();
  const { user } = useAuth();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const post = useQuery({ queryKey: ["post", id, user?.id ?? null], queryFn: () => getPost({ data: { id } }) });

  if (post.isLoading) return <div className="grid min-h-[50vh] place-items-center"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>;
  if (!post.data) return <p className="p-10 text-center text-sm text-muted-foreground">This post isn't available.</p>;
  const p = post.data;
  const mine = user?.id === p.creatorId;

  return (
    <div className="mx-auto max-w-xl pb-6">
      <PostCardView post={p} eager />
      {mine && (
        <button onClick={async () => { if (!confirm("Delete this post?")) return; await deleteMyPost({ data: { id } }); qc.invalidateQueries({ queryKey: ["grid"] }); navigate({ to: "/social" }); }} className="zk-label mx-3 mt-3 inline-flex min-h-9 items-center gap-2 rounded-full border border-border px-3 text-[10px] text-destructive">
          <Trash2 className="h-3.5 w-3.5" /> Delete post
        </button>
      )}
      <div className="mt-3 border-t border-border/60"><Comments kind="post" id={id} ownerId={p.creatorId} /></div>
    </div>
  );
}
