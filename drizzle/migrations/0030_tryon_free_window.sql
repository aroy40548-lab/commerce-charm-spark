-- Live try-on (Decart) launch window: free for everyone until tryon_free_until, then members only automatically.
-- tryon_lock_modal: after the switch, non-members see the Club upgrade popup (true) or no try-on button at all (false).
ALTER TABLE public.store_settings ADD COLUMN IF NOT EXISTS tryon_free_until timestamptz;
ALTER TABLE public.store_settings ADD COLUMN IF NOT EXISTS tryon_lock_modal boolean NOT NULL DEFAULT true;

-- Launch offer: 1 year + 5 months from 12 Nov 2026 → 12 Apr 2028, 00:00 IST.
UPDATE public.store_settings
SET tryon_free_until = '2028-04-12T00:00:00+05:30', tryon_members_only = false
WHERE id = 1 AND tryon_free_until IS NULL;
