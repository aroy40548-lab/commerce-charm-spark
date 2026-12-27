-- What the team changes in the admin (Admin, Team activity).
CREATE TABLE IF NOT EXISTS public.admin_log (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  created_at timestamptz NOT NULL DEFAULT now(),
  actor text NOT NULL,
  what text NOT NULL,
  detail text NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS admin_log_time_idx ON public.admin_log (created_at DESC);
ALTER TABLE public.admin_log ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.admin_log FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT ON public.admin_log TO service_role;
