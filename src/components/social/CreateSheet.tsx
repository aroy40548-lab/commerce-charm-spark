import { Link } from "@tanstack/react-router";
import { CircleDashed, Clapperboard, ImagePlus } from "lucide-react";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useStoryViewer } from "@/components/social/stories";
import { socialThemeClass, useSocialTheme } from "@/components/social/SocialChrome";
import { useFeatures } from "@/hooks/useFeatures";

/** Opened by the + button: post, story or reel. */
export function CreateSheet() {
  const open = useStoryViewer((s) => s.create);
  const reels = useFeatures().reels;
  const { theme } = useSocialTheme();
  const close = () => useStoryViewer.setState({ create: false });
  const row = "flex min-h-16 items-center gap-4 rounded-2xl border border-border px-4 text-left active:scale-[.99] transition-transform hover:border-accent";
  const text = (t: string, d: string) => <span><b className="block text-base">{t}</b><span className="text-sm text-muted-foreground">{d}</span></span>;
  return (
    <Sheet open={open} onOpenChange={(o) => !o && close()}>
      <SheetContent side="bottom" className={`zk-social ${socialThemeClass(theme)} mx-auto max-w-xl rounded-t-3xl bg-background p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] text-foreground`}>
        <SheetHeader className="p-0 text-left"><SheetTitle className="zk-display text-4xl">Create</SheetTitle><SheetDescription>Tag products and earn when someone buys through you.</SheetDescription></SheetHeader>
        <div className="mt-2 grid gap-2.5">
          <Link to="/social/new" search={{}} onClick={close} className={row}><ImagePlus className="h-6 w-6 text-accent" />{text("Post", "Up to 10 photos")}</Link>
          <Link to="/social/new" search={{ type: "story" }} onClick={close} className={row}><CircleDashed className="h-6 w-6 text-accent" />{text("Story", "Photo or video, gone after 24 hours")}</Link>
          {reels && <Link to="/reels/studio" onClick={close} className={row}><Clapperboard className="h-6 w-6 text-accent" />{text("Reel", "Video up to 59 seconds")}</Link>}
        </div>
      </SheetContent>
    </Sheet>
  );
}
