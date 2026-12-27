import { useEffect } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { SignInTag } from "@/components/SignInTag";
import { useAuth } from "@/hooks/useAuth";

type AuthSearch = { next?: string | undefined };

/** Only allow same-site paths after sign-in ("/\evil.com", "/%5Cevil.com" etc. are rejected). */
function safeNext(v: unknown): string | undefined {
  if (typeof v !== "string" || !v.startsWith("/") || v.length > 500) return undefined;
  if (/[\\\u0000-\u001f\u007f]/.test(v) || /^\/[/\\]/.test(v) || /%5c|%2f%2f/i.test(v)) return undefined;
  try {
    const base = "https://zankyo.invalid";
    const u = new URL(v, base);
    if (u.origin !== base) return undefined;
    return u.pathname + u.search + u.hash;
  } catch {
    return undefined;
  }
}

export const Route = createFileRoute("/auth")({
  ssr: false,
  validateSearch: (s: Record<string, unknown>): AuthSearch => ({
    next: safeNext(s["next"]),
  }),
  head: () => ({
    meta: [
      { title: "Sign in — ZANKYO" },
      { name: "robots", content: "noindex" },
      { name: "description", content: "Sign in to your ZANKYO account with Google or a one-time email code to track orders and keep saved items." },
      { property: "og:title", content: "Sign in — ZANKYO" },
      { property: "og:description", content: "Sign in to your ZANKYO account." },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const { user } = useAuth();
  const { next } = Route.useSearch();

  // Full navigation so a #hash target (e.g. #reviews) is honoured.
  useEffect(() => {
    if (user) window.location.replace(next ?? "/account");
  }, [user, next]);

  return <SignInTag note={<Link to="/shop" search={{ q: undefined, category: undefined }} className="mt-5 inline-block underline underline-offset-4">Back to shop</Link>} />;
}
