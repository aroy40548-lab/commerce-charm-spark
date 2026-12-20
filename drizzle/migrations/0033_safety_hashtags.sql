-- 1. Hashtags: every # used in a post or reel, with how often it is used
CREATE TABLE IF NOT EXISTS public.hashtags (
  tag text PRIMARY KEY CHECK (char_length(tag) BETWEEN 2 AND 30),
  uses integer NOT NULL DEFAULT 0,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_used_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS hashtags_top_idx ON public.hashtags (uses DESC, last_used_at DESC);
CREATE TABLE IF NOT EXISTS public.hashtag_items (
  tag text NOT NULL REFERENCES public.hashtags(tag) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('post','reel')),
  item_id uuid NOT NULL,
  user_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tag, kind, item_id)
);
CREATE INDEX IF NOT EXISTS hashtag_items_item_idx ON public.hashtag_items (kind, item_id);
CREATE INDEX IF NOT EXISTS hashtag_items_new_idx ON public.hashtag_items (tag, created_at DESC);

-- 2. Likes on comments
CREATE TABLE IF NOT EXISTS public.comment_likes (
  kind text NOT NULL CHECK (kind IN ('post','reel')),
  comment_id uuid NOT NULL,
  user_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (kind, comment_id, user_id)
);

-- Only the store's server may touch these
GRANT ALL ON public.hashtags, public.hashtag_items, public.comment_likes TO service_role;
ALTER TABLE public.hashtags ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hashtag_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.comment_likes ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.hashtag_count() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN UPDATE public.hashtags SET uses = uses + 1, last_used_at = now() WHERE tag = NEW.tag; RETURN NEW; END IF;
  UPDATE public.hashtags SET uses = GREATEST(uses - 1, 0) WHERE tag = OLD.tag; RETURN OLD;
END $$;
DROP TRIGGER IF EXISTS hashtag_count ON public.hashtag_items;
CREATE TRIGGER hashtag_count AFTER INSERT OR DELETE ON public.hashtag_items FOR EACH ROW EXECUTE FUNCTION public.hashtag_count();

-- A deleted post, reel or comment takes its hashtags and likes with it (TG_ARGV[0] = post or reel)
CREATE OR REPLACE FUNCTION public.forget_item_tags() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN DELETE FROM public.hashtag_items WHERE kind = TG_ARGV[0] AND item_id = OLD.id; RETURN OLD; END $$;
CREATE OR REPLACE FUNCTION public.forget_comment_likes() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN DELETE FROM public.comment_likes WHERE kind = TG_ARGV[0] AND comment_id = OLD.id; RETURN OLD; END $$;
DROP TRIGGER IF EXISTS forget_item_tags ON public.posts;
CREATE TRIGGER forget_item_tags AFTER DELETE ON public.posts FOR EACH ROW EXECUTE FUNCTION public.forget_item_tags('post');
DROP TRIGGER IF EXISTS forget_item_tags ON public.reels;
CREATE TRIGGER forget_item_tags AFTER DELETE ON public.reels FOR EACH ROW EXECUTE FUNCTION public.forget_item_tags('reel');
DROP TRIGGER IF EXISTS forget_comment_likes ON public.post_comments;
CREATE TRIGGER forget_comment_likes AFTER DELETE ON public.post_comments FOR EACH ROW EXECUTE FUNCTION public.forget_comment_likes('post');
DROP TRIGGER IF EXISTS forget_comment_likes ON public.reel_comments;
CREATE TRIGGER forget_comment_likes AFTER DELETE ON public.reel_comments FOR EACH ROW EXECUTE FUNCTION public.forget_comment_likes('reel');

-- Hashtags already written in older captions
INSERT INTO public.hashtags (tag, created_by)
  SELECT DISTINCT ON (t) t, user_id FROM (
    SELECT lower(m[1]) t, user_id, created_at FROM public.posts, regexp_matches(caption, '#([A-Za-z0-9_]{2,30})', 'g') m
    UNION ALL SELECT lower(m[1]), user_id, created_at FROM public.reels, regexp_matches(caption, '#([A-Za-z0-9_]{2,30})', 'g') m
  ) x ORDER BY t, created_at ON CONFLICT (tag) DO NOTHING;
INSERT INTO public.hashtag_items (tag, kind, item_id, user_id, created_at)
  SELECT DISTINCT lower(m[1]), 'post', id, user_id, created_at FROM public.posts, regexp_matches(caption, '#([A-Za-z0-9_]{2,30})', 'g') m
  UNION SELECT DISTINCT lower(m[1]), 'reel', id, user_id, created_at FROM public.reels, regexp_matches(caption, '#([A-Za-z0-9_]{2,30})', 'g') m
  ON CONFLICT DO NOTHING;

