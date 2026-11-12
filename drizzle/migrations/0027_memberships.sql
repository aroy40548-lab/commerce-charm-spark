-- ZANKYO Club memberships: paid passes that give a flat discount on every item,
-- free standard shipping, early drop access, social badges, feed boost and (top tier) 4% affiliate commission.

CREATE TABLE IF NOT EXISTS public.membership_tiers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9-]{2,40}$'),
  name text NOT NULL,
  badge text NOT NULL DEFAULT 'silver' CHECK (badge IN ('silver','gold','obsidian')),
  price numeric(10,2) NOT NULL CHECK (price >= 0),
  duration_days integer NOT NULL CHECK (duration_days BETWEEN 1 AND 3650),
  discount_per_item numeric(10,2) NOT NULL DEFAULT 0 CHECK (discount_per_item >= 0),
  affiliate_rate numeric(5,2) CHECK (affiliate_rate IS NULL OR (affiliate_rate >= 0 AND affiliate_rate <= 50)),
  early_drop_hours integer NOT NULL DEFAULT 0 CHECK (early_drop_hours BETWEEN 0 AND 720),
  feed_boost numeric(4,2) NOT NULL DEFAULT 1 CHECK (feed_boost BETWEEN 1 AND 10),
  free_shipping boolean NOT NULL DEFAULT true,
  vault_access boolean NOT NULL DEFAULT false,
  is_active boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.membership_tiers TO service_role;
ALTER TABLE public.membership_tiers ENABLE ROW LEVEL SECURITY;

INSERT INTO public.membership_tiers (slug, name, badge, price, duration_days, discount_per_item, affiliate_rate, early_drop_hours, feed_boost, free_shipping, vault_access, sort_order) VALUES
  ('silver',   'Silver Pass',   'silver',   99,  90,  150, NULL, 0,  1,   true, false, 1),
  ('gold',     'Gold Club',     'gold',     199, 90,  300, NULL, 1,  1.5, true, false, 2),
  ('obsidian', 'Obsidian VIP',  'obsidian', 499, 365, 300, 4,    24, 2.5, true, true,  3)
