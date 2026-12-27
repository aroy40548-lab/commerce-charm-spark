-- Club by autopay: Razorpay takes the price every month until the member stops it.
CREATE TABLE IF NOT EXISTS public.club_plans (key text PRIMARY KEY, plan_id text NOT NULL, created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS public.club_subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  tier_id uuid NOT NULL REFERENCES public.membership_tiers(id),
  subscription_id text NOT NULL UNIQUE,
  amount numeric(10,2) NOT NULL CHECK (amount > 0),
  status text NOT NULL DEFAULT 'created' CHECK (status IN ('created','active','pending','halted','cancelled','completed')),
  current_end timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS club_subscriptions_user_idx ON public.club_subscriptions (user_id, created_at DESC);
ALTER TABLE public.club_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.club_subscriptions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.club_plans, public.club_subscriptions FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.club_plans, public.club_subscriptions TO service_role;
ALTER TABLE public.user_memberships DROP CONSTRAINT IF EXISTS user_memberships_source_check;
ALTER TABLE public.user_memberships ADD CONSTRAINT user_memberships_source_check CHECK (source IN ('purchase','checkout','grant','autopay'));
CREATE UNIQUE INDEX IF NOT EXISTS user_memberships_autopay_uq ON public.user_memberships (razorpay_payment_id) WHERE source = 'autopay';

-- One paid month: exactly once per payment, only for the full price. One extra day covers the time the bank needs.
CREATE OR REPLACE FUNCTION public.club_charge(_sub text, _payment text, _amount numeric, _from timestamptz, _to timestamptz) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE s public.club_subscriptions; d int; e timestamptz;
BEGIN
  SELECT * INTO s FROM public.club_subscriptions WHERE subscription_id = _sub FOR UPDATE;
  IF NOT FOUND OR coalesce(_payment, '') = '' OR _amount IS DISTINCT FROM s.amount THEN RETURN false; END IF;
  IF EXISTS (SELECT 1 FROM public.user_memberships WHERE razorpay_payment_id = _payment) THEN RETURN true; END IF;
  SELECT duration_days INTO d FROM public.membership_tiers WHERE id = s.tier_id;
  e := coalesce(_to, now() + make_interval(days => d));
  INSERT INTO public.user_memberships (user_id, tier_id, status, source, amount, starts_at, expires_at, razorpay_payment_id)
    VALUES (s.user_id, s.tier_id, 'active', 'autopay', s.amount, least(coalesce(_from, now()), now()), e + interval '1 day', _payment);
  UPDATE public.club_subscriptions SET current_end = greatest(current_end, e), status = CASE WHEN status IN ('cancelled','completed') THEN status ELSE 'active' END WHERE id = s.id;
  PERFORM public.refresh_member_badge(s.user_id);
  RETURN true;
END $$;
REVOKE ALL ON FUNCTION public.club_charge(text, text, numeric, timestamptz, timestamptz) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.club_charge(text, text, numeric, timestamptz, timestamptz) TO service_role;