-- 3. Nobody can give themselves a Club badge, a verified tick or a place in the feed by writing to the database directly
CREATE OR REPLACE FUNCTION public.profiles_guard()
RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public' AS $$
BEGIN
  IF current_user IN ('service_role', 'postgres', 'supabase_admin') THEN RETURN NEW; END IF;
  IF TG_OP = 'INSERT' THEN
    NEW.verified := false; NEW.verified_at := NULL; NEW.account_status := 'active';
    NEW.status_reason := NULL; NEW.status_changed_at := NULL; NEW.status_changed_by := NULL; NEW.feed_priority := 1;
    NEW.member_badge := NULL; NEW.member_until := NULL;
  ELSE
    NEW.verified := OLD.verified; NEW.verified_at := OLD.verified_at; NEW.account_status := OLD.account_status;
    NEW.status_reason := OLD.status_reason; NEW.status_changed_at := OLD.status_changed_at;
    NEW.status_changed_by := OLD.status_changed_by; NEW.feed_priority := OLD.feed_priority;
    NEW.member_badge := OLD.member_badge; NEW.member_until := OLD.member_until; NEW.email := OLD.email;
  END IF;
  IF NEW.avatar_path IS NOT NULL AND NEW.avatar_path !~ ('^avatars/' || NEW.id::text || '/[A-Za-z0-9._-]+$') THEN
    RAISE EXCEPTION 'Invalid avatar path';
  END IF;
  RETURN NEW;
END $$;

-- 4. An order is only accepted when the stock, gift card and one-time code are really still there.
--    Without an online payment it is refused. When money was already taken online, the order is kept and the owner gets a warning on it.
CREATE OR REPLACE FUNCTION public.commit_order(_order_id uuid, _payment_id text, _status text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  o public.orders%ROWTYPE;
  a public.affiliates%ROWTYPE;
  r numeric;
  mr numeric;
  base numeric;
  pm uuid;
  gift numeric;
  problem text := '';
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

  -- One buyer at a time for the same piece, gift card or code
  PERFORM id FROM public.product_variants WHERE id IN (SELECT variant_id FROM public.order_items WHERE order_id = _order_id) ORDER BY id FOR UPDATE;
  IF EXISTS (SELECT 1 FROM (SELECT variant_id, sum(quantity) q FROM public.order_items WHERE order_id = _order_id GROUP BY variant_id) i
             JOIN public.product_variants v ON v.id = i.variant_id WHERE v.stock < i.q) THEN
    problem := 'sold_out';
  END IF;
  IF o.gift_card_code IS NOT NULL AND o.gift_card_amount > 0 THEN
    SELECT balance INTO gift FROM public.gift_cards WHERE code = o.gift_card_code AND active FOR UPDATE;
    IF coalesce(gift, 0) < o.gift_card_amount THEN problem := 'gift_card_used'; END IF;
  END IF;
  IF o.discount_code IS NOT NULL THEN
    PERFORM code FROM public.discounts WHERE code = o.discount_code FOR UPDATE;
    IF EXISTS (SELECT 1 FROM public.discounts d WHERE d.code = o.discount_code AND (
         (d.usage_limit IS NOT NULL AND d.used_count >= d.usage_limit)
         OR (d.first_order_only AND EXISTS (SELECT 1 FROM public.orders x WHERE x.user_id = o.user_id AND x.id <> o.id AND x.status IN ('paid','confirmed','shipped','delivered','refunded')))
         OR (d.once_per_customer AND EXISTS (SELECT 1 FROM public.orders x WHERE x.user_id = o.user_id AND x.id <> o.id AND x.discount_code = o.discount_code AND x.status IN ('paid','confirmed','shipped','delivered','refunded')))
       )) THEN
      problem := 'code_used';
    END IF;
  END IF;
  IF problem <> '' AND _payment_id IS NULL THEN RAISE EXCEPTION 'order_refused:%', problem; END IF;

  UPDATE public.product_variants v SET stock = GREATEST(v.stock - i.q, 0)
    FROM (SELECT variant_id, sum(quantity)::int q FROM public.order_items WHERE order_id = _order_id GROUP BY variant_id) i WHERE i.variant_id = v.id;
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
  IF problem <> '' THEN
    INSERT INTO public.order_events (order_id, kind, message, actor) VALUES (_order_id, 'note', 'CHECK BEFORE SHIPPING: ' || CASE problem
      WHEN 'sold_out' THEN 'a piece sold out while this customer was paying.'
      WHEN 'gift_card_used' THEN 'the gift card was already used up in another order, so ₹' || (o.gift_card_amount - coalesce(gift, 0)) || ' is missing.'
      ELSE 'the one-time discount code was already used in another order.' END, 'system');
  END IF;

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

-- 5. How people react to each reel, for the fair feed (people, not clicks; the creator's own reactions don't count)
CREATE OR REPLACE FUNCTION public.reel_engagement(_ids uuid[])
RETURNS TABLE (reel_id uuid, likes integer, dislikes integer, comments integer, saves integer)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT r.id,
    (SELECT count(*)::int FROM public.reel_votes v WHERE v.reel_id = r.id AND v.value = 1 AND v.user_id <> r.user_id),
    (SELECT count(*)::int FROM public.reel_votes v WHERE v.reel_id = r.id AND v.value = -1 AND v.user_id <> r.user_id),
    (SELECT count(DISTINCT c.user_id)::int FROM public.reel_comments c WHERE c.reel_id = r.id AND NOT c.hidden AND c.user_id <> r.user_id),
    (SELECT count(*)::int FROM public.saves s WHERE s.kind = 'reel' AND s.item_id = r.id AND s.user_id <> r.user_id)
  FROM public.reels r WHERE r.id = ANY(_ids)
$$;
REVOKE ALL ON FUNCTION public.reel_engagement(uuid[]) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reel_engagement(uuid[]) TO service_role;
REVOKE ALL ON FUNCTION public.hashtag_count(), public.forget_item_tags(), public.forget_comment_likes() FROM PUBLIC, anon, authenticated;
