import { Link } from "@tanstack/react-router";
import { FEATURES, type FeatureKey } from "@/lib/features";

/** Shown instead of a page when the admin has switched its feature off. */
export function FeaturePaused({ feature }: { feature: FeatureKey }) {
  const label = FEATURES.find((f) => f.key === feature)?.label ?? "This feature";
  return (
    <div className="mx-auto flex min-h-[60vh] max-w-md flex-col items-center justify-center px-4 py-16 text-center">
      <p className="zk-label text-xs text-accent">{label}</p>
      <h1 className="zk-display mt-2 text-4xl sm:text-5xl">This feature is currently paused</h1>
      <p className="mt-3 text-sm text-muted-foreground">We're working on it behind the scenes. Check back soon, or keep shopping in the meantime.</p>
      <Link to="/shop" search={{ q: undefined, category: undefined }} className="zk-label mt-7 inline-flex min-h-12 items-center rounded-full bg-foreground px-6 text-xs text-background">
        Shop the store
      </Link>
    </div>
  );
}
