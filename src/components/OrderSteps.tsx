import { STEPS, stepOf } from "@/lib/orderSteps";

/** Where an order is, in five steps. Shown to the customer and in the admin. */
export function OrderSteps({ order }: { order: { status: string; tracking_status?: string | null } }) {
  const at = stepOf(order);
  if (at < 0) return null;
  return (
    <ol className="mt-4 grid grid-cols-5" aria-label={`Order progress: ${STEPS.find((_, i) => i === at)}`}>
      {STEPS.map((s, i) => (
        <li key={s} aria-current={i === at ? "step" : undefined} className="relative pr-1 pt-4">
          {i > 0 && <span className={`absolute left-0 right-full top-[5px] h-0.5 w-full -translate-x-full ${i <= at ? "bg-foreground" : "bg-border"}`} />}
          <span className={`absolute left-0 top-0 h-3 w-3 rounded-full border-2 ${i <= at ? "border-foreground bg-foreground" : "border-border bg-background"}`} />
          <span className={`block text-[11px] leading-4 ${i === at ? "font-semibold text-foreground" : "text-muted-foreground"}`}>{s}</span>
        </li>
      ))}
    </ol>
  );
}
