-- Own logins: the owner's keys, and the WhatsApp codes.
ALTER TABLE public.app_secrets ADD COLUMN IF NOT EXISTS connections jsonb NOT NULL DEFAULT '{}'::jsonb;
REVOKE ALL ON public.app_secrets FROM PUBLIC, anon, authenticated;
CREATE TABLE IF NOT EXISTS public.login_codes (
  phone text PRIMARY KEY,
  hash text NOT NULL,
  tries int NOT NULL DEFAULT 0,
  expires_at timestamptz NOT NULL
);
ALTER TABLE public.login_codes ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.login_codes FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.login_codes TO service_role;

-- True once for the right code, in time, within five tries. The row is locked, so many tries at once don't help.
CREATE OR REPLACE FUNCTION public.use_login_code(_phone text, _hash text) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE c public.login_codes;
BEGIN
  UPDATE public.login_codes SET tries = tries + 1 WHERE phone = _phone RETURNING * INTO c;
  IF c.phone IS NULL THEN RETURN false; END IF;
  IF c.expires_at < now() OR c.tries > 5 THEN DELETE FROM public.login_codes WHERE phone = _phone; RETURN false; END IF;
  IF c.hash <> _hash THEN RETURN false; END IF;
  DELETE FROM public.login_codes WHERE phone = _phone;
  RETURN true;
END $$;
CREATE OR REPLACE FUNCTION public.login_user_by_phone(_phone text) RETURNS uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$ SELECT id FROM auth.users WHERE phone = _phone LIMIT 1 $$;
REVOKE ALL ON FUNCTION public.use_login_code(text, text), public.login_user_by_phone(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.use_login_code(text, text), public.login_user_by_phone(text) TO service_role;
