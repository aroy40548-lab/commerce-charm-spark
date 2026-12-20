/** Round profile photo, or the first letter. */
export function Avatar({ url, label, size = "h-8 w-8" }: { url: string | null; label: string; size?: string }) {
  return url ? (
    <img src={url} alt="" decoding="async" className={`${size} shrink-0 rounded-full object-cover`} />
  ) : (
    <span className={`${size} grid shrink-0 place-items-center rounded-full bg-accent text-xs font-bold uppercase text-accent-foreground`}>{label[0]}</span>
  );
}
