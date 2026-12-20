import { useMemo } from "react";
import { Link } from "@tanstack/react-router";
import { pieces } from "@/lib/hashtags";

/** Caption or comment text with working #hashtags and @names. */
export function RichText({ text, className = "font-semibold text-accent" }: { text: string; className?: string }) {
  const list = useMemo(() => pieces(text), [text]);
  return (
    <>
      {list.map((p, i) => p.kind === "tag"
        ? <Link key={i} to="/tag/$tag" params={{ tag: p.value }} className={className}>{p.text}</Link>
        : p.kind === "user" ? <Link key={i} to="/u/$username" params={{ username: p.value }} className={className}>{p.text}</Link> : <span key={i}>{p.text}</span>)}
    </>
  );
}
