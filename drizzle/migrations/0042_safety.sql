-- Safety, 27 December 2026. Safe to run more than once.

-- 1. The website writes through its own server only. Nobody signed in may write to a table directly, not even to their own profile row.
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON ALL TABLES IN SCHEMA public FROM anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON TABLES FROM anon, authenticated;

-- 2. Counts how often one person does something that costs money or could be guessed (AI photos, codes, messages).
CREATE TABLE IF NOT EXISTS public.turns (
  key text PRIMARY KEY,
  used int NOT NULL DEFAULT 0,
  until timestamptz NOT NULL
);
ALTER TABLE public.turns ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.turns FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.turns TO service_role;

CREATE OR REPLACE FUNCTION public.take_turn(_key text, _max int, _seconds int) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE n int;
BEGIN
  INSERT INTO public.turns AS t (key, used, until) VALUES (_key, 1, now() + make_interval(secs => _seconds))
  ON CONFLICT (key) DO UPDATE SET
    used = CASE WHEN t.until <= now() THEN 1 ELSE t.used + 1 END,
    until = CASE WHEN t.until <= now() THEN excluded.until ELSE t.until END
  RETURNING used INTO n;
  IF random() < 0.01 THEN DELETE FROM public.turns WHERE until < now() - interval '1 day'; END IF;
  RETURN n <= _max;
END $$;
REVOKE ALL ON FUNCTION public.take_turn(text, int, int) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.take_turn(text, int, int) TO service_role;
