import { createFileRoute } from "@tanstack/react-router";
import { SignInPanel } from "@/components/SignInPanel";
import { InboxList } from "@/components/social/InboxList";
import { useAuth } from "@/hooks/useAuth";

export const Route = createFileRoute("/social/inbox/")({
  head: () => ({
    meta: [
      { title: "Messages — ZANKYO Social" },
      { name: "description", content: "Chat with people on ZANKYO Social." },
      { property: "og:title", content: "Messages — ZANKYO Social" },
      { property: "og:description", content: "Your ZANKYO Social chats." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Inbox,
});

function Inbox() {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (!user) return <div className="mx-auto max-w-md p-6"><SignInPanel /></div>;
  return (
    <div className="mx-auto h-[calc(100dvh-6.5rem-env(safe-area-inset-bottom))] max-w-xl lg:grid lg:h-dvh lg:max-w-none lg:grid-cols-[360px_minmax(0,1fr)]">
      <div className="h-full min-h-0 lg:border-r lg:border-border/60"><InboxList /></div>
      <div className="hidden place-items-center text-center lg:grid"><div><span aria-hidden="true" className="zkh-mark mx-auto"><i /><i /><i /></span><p className="zk-display mt-6 text-4xl">Pick a chat</p><p className="mt-2 text-sm text-muted-foreground">Your messages open here.</p></div></div>
    </div>
  );
}
