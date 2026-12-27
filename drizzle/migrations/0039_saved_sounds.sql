-- Saved sounds: people keep a reel's sound in their account, next to saved posts and reels.
-- Safe to run more than once.
ALTER TABLE public.saves DROP CONSTRAINT IF EXISTS saves_kind_check;
ALTER TABLE public.saves ADD CONSTRAINT saves_kind_check CHECK (kind IN ('post','reel','sound'));
