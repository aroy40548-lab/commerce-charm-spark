import { create } from "zustand";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { listStories } from "@/lib/stories.functions";

export function useStories() {
  const { user, loading } = useAuth();
  return useQuery({ queryKey: ["stories", user?.id ?? null], enabled: !loading, queryFn: () => listStories(), staleTime: 60_000, refetchInterval: 120_000 });
}

/** Whose story is open. The order of people stays as it was when the viewer opened. */
export const useStoryViewer = create<{ open: { order: string[]; userId: string } | null; create: boolean; /** Hashtag to start the new post with. */ tag?: string | undefined }>()(() => ({ open: null, create: false }));
export const closeStory = () => useStoryViewer.setState({ open: null });

/** Everything that adds to Social needs an account; this sends people to sign in and back. */
export function askToSignIn(what: string) {
  const back = window.location.pathname + window.location.search;
  toast(`Sign in to ${what}`, { action: { label: "Sign in", onClick: () => { window.location.href = `/auth?next=${encodeURIComponent(back)}`; } } });
}
