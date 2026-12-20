-- Every Club pass now lasts one month. Passes already bought keep the end date they were sold with.
UPDATE public.membership_tiers SET duration_days = 30 WHERE duration_days <> 30;
