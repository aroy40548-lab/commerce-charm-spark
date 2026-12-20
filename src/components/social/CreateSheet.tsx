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
  const tag = useStoryViewer((s) => s.tag);
  const close = () => useStoryViewer.setState({ create: false, tag: undefined });
  const row = "zkc-choice group relative flex min-h-40 flex-col justify-between overflow-hidden rounded-3xl border border-border bg-muted/40 p-4 text-left transition-[transform,border-color] duration-200 hover:border-accent active:scale-95";
  const text = (t: string, d: string) => <span className="relative"><b className="zk-display block text-3xl">{t}</b><span className="mt-1 block text-xs leading-4 text-muted-foreground">{d}</span></span>;
  const icon = (Icon: typeof ImagePlus) => <span className="relative grid h-12 w-12 place-items-center rounded-2xl bg-accent text-accent-foreground transition-transform duration-300 group-hover:-rotate-6 group-hover:scale-110"><Icon className="h-6 w-6" /></span>;
  return (
    <Sheet open={open} onOpenChange={(o) => !o && close()}>
      <SheetContent side="bottom" className={`zk-social ${socialThemeClass(theme)} mx-auto max-w-2xl rounded-t-3xl bg-background p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] text-foreground`}>
        <SheetHeader className="p-0 text-left"><SheetTitle className="zk-display text-4xl">Create</SheetTitle><SheetDescription>Tag products and earn when someone buys through you.</SheetDescription></SheetHeader>
        <div className={`mt-3 grid gap-2.5 ${reels ? "grid-cols-3" : "grid-cols-2"}`}>
          <Link to="/social/new" search={tag ? { tag } : {}} onClick={close} className={row}>{icon(ImagePlus)}{text("Post", "Up to 10 photos")}</Link>
          <Link to="/social/new" search={{ type: "story" }} onClick={close} className={row}>{icon(CircleDashed)}{text("Story", "Gone after 24 hours")}</Link>
          {reels && <Link to="/reels/studio" search={tag ? { tag } : {}} onClick={close} className={row}>{icon(Clapperboard)}{text("Reel", "Up to 59 seconds")}</Link>}
        </div>
      </SheetContent>
    </Sheet>
  );
}
