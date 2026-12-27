-- A piece of a coming drop can't be read with the public key either.
CREATE OR REPLACE FUNCTION public.drop_waits(_handle text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.drops WHERE product_handle = _handle AND active AND (vip_only OR drop_at > now()))
     AND NOT EXISTS (SELECT 1 FROM public.drops WHERE product_handle = _handle AND active AND NOT vip_only AND drop_at <= now())
$$;
GRANT EXECUTE ON FUNCTION public.drop_waits(text) TO anon, authenticated, service_role;
DROP POLICY IF EXISTS "products public read active" ON public.products;
CREATE POLICY "products public read active" ON public.products FOR SELECT TO anon, authenticated
  USING ((active AND NOT public.drop_waits(handle)) OR public.has_role(auth.uid(), 'admin'));
