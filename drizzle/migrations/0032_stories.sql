-- ZANKYO Social stories: one photo or video that disappears after 24 hours.
CREATE TABLE IF NOT EXISTS public.stories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  kind text NOT NULL CHECK (kind IN ('photo','video')),
  path text NOT NULL,
  caption text NOT NULL DEFAULT '' CHECK (char_length(caption) <= 200),
  duration numeric NOT NULL DEFAULT 6 CHECK (duration > 0 AND duration <= 60),
  status text NOT NULL DEFAULT 'live' CHECK (status IN ('live','hidden')),
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL DEFAULT now() + interval '24 hours'
);
CREATE INDEX IF NOT EXISTS stories_live_idx ON public.stories(status, expires_at DESC);
CREATE INDEX IF NOT EXISTS stories_user_idx ON public.stories(user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.story_products (
  story_id uuid NOT NULL REFERENCES public.stories(id) ON DELETE CASCADE,
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  position integer NOT NULL DEFAULT 0,
  PRIMARY KEY (story_id, product_id)
);
CREATE TABLE IF NOT EXISTS public.story_views (
  story_id uuid NOT NULL REFERENCES public.stories(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (story_id, user_id)
);
CREATE TABLE IF NOT EXISTS public.story_likes (
  story_id uuid NOT NULL REFERENCES public.stories(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (story_id, user_id)
);
GRANT ALL ON public.stories, public.story_products, public.story_views, public.story_likes TO service_role;
ALTER TABLE public.stories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.story_products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.story_views ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.story_likes ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.on_story_like() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  PERFORM public.notify((SELECT user_id FROM public.stories WHERE id = NEW.story_id), NEW.user_id, 'story_like', NULL, NULL, 'liked your story.');
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS on_story_like ON public.story_likes;
CREATE TRIGGER on_story_like AFTER INSERT ON public.story_likes FOR EACH ROW EXECUTE FUNCTION public.on_story_like();
