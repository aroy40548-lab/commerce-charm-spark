-- Ten rupees for a meal, added by the shopper at checkout. It is part of the order's total.
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS donation numeric(10,2) NOT NULL DEFAULT 0;
