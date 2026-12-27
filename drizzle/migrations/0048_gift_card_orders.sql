-- Gift cards bought on the website. A card is made only when its payment has arrived.
CREATE TABLE IF NOT EXISTS public.gift_card_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  amount numeric(10,2) NOT NULL CHECK (amount >= 100),
  finish text NOT NULL DEFAULT 'steel' CHECK (finish IN ('steel','bone','red')),
  to_email text NOT NULL, to_name text NOT NULL DEFAULT '', from_name text NOT NULL DEFAULT '', message text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','paid')),
  razorpay_order_id text UNIQUE,
  razorpay_payment_id text UNIQUE,
  gift_card_id uuid UNIQUE REFERENCES public.gift_cards(id) ON DELETE SET NULL,
  mail text,
  created_at timestamptz NOT NULL DEFAULT now(),
  paid_at timestamptz
);
CREATE INDEX IF NOT EXISTS gift_card_orders_user_idx ON public.gift_card_orders (user_id, paid_at DESC);
ALTER TABLE public.gift_card_orders ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.gift_card_orders FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.gift_card_orders TO service_role;

-- Makes the card once. Asking again gives the same code back.
CREATE OR REPLACE FUNCTION public.gift_card_paid(_order uuid, _payment text, _code text) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE o public.gift_card_orders; g uuid; c text;
BEGIN
  SELECT * INTO o FROM public.gift_card_orders WHERE id = _order FOR UPDATE;
  IF NOT FOUND OR coalesce(_payment, '') = '' OR length(coalesce(_code, '')) < 16 THEN RETURN NULL; END IF;
  IF o.status = 'paid' THEN SELECT code INTO c FROM public.gift_cards WHERE id = o.gift_card_id; RETURN c; END IF;
  INSERT INTO public.gift_cards (code, initial_value, balance, customer_email, note)
    VALUES (_code, o.amount, o.amount, o.to_email, 'Bought on the website') RETURNING id INTO g;
  UPDATE public.gift_card_orders SET status = 'paid', paid_at = now(), razorpay_payment_id = _payment, gift_card_id = g WHERE id = o.id;
  RETURN _code;
END $$;
REVOKE ALL ON FUNCTION public.gift_card_paid(uuid, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.gift_card_paid(uuid, text, text) TO service_role;
