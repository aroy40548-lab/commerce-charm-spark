-- Club: how many pieces a month get the member discount (Silver 3, Gold 5, Obsidian 10). Empty = no limit. Change it in Admin, Membership.
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'membership_tiers' AND column_name = 'monthly_pieces') THEN
    ALTER TABLE public.membership_tiers ADD COLUMN monthly_pieces int CHECK (monthly_pieces IS NULL OR monthly_pieces > 0);
    UPDATE public.membership_tiers SET monthly_pieces = CASE badge WHEN 'silver' THEN 3 WHEN 'gold' THEN 5 WHEN 'obsidian' THEN 10 END;
  END IF;
END $$;
