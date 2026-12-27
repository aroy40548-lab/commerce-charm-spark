import type { ReactNode } from "react";

/** The bar that comes up while things are ticked. The same everywhere: orders, products, customers. */
export function ManyBar({ n, what, onClear, children }: { n: number; what: string; onClear: () => void; children: ReactNode }) {
  if (!n) return null;
  return (
    <div role="region" aria-label={`${n} ${what} selected`} className="fixed inset-x-3 bottom-[4.25rem] z-40 mx-auto max-w-4xl rounded-xl bg-[#101012] p-3 text-[#f3f1ec] shadow-2xl duration-200 animate-in slide-in-from-bottom-4 fade-in print:hidden lg:bottom-5 lg:left-64 dark:border dark:border-border" data-many>
      <div className="flex flex-wrap items-center gap-2"><p className="mr-auto px-2 font-bold">{n} {what}</p>{children}<button type="button" onClick={onClear} className="min-h-10 px-2 text-sm underline underline-offset-4">Clear</button></div>
    </div>
  );
}
export const manyBtn = "inline-flex min-h-10 items-center gap-2 rounded-lg border border-[#4a4a52] px-3 text-sm font-bold transition-colors hover:bg-[#2a2a2f] disabled:opacity-40";
