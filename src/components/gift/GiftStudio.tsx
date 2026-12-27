import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Check, Copy, Loader2, Send } from "lucide-react";
import { FINISHES, GiftCard, inr, type CardFace, type Finish } from "./GiftCard";
import { cardPhoto, sendCard } from "./send";
import "@/styles/gift.css";

export const GIFT_MIN = 100;
/** No limit from the store; this is only the largest number the database can keep. */
export const GIFT_MAX = 99_999_999;
const QUICK = [500, 1000, 2500, 5000];

export type GiftOrder = { amount: number; finish: Finish; forMe: boolean; toEmail: string; toName: string; fromName: string; message: string };
export type GiftBought = { code: string | null; sentTo: string };

export function GiftStudio({ email, ready, signIn, onPay, linkFor }: {
  /** The buyer's own email, empty when the account has none. */
  email: string; ready: boolean; signIn: ReactNode;
  /** Resolves with the bought card, or null when the payment window was closed. */
  onPay: (o: GiftOrder) => Promise<GiftBought | null>; linkFor: (code: string) => string;
}) {
  const [typed, setTyped] = useState("1000");
  const [finish, setFinish] = useState<Finish>("steel");
  const [forMe, setForMe] = useState(false);
  const [f, setF] = useState({ toEmail: "", toName: "", fromName: "", message: "" });
  const [back, setBack] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const [askSignIn, setAskSignIn] = useState(false);
  const [bought, setBought] = useState<GiftBought | null>(null);
  const [open, setOpen] = useState(false);
  const amount = Number(typed || 0), low = amount < GIFT_MIN;
  // The commas move while typing, so the cursor is put back after the same digit.
  const box = useRef<HTMLInputElement>(null), right = useRef<number | null>(null);
  useLayoutEffect(() => {
    const el = box.current; if (!el || right.current === null) return;
    let i = el.value.length; for (let n = right.current; n > 0 && i > 0; i--) if (/\d/.test(el.value[i - 1]!)) n--;
    el.setSelectionRange(i, i); right.current = null;
  });
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => { setF({ ...f, [k]: e.target.value }); setProblem(""); };
  useEffect(() => { if (!bought?.code) return; const t = window.setTimeout(() => setOpen(true), 1100); return () => window.clearTimeout(t); }, [bought]);

  const pay = async (e: React.FormEvent) => {
    e.preventDefault(); setBack(false);
    if (low) { setProblem(`Choose at least ₹${GIFT_MIN}.`); return; }
    if ((!forMe || !email) && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(f.toEmail.trim())) { setProblem(forMe ? "Enter your email. The code is sent there." : "Enter the email of the person who gets the card."); return; }
    if (!ready) { setAskSignIn(true); return; }
    setBusy(true); setProblem("");
    try { const r = await onPay({ amount, finish, forMe, ...f, toEmail: f.toEmail.trim() }); if (r) setBought(r); }
    catch (err) { setProblem(err instanceof Error ? err.message : "The payment didn't start. Please try again."); }
    setBusy(false);
  };
  const face = { amount, finish, ...(forMe ? {} : { to: f.toName.trim(), from: f.fromName.trim(), message: f.message.trim() }) };

  return (
    <div className="gift">
      <div className="gift-stage"><GiftCard face={face} back={back && !forMe} code={bought?.code} open={open} onTap={bought?.code ? () => setOpen(true) : undefined} /></div>
      {bought ? <Bought bought={bought} face={face} forMe={forMe} link={bought.code ? linkFor(bought.code) : ""} again={() => { setBought(null); setOpen(false); setF({ toEmail: "", toName: "", fromName: f.fromName, message: "" }); }} /> : (
        <form className="gift-form" onSubmit={(e) => void pay(e)} noValidate>
          <h1 className="an">Gift <br />card</h1>
          <label className="gift-amt"><span>Amount</span>
            <span className="gift-big"><b>₹</b><input ref={box} name="amount" inputMode="numeric" autoComplete="off" value={typed ? inr(amount) : ""} aria-describedby="gift-low" aria-invalid={low} onFocus={(e) => { setBack(false); e.target.select(); }}
              onChange={(e) => { right.current = e.target.value.slice(e.target.selectionStart ?? 99).replace(/\D/g, "").length; const d = e.target.value.replace(/\D/g, "").replace(/^0+/, "").slice(0, 8); setTyped(d); setProblem(""); }} /></span>
            <small id="gift-low" className={typed && low ? "bad" : ""}>Any amount from ₹{GIFT_MIN}.</small>
          </label>
          <div className="gift-row">{QUICK.map((q) => <button key={q} type="button" aria-pressed={amount === q} onClick={() => { setTyped(String(q)); setBack(false); setProblem(""); }}>₹{inr(q)}</button>)}</div>
          <fieldset className="gift-fin"><legend>Card</legend>{FINISHES.map((x) => <label key={x.key} className={x.key}><input type="radio" name="finish" checked={finish === x.key} onChange={() => { setFinish(x.key); setBack(false); }} /><i />{x.label}</label>)}</fieldset>
          <div className="gift-who" role="group" aria-label="Who is it for">
            <button type="button" aria-pressed={!forMe} onClick={() => setForMe(false)}>For someone else</button>
            <button type="button" aria-pressed={forMe} onClick={() => { setForMe(true); setBack(false); }}>For me</button><i style={{ transform: `translateX(${forMe ? 100 : 0}%)` }} />
          </div>
          {!forMe && <div className="gift-two">
            <label>Their name<input name="toName" maxLength={24} value={f.toName} onChange={set("toName")} onFocus={() => setBack(true)} /></label>
            <label>Your name<input name="fromName" maxLength={24} value={f.fromName} onChange={set("fromName")} onFocus={() => setBack(true)} autoComplete="given-name" /></label>
            <label className="w">Message<textarea name="message" rows={2} maxLength={140} value={f.message} onChange={set("message")} onFocus={() => setBack(true)} /></label>
          </div>}
          {(!forMe || !email) && <label className="gift-mail">{forMe ? "Your email" : "Their email"}<input name="toEmail" type="email" inputMode="email" autoComplete={forMe ? "email" : "off"} maxLength={200} value={f.toEmail} onChange={set("toEmail")} onFocus={() => setBack(false)} /></label>}
          {forMe && email && <p className="gift-note">The code comes here and to {email}.</p>}
          {askSignIn && !ready && <div className="gift-sign"><p>Sign in, so your card is saved to your account. What you wrote stays here.</p>{signIn}</div>}
          <p className="gift-bad" role="alert">{problem}</p>
          <button className="gift-pay" disabled={busy}>{busy ? <Loader2 className="h-5 w-5 animate-spin" /> : null}{busy ? "Opening payment" : `Pay ₹${inr(amount)}`}</button>
          <p className="gift-note">Works on everything at zankyo.in, also with your Club price. What isn't used stays on the card.</p>
        </form>
      )}
    </div>
  );
}