ON CONFLICT (slug) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.user_memberships (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  tier_id uuid NOT NULL REFERENCES public.membership_tiers(id),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','active','expired','cancelled')),
  source text NOT NULL DEFAULT 'purchase' CHECK (source IN ('purchase','checkout','grant')),
  days integer CHECK (days IS NULL OR days BETWEEN 1 AND 3650),
  amount numeric(10,2) NOT NULL DEFAULT 0,
  starts_at timestamptz,
  expires_at timestamptz,
  razorpay_order_id text,
  razorpay_payment_id text,
  order_id uuid REFERENCES public.orders(id) ON DELETE SET NULL,
  granted_by text,
  note text,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.user_memberships TO service_role;
ALTER TABLE public.user_memberships ENABLE ROW LEVEL SECURITY;
CREATE INDEX IF NOT EXISTS user_memberships_user_idx ON public.user_memberships (user_id, status, expires_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS user_memberships_rzp_order_uq ON public.user_memberships (razorpay_order_id) WHERE razorpay_order_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS user_memberships_order_uq ON public.user_memberships (order_id) WHERE order_id IS NOT NULL;

ALTER TABLE public.store_settings ADD COLUMN IF NOT EXISTS membership_enabled boolean NOT NULL DEFAULT true;
ALTER TABLE public.store_settings ADD COLUMN IF NOT EXISTS membership_schedule_start timestamptz;
ALTER TABLE public.store_settings ADD COLUMN IF NOT EXISTS membership_schedule_end timestamptz;
ALTER TABLE public.store_settings ADD COLUMN IF NOT EXISTS tryon_members_only boolean NOT NULL DEFAULT false;
ALTER TABLE public.store_settings ADD COLUMN IF NOT EXISTS membership_free_shipping boolean NOT NULL DEFAULT true;
ALTER TABLE public.store_settings ADD COLUMN IF NOT EXISTS membership_early_access boolean NOT NULL DEFAULT true;

-- Money on the order: member discount (already included in orders.discount) and a pass bought at checkout.
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS member_discount numeric(10,2) NOT NULL DEFAULT 0;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS membership_fee numeric(10,2) NOT NULL DEFAULT 0;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS member_tier text;

-- Vault: drops only members with vault access can see.
ALTER TABLE public.drops ADD COLUMN IF NOT EXISTS vip_only boolean NOT NULL DEFAULT false;

-- Badge cache on the public profile, so social screens can show it without extra lookups.
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS member_badge text;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS member_until timestamptz;

-- Members can't give themselves a badge through the profile update policy.
CREATE OR REPLACE FUNCTION public.profiles_guard()
RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public' AS $$
BEGIN
  IF current_user IN ('service_role', 'postgres', 'supabase_admin') THEN RETURN NEW; END IF;
  IF TG_OP = 'INSERT' THEN
    NEW.verified := false; NEW.verified_at := NULL; NEW.account_status := 'active';
    NEW.status_reason := NULL; NEW.status_changed_at := NULL; NEW.status_changed_by := NULL; NEW.feed_priority := 0;
    NEW.member_badge := NULL; NEW.member_until := NULL;
  ELSE
    NEW.verified := OLD.verified; NEW.verified_at := OLD.verified_at; NEW.account_status := OLD.account_status;
    NEW.status_reason := OLD.status_reason; NEW.status_changed_at := OLD.status_changed_at;
    NEW.status_changed_by := OLD.status_changed_by; NEW.feed_priority := OLD.feed_priority;
    NEW.member_badge := OLD.member_badge; NEW.member_until := OLD.member_until;
  END IF;
  IF NEW.avatar_path IS NOT NULL AND NEW.avatar_path !~ ('^avatars/' || NEW.id::text || '/[A-Za-z0-9._-]+$') THEN
    RAISE EXCEPTION 'Invalid avatar path';
  END IF;
  RETURN NEW;
END $$;

-- The member's best live pass (highest tier first).
CREATE OR REPLACE FUNCTION public.active_membership(_user uuid)
RETURNS public.user_memberships LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT m.* FROM public.user_memberships m JOIN public.membership_tiers t ON t.id = m.tier_id
  WHERE m.user_id = _user AND m.status = 'active' AND m.starts_at <= now() AND m.expires_at > now()
  ORDER BY t.sort_order DESC, m.expires_at DESC LIMIT 1
$$;
REVOKE ALL ON FUNCTION public.active_membership(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.active_membership(uuid) TO service_role;

CREATE OR REPLACE FUNCTION public.refresh_member_badge(_user uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE m public.user_memberships%ROWTYPE; b text;
BEGIN
  m := public.active_membership(_user);
  IF m.id IS NULL THEN
    UPDATE public.profiles SET member_badge = NULL, member_until = NULL WHERE id = _user;
  ELSE
    SELECT badge INTO b FROM public.membership_tiers WHERE id = m.tier_id;
    UPDATE public.profiles SET member_badge = b, member_until = m.expires_at WHERE id = _user;
  END IF;
END $$;
REVOKE ALL ON FUNCTION public.refresh_member_badge(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.refresh_member_badge(uuid) TO service_role;

-- Turns a pending pass into a live one, exactly once. Buying the same tier again extends it.
CREATE OR REPLACE FUNCTION public.activate_membership(_membership_id uuid, _payment_id text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE m public.user_memberships%ROWTYPE; t public.membership_tiers%ROWTYPE; s timestamptz;
BEGIN
  SELECT * INTO m FROM public.user_memberships WHERE id = _membership_id FOR UPDATE;
  IF NOT FOUND THEN RETURN false; END IF;
  IF m.status <> 'pending' THEN RETURN m.status = 'active'; END IF;
  SELECT * INTO t FROM public.membership_tiers WHERE id = m.tier_id;
  SELECT GREATEST(now(), coalesce(max(expires_at), now())) INTO s FROM public.user_memberships
    WHERE user_id = m.user_id AND tier_id = m.tier_id AND status = 'active' AND expires_at > now();
  UPDATE public.user_memberships SET
    status = 'active', starts_at = s,
    expires_at = s + make_interval(days => coalesce(m.days, t.duration_days)),
    razorpay_payment_id = coalesce(_payment_id, razorpay_payment_id)
  WHERE id = m.id;
  PERFORM public.refresh_member_badge(m.user_id);
  RETURN true;
END $$;
REVOKE ALL ON FUNCTION public.activate_membership(uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.activate_membership(uuid, text) TO service_role;

-- commit_order: (1) an Obsidian-style tier with its own affiliate rate earns that rate if it is higher;
-- (2) a pass bought together with a paid order goes live when the order is paid.
CREATE OR REPLACE FUNCTION public.commit_order(_order_id uuid, _payment_id text, _status text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  o public.orders%ROWTYPE;
  a public.affiliates%ROWTYPE;
  r numeric;
  mr numeric;
  base numeric;
  pm uuid;
BEGIN
  IF _status NOT IN ('paid','confirmed') THEN RAISE EXCEPTION 'bad status %', _status; END IF;
  SELECT * INTO o FROM public.orders WHERE id = _order_id FOR UPDATE;
  IF NOT FOUND THEN RETURN false; END IF;
  IF o.status <> 'pending' THEN
    IF o.status = 'confirmed' AND _status = 'paid' THEN
      UPDATE public.orders SET status = 'paid', paid_at = now(), razorpay_payment_id = coalesce(_payment_id, razorpay_payment_id) WHERE id = _order_id;
    END IF;
    RETURN true;
  END IF;

  UPDATE public.product_variants v SET stock = GREATEST(v.stock - i.quantity, 0)
    FROM public.order_items i WHERE i.order_id = _order_id AND i.variant_id = v.id;
  INSERT INTO public.inventory_adjustments (variant_id, delta, stock_after, reason, actor)
    SELECT v.id, -i.quantity, v.stock, 'Order ZK' || o.order_number, 'system'
    FROM public.order_items i JOIN public.product_variants v ON v.id = i.variant_id WHERE i.order_id = _order_id;

  IF o.discount_code IS NOT NULL THEN
    UPDATE public.discounts SET used_count = used_count + 1 WHERE code = o.discount_code;
  END IF;
  IF o.gift_card_code IS NOT NULL AND o.gift_card_amount > 0 THEN
    UPDATE public.gift_cards SET balance = GREATEST(balance - o.gift_card_amount, 0) WHERE code = o.gift_card_code;
  END IF;

  IF o.affiliate_id IS NOT NULL THEN
    SELECT * INTO a FROM public.affiliates WHERE id = o.affiliate_id;
    IF FOUND AND a.status = 'active' AND a.user_id IS DISTINCT FROM o.user_id THEN
      SELECT coalesce(a.commission_rate, s.affiliate_rate) INTO r FROM public.store_settings s WHERE s.id = 1;
      IF a.user_id IS NOT NULL THEN
        SELECT t.affiliate_rate INTO mr FROM public.membership_tiers t WHERE t.id = (public.active_membership(a.user_id)).tier_id;
        IF mr IS NOT NULL AND mr > r THEN r := mr; END IF;
      END IF;
      base := public.affiliate_commission_base(o.id);
      IF base > 0 THEN
        INSERT INTO public.affiliate_commissions (affiliate_id, order_id, order_amount, rate, amount, product_ids, reel_id)
          VALUES (a.id, o.id, base, r, round(base * r / 100, 2), o.affiliate_product_ids, o.reel_id)
          ON CONFLICT (order_id) DO NOTHING;
      END IF;
    END IF;
  END IF;

  UPDATE public.orders SET
    status = _status,
    stock_committed = true,
    razorpay_payment_id = coalesce(_payment_id, razorpay_payment_id),
    paid_at = CASE WHEN _status = 'paid' THEN now() ELSE paid_at END
  WHERE id = _order_id;
  INSERT INTO public.order_events (order_id, kind, message, actor)
    VALUES (_order_id, _status, CASE WHEN _status = 'paid' THEN 'Payment received' ELSE 'Cash on delivery order confirmed' END, 'system');

  IF _status = 'paid' THEN
    SELECT id INTO pm FROM public.user_memberships WHERE order_id = _order_id AND status = 'pending';
    IF pm IS NOT NULL THEN
      PERFORM public.activate_membership(pm, _payment_id);
      INSERT INTO public.order_events (order_id, kind, message, actor)
        VALUES (_order_id, 'note', 'ZANKYO Club pass activated', 'system');
    END IF;
  END IF;
  RETURN true;
END $$;
REVOKE ALL ON FUNCTION public.commit_order(uuid, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.commit_order(uuid, text, text) TO service_role;
