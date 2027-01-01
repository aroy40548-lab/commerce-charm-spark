import { useEffect } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useStoreClosed } from "@/components/zk/content";
import { SignInTag } from "@/components/SignInTag";
import { useAuth } from "@/hooks/useAuth";
import { safeNext } from "@/lib/safeNext";

type AuthSearch = { next?: string | undefined; problem?: string | undefined };

export const Route = createFileRoute("/auth")({
  ssr: false,
  validateSearch: (s: Record<string, unknown>): AuthSearch => ({
    next: safeNext(s["next"]),
    problem: s["problem"] === "google" ? "google" : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Sign in — ZANKYO" },
      { name: "robots", content: "noindex" },
      { name: "description", content: "Sign in to your ZANKYO account with Google or WhatsApp to track orders and keep saved items." },
      { property: "og:title", content: "Sign in — ZANKYO" },
      { property: "og:description", content: "Sign in to your ZANKYO account." },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const { user } = useAuth(), closed = useStoreClosed();
  const { next } = Route.useSearch();

  // Full navigation so a #hash target (e.g. #reviews) is honoured.
  useEffect(() => {
    if (user) window.location.replace(next ?? (closed ? "/" : "/account"));
  }, [user, next, closed]);

  return <SignInTag note={closed ? undefined : <Link to="/shop" search={{ q: undefined, category: undefined }} className="mt-5 inline-block underline underline-offset-4">Back to shop</Link>} />;
}
