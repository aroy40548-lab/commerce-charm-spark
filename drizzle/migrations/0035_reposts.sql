-- Reposts: a post or reel someone shares with their own followers
CREATE TABLE IF NOT EXISTS public.reposts (
  user_id uuid NOT NULL,
  kind text NOT NULL CHECK (kind IN ('post','reel')),
  item_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, kind, item_id)
);
CREATE INDEX IF NOT EXISTS reposts_user_new_idx ON public.reposts (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS reposts_item_idx ON public.reposts (kind, item_id);

-- Only the store's server may touch it
GRANT ALL ON public.reposts TO service_role;
ALTER TABLE public.reposts ENABLE ROW LEVEL SECURITY;

-- The creator hears about it once, however often someone switches a repost on and off
CREATE OR REPLACE FUNCTION public.trg_repost() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _post uuid := CASE WHEN NEW.kind = 'post' THEN NEW.item_id END;
  _reel uuid := CASE WHEN NEW.kind = 'reel' THEN NEW.item_id END;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.notifications WHERE kind = 'repost' AND actor_id = NEW.user_id AND post_id IS NOT DISTINCT FROM _post AND reel_id IS NOT DISTINCT FROM _reel) THEN
    PERFORM public.notify(coalesce((SELECT user_id FROM public.posts WHERE id = _post), (SELECT user_id FROM public.reels WHERE id = _reel)), NEW.user_id, 'repost', _post, _reel, '');
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS notify_repost ON public.reposts;
CREATE TRIGGER notify_repost AFTER INSERT ON public.reposts FOR EACH ROW EXECUTE FUNCTION public.trg_repost();

-- A deleted post or reel takes its reposts with it (TG_ARGV[0] = post or reel)
CREATE OR REPLACE FUNCTION public.forget_reposts() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN DELETE FROM public.reposts WHERE kind = TG_ARGV[0] AND item_id = OLD.id; RETURN OLD; END $$;
DROP TRIGGER IF EXISTS forget_reposts ON public.posts;
CREATE TRIGGER forget_reposts AFTER DELETE ON public.posts FOR EACH ROW EXECUTE FUNCTION public.forget_reposts('post');
DROP TRIGGER IF EXISTS forget_reposts ON public.reels;
CREATE TRIGGER forget_reposts AFTER DELETE ON public.reels FOR EACH ROW EXECUTE FUNCTION public.forget_reposts('reel');
REVOKE ALL ON FUNCTION public.trg_repost(), public.forget_reposts() FROM PUBLIC, anon, authenticated;
