-- Sounds on posts, stories and reels: which part plays, and for how long.
-- Safe to run more than once.
CREATE TABLE IF NOT EXISTS public.item_sounds (
  kind text NOT NULL CHECK (kind IN ('post','story','reel')),
  item_id uuid NOT NULL,
  sound_reel_id uuid NOT NULL REFERENCES public.reels(id) ON DELETE CASCADE,
  start_at numeric NOT NULL DEFAULT 0 CHECK (start_at >= 0 AND start_at <= 60),
  seconds numeric NOT NULL CHECK (seconds >= 1 AND seconds <= 60),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (kind, item_id)
);
CREATE INDEX IF NOT EXISTS item_sounds_sound_idx ON public.item_sounds (sound_reel_id);
-- Only the store's server may touch it
GRANT ALL ON public.item_sounds TO service_role;
ALTER TABLE public.item_sounds ENABLE ROW LEVEL SECURITY;

-- A deleted post, story or reel takes its sound setting with it
CREATE OR REPLACE FUNCTION public.forget_item_sound() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN DELETE FROM public.item_sounds WHERE kind = TG_ARGV[0] AND item_id = OLD.id; RETURN OLD; END $$;
REVOKE ALL ON FUNCTION public.forget_item_sound() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS forget_item_sound ON public.posts;
CREATE TRIGGER forget_item_sound AFTER DELETE ON public.posts FOR EACH ROW EXECUTE FUNCTION public.forget_item_sound('post');
DROP TRIGGER IF EXISTS forget_item_sound ON public.stories;
CREATE TRIGGER forget_item_sound AFTER DELETE ON public.stories FOR EACH ROW EXECUTE FUNCTION public.forget_item_sound('story');
DROP TRIGGER IF EXISTS forget_item_sound ON public.reels;
CREATE TRIGGER forget_item_sound AFTER DELETE ON public.reels FOR EACH ROW EXECUTE FUNCTION public.forget_item_sound('reel');
