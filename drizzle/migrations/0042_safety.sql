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

-- 3. Stop someone from Social, the Store or the Affiliate program for a while or for good. until = NULL means permanent.
CREATE TABLE IF NOT EXISTS public.account_blocks (
  user_id uuid NOT NULL,
  area text NOT NULL CHECK (area IN ('social','store','affiliate')),
  reason text NOT NULL,
  until timestamptz,
  actor text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, area)
);
CREATE TABLE IF NOT EXISTS public.user_devices (
  user_id uuid NOT NULL,
  device_id uuid NOT NULL,
  label text NOT NULL DEFAULT '',
  seen_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, device_id)
);
CREATE TABLE IF NOT EXISTS public.device_blocks (
  device_id uuid PRIMARY KEY,
  user_id uuid NOT NULL,
  reason text NOT NULL,
  until timestamptz,
  actor text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS device_blocks_user_idx ON public.device_blocks (user_id);
ALTER TABLE public.account_blocks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_devices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.device_blocks ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.account_blocks, public.user_devices, public.device_blocks FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.account_blocks, public.user_devices, public.device_blocks TO service_role;

-- People suspended or banned the old way keep exactly that, now in the new list; their profile stays hidden.
INSERT INTO public.account_blocks (user_id, area, reason, actor)
  SELECT p.id, a.area, coalesce(nullif(p.status_reason, ''), 'Broke the ZANKYO rules'), coalesce(p.status_changed_by, 'store')
  FROM public.profiles p JOIN (VALUES ('social','reel_suspended'), ('social','banned'), ('store','banned')) AS a(area, was) ON a.was = p.account_status
  ON CONFLICT DO NOTHING;
UPDATE public.profiles SET account_status = 'hidden' WHERE account_status IN ('reel_suspended', 'banned');
