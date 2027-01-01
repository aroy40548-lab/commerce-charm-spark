import type { ReactNode } from "react";
import word from "@/assets/zk/word-light.png";
import { useContent } from "@/components/zk/content";

export function PrebookFoot() {
  const { text } = useContent();
  return (
    <footer className="pb-foot">
      <nav aria-label="More"><a href="/about">About</a><a href="/terms">Terms</a><a href="/returns">Returns</a><a href="/privacy">Privacy</a><a href={text("foot.insta")} target="_blank" rel="noopener noreferrer">Instagram</a><a href="mailto:help@zankyo.in">help@zankyo.in</a></nav>
    </footer>
  );
}

/** Around the few pages that stay readable while the store is closed. Its only way on is the pre-book page. */
export function ClosedFrame({ children }: { children: ReactNode }) {
  return (
    <div className="zk pb-frame">
      <header className="pb pb-bar"><a href="/" aria-label="ZANKYO, pre-book page"><img src={word} alt="ZANKYO" /></a><a className="pb-back" href="/">Pre-book the denim</a></header>
      <main>{children}</main>
      <div className="pb pb-end"><PrebookFoot /></div>
    </div>
  );
}
