import { Prose, T, useContent } from "@/components/zk/content";

/** Return policy and Terms. The words live in Admin → Edit Store ("## " starts a new part). */
export function PolicyPage({ id }: { id: "returns" | "terms" }) {
  const { text } = useContent();
  const facts = text(`${id}.facts`).split("\n").map((l) => l.split(/:\s*(.*)/s)).filter((f) => f[0]?.trim());
  const parts = text(`${id}.body`).split(/^## /m).filter((p) => p.trim()).map((p) => { const i = p.indexOf("\n"); return i < 0 ? { title: p, body: "" } : { title: p.slice(0, i), body: p.slice(i + 1) }; });
  return (
    <article className="zk-policy mx-auto w-full max-w-5xl overflow-hidden px-4 py-10 sm:px-6 sm:py-16 lg:py-20">
      <div className="border-b border-border pb-10">
        <p className="zk-label text-xs text-muted-foreground"><T k={`${id}.eyebrow`} /></p>
        <h1 className="zk-display mt-3 max-w-4xl break-words text-4xl leading-none sm:text-7xl"><T k={`${id}.title`} /></h1>
        <p className="mt-5 max-w-3xl text-base leading-7 text-muted-foreground sm:text-lg"><T k={`${id}.summary`} /></p>
        <dl data-edit={`${id}.facts`} className="mt-8 grid gap-px overflow-hidden rounded-lg border border-border bg-border sm:grid-cols-2 lg:grid-cols-4">
          {facts.map(([label, value], i) => <div key={i} className="bg-background p-4"><dt className="zk-label text-[10px] text-muted-foreground">{label}</dt><dd className="mt-2 text-sm font-medium text-foreground">{value}</dd></div>)}
        </dl>
      </div>
      <div className="divide-y divide-border">
        {parts.map((p, i) => (
          <section key={i} className="grid gap-4 py-8 md:grid-cols-[4rem_1fr] md:gap-8">
            <span className="zk-display text-3xl text-muted-foreground" aria-hidden="true">{String(i + 1).padStart(2, "0")}</span>
            <div>
              <h2 className="text-xl font-bold text-foreground sm:text-2xl">{p.title}</h2>
              <div className="zk-prose mt-4 space-y-4 text-sm leading-7 text-muted-foreground sm:text-base"><Prose text={p.body} edit={`${id}.body`} /></div>
            </div>
          </section>
        ))}
      </div>
    </article>
  );
}
