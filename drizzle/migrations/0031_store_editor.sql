-- Edit Store (Admin): texts and photos of the storefront. Four rows: draft, test (/test100), live and previous (for undo).
CREATE TABLE IF NOT EXISTS public.store_content (
  id text PRIMARY KEY CHECK (id IN ('draft','test','live','previous')),
  data jsonb NOT NULL DEFAULT '{}'::jsonb,
  test_product_ids uuid[] NOT NULL DEFAULT '{}',
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by text
);
GRANT ALL ON public.store_content TO service_role;
ALTER TABLE public.store_content ENABLE ROW LEVEL SECURITY;
INSERT INTO public.store_content (id) VALUES ('draft'), ('test'), ('live'), ('previous') ON CONFLICT (id) DO NOTHING;
