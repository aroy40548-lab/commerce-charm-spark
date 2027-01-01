import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { STAGES, cancelUntil, STAGE_WORD, bookingNo } from "@/lib/prebook";
import { myPrebooks } from "@/lib/prebook.functions";

const inr = (n: number) => `₹${n.toLocaleString("en-IN")}`;
const day = (d: string) => (d ? new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata" }) : "");

/** The pre-bookings of the signed-in person, on the pre-book page and in the account. They follow the steps set in Admin. */
export function MyBookings() {
  const { user } = useAuth();
  const q = useQuery({ queryKey: ["my-prebooks", user?.id], enabled: !!user, queryFn: () => myPrebooks(), refetchInterval: 60_000, refetchOnWindowFocus: true });
  if (!user || !q.data?.length) return null;
  return (
    <section className="pbk" aria-label="Your pre-bookings">
      <h2>{q.data.length > 1 ? "Your pre-bookings" : "Your pre-booking"}</h2>
      <ul>{q.data.map((b) => {
        const at = STAGES.indexOf(b.stage), gone = b.status === "refunded";
        return (
          <li key={b.id}>
            <p className="pbk-no">{bookingNo(b.id)}</p>
            <p>ZANKYO Black Raw Denim, waist {b.size}. Booked on {day(b.at)}.</p>
            {gone ? <p><b>{inr(b.paid)} refunded</b></p> : <>
              <ol style={{ "--at": at } as React.CSSProperties}>{STAGES.map((s, i) => <li key={s} data-done={i <= at ? "" : undefined} aria-current={i === at ? "step" : undefined}>{STAGE_WORD[s]}</li>)}</ol>
              <p>{b.left > 0 ? <>{inr(b.paid)} paid. <b>{inr(b.left)} to pay before shipping.</b></> : <>Fully paid, {inr(b.price)}.</>}</p>
              {b.at && b.stage !== "shipped" && b.stage !== "delivered" && cancelUntil(b.at).getTime() > Date.now() && <p>You can cancel for a full refund until {day(cancelUntil(b.at).toISOString())}. Write to <a href={`mailto:help@zankyo.in?subject=${encodeURIComponent(`Cancel booking ${bookingNo(b.id)}`)}`}>help@zankyo.in</a>.</p>}
              {b.track && b.stage === "shipped" && <a href={b.track} target="_blank" rel="noopener noreferrer">Track your pair</a>}
            </>}
          </li>
        );
      })}</ul>
    </section>
  );
}
