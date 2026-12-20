import { useContent } from "@/components/zk/content";

/** Section heading. Words rise one by one when the heading comes into view. */
export function SectionHead({ title: t, red: r, k, children, style }: { title?: string; red?: string; /** Edit Store name: "shop" reads shop.title and shop.red. */ k?: string; children?: React.ReactNode; style?: React.CSSProperties }) {
  const { text } = useContent();
  const title = k ? text(`${k}.title`) : t, red = k ? text(`${k}.red`) : r;
  const words = (title ?? "").split(" ").filter(Boolean);
  return (
    <div className="sh" style={style}>
      <h2 className="an" data-edit={k && `${k}.title`}>
        {words.map((w, k) => <span key={k}><span className="w" style={{ "--k": k } as React.CSSProperties}>{w}</span> </span>)}
        {red && <i className="w" style={{ "--k": words.length } as React.CSSProperties}>{red}</i>}
      </h2>
      {children}
    </div>
  );
}
