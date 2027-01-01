import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import word from "@/assets/zk/word-light.png";
import film from "@/assets/zk/denim-film.mp4";
import still from "@/assets/zk/denim-film.webp";
import full from "@/assets/zk/denim-full.webp";
import pocket from "@/assets/zk/denim-pocket.webp";
import backfull from "@/assets/zk/denim-backfull.webp";
import { PrebookFoot } from "@/components/prebook/ClosedFrame";
import { MyBookings } from "@/components/prebook/MyBookings";
import { Countdown, Sewn, useSeen, useTravel } from "@/components/prebook/motion";
import { GoogleIcon } from "@/components/SignInIcons";
import { useContent } from "@/components/zk/content";
import { calm } from "@/components/zk/motion";
import { signOut, useAuth } from "@/hooks/useAuth";
import { useSignIn } from "@/hooks/useSignIn";
import { CANCEL_DAYS, PREBOOK_NAME, PREBOOK_SIZES, bookingNo, prebookSchema, prebookTerms } from "@/lib/prebook";
import { confirmPrebook, prebookCount, prebookOffer, startPrebook } from "@/lib/prebook.functions";
import { loadRazorpay, type RazorpayResponse } from "@/lib/razorpayCheckout";

const inr = (n: number) => `₹${n.toLocaleString("en-IN")}`;
const PHOTOS: Array<[string, string]> = [[full, "Whole look from the front"], [pocket, "Waist, fly and front pocket up close"], [backfull, "Whole look from the back"]];
type Size = (typeof PREBOOK_SIZES)[number];

/** "2027-02-28T20:00" → "28 February 2027". */
const launchDay = (iso: string) => { const d = new Date(`${iso}:00+05:30`); return Number.isNaN(d.getTime()) ? "our launch day" : d.toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata" }); };

/** Silent, looping, never cropped. Plays only while it is on screen. */
function Film() {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    v.muted = true;
    if (calm()) return;
    const io = new IntersectionObserver(([e]) => { if (e?.isIntersecting) v.play().catch(() => undefined); else v.pause(); });
    io.observe(v);
    return () => io.disconnect();
  }, []);
  return <video ref={ref} className="pb-film" src={film} poster={still} muted loop playsInline preload="metadata" width={720} height={1280} aria-label="The black raw denim worn: walking, from the front, from the back and sitting" />;
}

/** Time left until booking opens, or null once it is open. Nothing on the server, so the page never disagrees with itself. */
function useOpening(opens: number) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => { setNow(Date.now()); const t = window.setInterval(() => setNow(Date.now()), 1000); return () => window.clearInterval(t); }, []);
  const left = now === null ? null : Math.max(0, Math.ceil((opens - now) / 1000));
  return { ready: now !== null, left: left ?? 0 };
}
const openDay = (at: number, o: Intl.DateTimeFormatOptions) => new Date(at).toLocaleString("en-IN", { ...o, timeZone: "Asia/Kolkata" });