function Bought({ bought, face, forMe, link, again }: { bought: GiftBought; face: CardFace; forMe: boolean; link: string; again: () => void }) {
  const [copied, setCopied] = useState(""), [photo, setPhoto] = useState<File | null>(null);
  // Made beforehand: the share menu only opens right after a tap, without waiting.
  useEffect(() => { if (bought.code) void cardPhoto(face, bought.code).then(setPhoto).catch(() => {}); /* once per card */ }, [bought.code]); // eslint-disable-line react-hooks/exhaustive-deps
  const copy = (what: string, text: string) => void navigator.clipboard.writeText(text).then(() => { setCopied(what); window.setTimeout(() => setCopied(""), 1800); }).catch(() => {});
  return (
    <div className="gift-form gift-done" role="status">
      <h1 className="an">{bought.code ? "It's paid" : "Almost there"}</h1>
      <p>{bought.code ? <>₹{inr(face.amount)} is on the card. {forMe ? "The code is also in your inbox:" : "We sent it to"} <b>{bought.sentTo}</b>.</> : <>Your payment is being confirmed by the bank. The code then goes to <b>{bought.sentTo}</b> by itself.</>}</p>
      <p className="gift-thx">Thank you for your purchase and your trust.</p>
      {bought.code && <div className="gift-acts">
        <button type="button" className="gift-pay" onClick={() => void sendCard(face, bought.code!, link, photo)}><Send className="h-5 w-5" />Send the card</button>
        <button type="button" className="gift-line" onClick={() => copy("code", bought.code!)}><span>{copied === "code" ? <Check className="h-5 w-5" /> : <Copy className="h-5 w-5" />}{copied === "code" ? "Copied" : "Copy the code"}</span></button>
        <button type="button" className="gift-line" onClick={again}>Buy another card</button>
      </div>}
    </div>
  );
}
