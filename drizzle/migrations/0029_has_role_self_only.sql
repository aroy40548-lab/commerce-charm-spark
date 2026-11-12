-- has_role() was callable by anyone (anon included) for ANY user id, which let
-- outsiders check who is a store admin. It now only answers about the caller
-- themselves (every RLS policy passes auth.uid()), or for the server's service role.
CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT _user_id IS NOT NULL
    AND (_user_id = auth.uid() OR coalesce(auth.role(), '') = 'service_role')
    AND EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role)
$$;
-- anon keeps EXECUTE so existing RLS policies don't error; for anon auth.uid() is null, so it always answers false.
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated, anon, service_role;