export function PrebookPage() {
  const { data: content, text, on } = useContent();
  const base = prebookTerms(content), offer = useQuery({ queryKey: ["prebook-offer"], queryFn: () => prebookOffer(), staleTime: 10_000, refetchInterval: 20_000, refetchOnWindowFocus: true });
  const price = offer.data?.price ?? base.early?.price ?? base.price, now = Math.min(base.now, price), t = { ...base, price, now, later: price - now };
  const firstGone = !!base.early && offer.data?.first === false;
  const { user, loading } = useAuth(), { google, busy: signing, problem } = useSignIn(), qc = useQueryClient();
  const { ready, left } = useOpening(t.opens);
  const people = useQuery({ queryKey: ["prebook-count"], queryFn: () => prebookCount(), staleTime: 30_000, refetchInterval: 60_000 });
  const [size, setSize] = useState<Size | null>(null), [name, setName] = useState(""), [phone, setPhone] = useState("");
  const [busy, setBusy] = useState(false), [wrong, setWrong] = useState<Partial<Record<"size" | "name" | "phone" | "all", string | undefined>>>({});
  const [done, setDone] = useState<{ id: string | null; left: number } | null>(null);
  const box = useRef<HTMLElement>(null), doneRef = useRef<HTMLDivElement>(null);

  const boxSeen = useSeen(box), steps = useTravel<HTMLDivElement>();
  const toBox = () => box.current?.scrollIntoView({ block: "start", behavior: calm() ? "auto" : "smooth" });

  // The chosen size travels through Google's page in the address.
  useEffect(() => {
    const s = new URLSearchParams(window.location.search).get("waist");
    if (PREBOOK_SIZES.includes(s as Size)) { setSize(s as Size); box.current?.scrollIntoView({ block: "start" }); }
  }, []);
  const pick = (s: Size) => { setSize(s); setWrong((w) => ({ ...w, size: undefined })); const u = new URL(window.location.href); u.searchParams.set("waist", s); window.history.replaceState(window.history.state, "", u); };
  const google_name = String((user?.user_metadata as { full_name?: string } | undefined)?.full_name ?? "");
  useEffect(() => { if (google_name) setName((n) => n || google_name); }, [google_name]);
  useEffect(() => { if (done) doneRef.current?.focus(); }, [done]);

  const closed = !t.taking, early = ready && left > 0;
  const book = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    if (!user && early) { await google(); return; }
    if (!size) { setWrong({ size: "Choose your waist size." }); return; }
    if (!user) { setWrong({}); await google(); return; }
    const ok = prebookSchema.safeParse({ size, name, phone });
    if (!ok.success) { const f = ok.error.flatten().fieldErrors; setWrong({ name: f.name?.[0], phone: f.phone?.[0], size: f.size?.[0] }); return; }
    setWrong({}); setBusy(true);
    try {
      const start = await startPrebook({ data: { size, name, phone, seen: t.price } });
      if (!(await loadRazorpay()) || !window.Razorpay) throw new Error("Couldn't load the payment window. Check your connection and try again.");
      const r = new window.Razorpay({
        key: start.keyId, amount: start.amount, currency: "INR", name: "ZANKYO", description: `${PREBOOK_NAME}, waist ${size}`, order_id: start.razorpayOrderId, prefill: { name: start.name, email: start.email, contact: start.phone }, theme: { color: "#111111" },
        handler: (p: RazorpayResponse) => void confirmPrebook({ data: p }).then((x) => { void qc.invalidateQueries({ queryKey: ["my-prebooks"] }); void qc.invalidateQueries({ queryKey: ["prebook-offer"] }); setDone({ ...x, left: start.price - start.amount / 100 }); }).catch(() => setWrong({ all: "We couldn't confirm the payment here. If money was taken, your booking comes by email, or write to help@zankyo.in." })).finally(() => setBusy(false)),
        modal: { ondismiss: () => setBusy(false) },
      });
      r.on("payment.failed", () => toast.error("Payment failed. Please try again or use another method."));
      r.open();
    } catch (x) { void qc.invalidateQueries({ queryKey: ["prebook-offer"] }); setWrong({ all: x instanceof Error ? x.message : "Something went wrong. Please try again." }); setBusy(false); }
  };

  const label = closed ? "Pre-booking is closed" : early && user ? `Opens ${openDay(t.opens, { day: "numeric", month: "long" })}` : early ? "Sign in with Google now" : !user ? "Continue with Google to book" : `Pay ${inr(t.now)} and book`;
  // Before the opening people can already sign in, so they are ready on time.
  const off = busy || !!signing || closed || loading || (early && !!user);
  const spin = <Loader2 className="h-5 w-5 animate-spin" aria-hidden />;

  return (
    <div className="pb">
      <header className="pb-top">
        <button type="button" className="pb-logo" aria-label="ZANKYO, back to the top" onClick={() => window.scrollTo({ top: 0, behavior: calm() ? "auto" : "smooth" })}><img src={word} alt="" /></button>
        {user ? <button type="button" onClick={() => void signOut()}>Sign out</button> : <button type="button" onClick={() => void google()} disabled={!!signing || loading}>Sign in</button>}
      </header>

      {on("launch.on") && text("pre.site").trim() && <p className="pb-site" data-edit="pre.site">{text("pre.site").replace("{date}", launchDay(text("launch.date")))}</p>}

      <main>
        <section className="pb-hero">
          <h1 data-edit="pre.title" aria-label={text("pre.title")}>{text("pre.title").split(/\s+/).map((w, i) => <span key={`${i}${w}`} aria-hidden="true"><i style={{ animationDelay: `${i * 90}ms` }}>{w}</i> </span>)}</h1>
          <div className="pb-stage">
            <Film />
            <dl>
              <div><dt>Price</dt><dd>{inr(t.price)}</dd></div>
              <div><dt>Pay now</dt><dd>{inr(t.now)}</dd></div>
              <div><dt>Waist</dt><dd>{PREBOOK_SIZES[0]} to {PREBOOK_SIZES.at(-1)}</dd></div>
              {early && <div><dt>Opens</dt><dd>{openDay(t.opens, { day: "numeric", month: "short" })}</dd></div>}
            </dl>
          </div>
          <div className="pb-side">
            <p className="pb-line" data-edit="pre.line">{text("pre.line")}</p>

            <section className="pb-box" ref={box} id="book" aria-label="Pre-book">
              {done ? (
                <div className="pb-done" ref={doneRef} tabIndex={-1} role="status">
                  <h2>{done.id ? "Your pair is booked" : "Payment received by your bank"}</h2>
                  <p>{done.id ? <>Booking <b>{bookingNo(done.id)}</b>, waist {size}. We sent it to {user?.email}.</> : "Razorpay is still confirming it. Your booking comes by email in a few minutes."}</p>
                  <p>{inr(done.left)} is left to pay before we ship. {text("pre.when")}</p>
                  <button type="button" className="pb-plain" onClick={() => setDone(null)}>Book another pair</button>
                </div>
              ) : (
                <form onSubmit={(e) => void book(e)} noValidate>
                  <dl className="pb-price">
                    <div><dt>Price</dt><dd>{inr(t.price)}</dd></div>
                    <div className="now"><dt>Pay now</dt><dd>{inr(t.now)}</dd></div>
                    <div><dt>Pay before shipping</dt><dd>{inr(t.later)}</dd></div>
                  </dl>
                  {base.early && <p className="pb-offer" data-gone={firstGone ? "" : undefined}>{firstGone ? <>The first {base.early.pairs} pairs at {inr(base.early.price)} are booked. The price is {inr(base.price)}.</>
                    : <><b>First {base.early.pairs}: {inr(base.early.price)}</b><i aria-hidden="true" /><span>Then {inr(base.price)}</span>{offer.data?.left ? <em aria-live="polite">{offer.data.left} of {base.early.pairs} left at {inr(base.early.price)}</em> : null}</>}</p>}
                  {!closed && early && <div className="pb-early"><p>Booking opens <b>{openDay(t.opens, { day: "numeric", month: "long", hour: "numeric", minute: "2-digit" })}</b></p><Countdown left={left} /></div>}
                  {!closed && ready && !early && <p className="pb-people">{people.data ? <><b>{people.data.toLocaleString("en-IN")} people</b> have booked their pair</> : <>Booking is open. Be one of the first.</>}</p>}
                  <fieldset>
                    <legend>Waist in inches</legend>
                    <div className="pb-sizes">{PREBOOK_SIZES.map((s) => <button key={s} type="button" aria-pressed={size === s} onClick={() => pick(s)}><span>{s}</span></button>)}</div>
                    <p className="pb-help">Same number as the jeans you wear now.</p>
                    {wrong.size && <p className="pb-err" role="alert">{wrong.size}</p>}
                  </fieldset>
                  {user && !early && !closed && <div className="pb-who">
                    <label>Name<input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" maxLength={80} aria-invalid={!!wrong.name} />{wrong.name && <span className="pb-err" role="alert">{wrong.name}</span>}</label>
                    <label>Mobile number<input value={phone} onChange={(e) => setPhone(e.target.value)} type="tel" inputMode="tel" autoComplete="tel" maxLength={20} placeholder="98765 43210" aria-invalid={!!wrong.phone} />{wrong.phone && <span className="pb-err" role="alert">{wrong.phone}</span>}</label>
                  </div>}
                  <button className={`pb-go${!user ? " g" : ""}`} disabled={off}>{busy || signing ? spin : !user && !closed ? <GoogleIcon /> : null}<span>{label}</span></button>
                  {early && !user && !loading && <p className="pb-help">Sign in now and you are ready when booking opens.</p>}
                  {user && <p className="pb-help">Signed in as {user.email}. </p>}
                  {(wrong.all || problem) && <p className="pb-err" role="alert">{wrong.all || problem}</p>}
                  <ul className="pb-sure">
                    <li><b>Paid through Razorpay</b><span>UPI, card or net banking. We never see your card or UPI PIN.</span></li>
                    <li><b>{CANCEL_DAYS} days to cancel</b><span data-edit="pre.refund">{text("pre.refund")}</span></li>
                    <li><b>4 days to return</b><span data-edit="pre.return">{text("pre.return")} <a href="/returns">Read the conditions</a></span></li>
                    <li><b>Booking number by email</b><span data-edit="pre.when">It arrives right after the payment. {text("pre.when")}</span></li>
                  </ul>
                </form>
              )}
            </section>

            <MyBookings />
          </div>
        </section>

        <Sewn />

        <section className="pb-photos" aria-label="Photos">{PHOTOS.map(([src, alt]) => <img key={src} src={src} alt={alt} width={900} height={1600} loading="lazy" />)}</section>

        <section className="pb-ask"><h2>Before you book</h2><div>
          <details><summary>What do I pay, and when?</summary><p>{inr(t.now)} today. The other {inr(t.later)} before we ship your pair. The total is {inr(t.price)}.{base.early && !firstGone ? ` That is the price for the first ${base.early.pairs} pairs. After that a pair costs ${inr(base.price)}.` : ""}</p></details>
          <details><summary>When does it arrive?</summary><p>{text("pre.when")} We ask for your address at that time.</p></details>
          <details><summary>Can I cancel and get my money back?</summary><p>{text("pre.refund")} Write to <a href="mailto:help@zankyo.in">help@zankyo.in</a> with your booking number. The money goes back to the account you paid from, and banks usually need 5 to 7 working days.</p></details>
          <details><summary>Can I return it after delivery?</summary><p>{text("pre.return")} Read them on our <a href="/returns">returns page</a>.</p></details>
          <details><summary>Which size do I take?</summary><p>Take the waist number of jeans that fit you now. The leg is wide on purpose, so you don't need to size up.</p></details>
          <details><summary>Who is ZANKYO?</summary><p>An Indian streetwear label. Read <a href="/about">about us</a>, our <a href="/terms">terms</a> and how <a href="/returns">returns</a> work, or message us on <a href={text("foot.insta")} target="_blank" rel="noopener noreferrer">Instagram</a>.</p></details>
        </div></section>

        <section className="pb-more">
          <div className="pb-next" ref={steps}><h2>What happens next</h2><ol>
            <li><b>You book</b><span>Choose your waist, sign in with Google and pay {inr(t.now)}.</span></li>
            <li><b>We make your pair</b><span>You get the delivery date by email as soon as it is fixed.</span></li>
            <li><b>You pay the rest</b><span>{inr(t.later)} before shipping. Then it comes to your door, anywhere in India.</span></li>
          </ol></div>
          <div><h2>The denim</h2><dl className="pb-facts">
            <div><dt>Fabric</dt><dd>Raw black denim. It isn't washed at the factory, so it feels stiff at first.</dd></div>
            <div><dt>Shape</dt><dd>Barrel leg. Wide and curved at the knee, closer at the hem.</dd></div>
            <div><dt>Care</dt><dd>Wash it rarely, cold and inside out. New raw denim can leave colour on light clothes and seats.</dd></div>
          </dl><p className="pb-help" data-edit="pre.note">{text("pre.note")}</p></div>
        </section>
      </main>

      <PrebookFoot />

      {/* Phones: the way to the booking box is always under the thumb. */}
      {!closed && !done && <div className="pb-dock" data-hide={boxSeen ? "" : undefined} inert={boxSeen}>
        <p><b>{inr(t.now)} now</b><span>{inr(t.later)} before shipping</span></p>
        <button type="button" className="pb-go" onClick={toBox}>{size ? `Book waist ${size}` : "Choose size"}</button>
      </div>}
    </div>
  );
}
