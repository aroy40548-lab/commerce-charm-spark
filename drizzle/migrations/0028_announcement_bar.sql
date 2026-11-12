-- Top announcement marquee + first-time buyer popup, controlled from Admin → Settings → Store details.
ALTER TABLE public.store_settings ADD COLUMN IF NOT EXISTS announcement_enabled boolean NOT NULL DEFAULT true;
ALTER TABLE public.store_settings ADD COLUMN IF NOT EXISTS announcement_tag text NOT NULL DEFAULT 'First drop';
ALTER TABLE public.store_settings ADD COLUMN IF NOT EXISTS announcement_text text NOT NULL DEFAULT '20% off for first-time buyers';
ALTER TABLE public.store_settings ADD COLUMN IF NOT EXISTS announcement_code text NOT NULL DEFAULT 'FIRST20';
ALTER TABLE public.store_settings ADD COLUMN IF NOT EXISTS announcement_ends_at timestamptz DEFAULT '2026-12-27T18:29:59.999Z';
ALTER TABLE public.store_settings ADD COLUMN IF NOT EXISTS announcement_dialog_title text NOT NULL DEFAULT '20% Off';
ALTER TABLE public.store_settings ADD COLUMN IF NOT EXISTS announcement_dialog_desc text NOT NULL DEFAULT 'Your first ZANKYO order. Use the code before the archive closes.';
