CREATE TYPE public.product_kind AS ENUM ('physical','digital');
CREATE TYPE public.product_status AS ENUM ('active','inactive');

CREATE TABLE public.products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 120),
  description text,
  image_url text,
  price_cents bigint NOT NULL CHECK (price_cents > 0),
  category text,
  kind public.product_kind NOT NULL,
  status public.product_status NOT NULL DEFAULT 'active',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX products_user_created_idx ON public.products (user_id, created_at DESC);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.products TO authenticated;
GRANT ALL ON public.products TO service_role;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own products select" ON public.products FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Admin products select" ON public.products FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Own products insert" ON public.products FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Own products update" ON public.products FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Own products delete" ON public.products FOR DELETE TO authenticated USING (auth.uid() = user_id);
CREATE TRIGGER products_updated_at BEFORE UPDATE ON public.products FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.payment_links (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE RESTRICT,
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9-]{6,40}$'),
  price_cents bigint NOT NULL CHECK (price_cents > 0),
  active boolean NOT NULL DEFAULT true,
  sales_count integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX payment_links_user_idx ON public.payment_links (user_id, created_at DESC);
CREATE INDEX payment_links_product_idx ON public.payment_links (product_id);
GRANT SELECT ON public.payment_links TO authenticated;
GRANT INSERT (user_id, product_id, slug, price_cents, active) ON public.payment_links TO authenticated;
GRANT UPDATE (product_id, slug, price_cents, active) ON public.payment_links TO authenticated;
GRANT ALL ON public.payment_links TO service_role;
ALTER TABLE public.payment_links ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own links select" ON public.payment_links FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Own links insert" ON public.payment_links FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Own links update" ON public.payment_links FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE TRIGGER payment_links_updated_at BEFORE UPDATE ON public.payment_links FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE OR REPLACE FUNCTION public.payment_links_check_product_owner()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.products p WHERE p.id = NEW.product_id AND p.user_id = NEW.user_id) THEN
    RAISE EXCEPTION 'product does not belong to this seller';
  END IF;
  RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.payment_links_check_product_owner() FROM public, anon, authenticated;
CREATE TRIGGER payment_links_product_owner BEFORE INSERT OR UPDATE OF product_id, user_id ON public.payment_links FOR EACH ROW EXECUTE FUNCTION public.payment_links_check_product_owner();

CREATE POLICY "Product images public read" ON storage.objects FOR SELECT USING (bucket_id = 'product-images');
CREATE POLICY "Product images owner insert" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'product-images' AND (storage.foldername(name))[1] = auth.uid()::text);
CREATE POLICY "Product images owner update" ON storage.objects FOR UPDATE TO authenticated USING (bucket_id = 'product-images' AND (storage.foldername(name))[1] = auth.uid()::text) WITH CHECK (bucket_id = 'product-images' AND (storage.foldername(name))[1] = auth.uid()::text);
CREATE POLICY "Product images owner delete" ON storage.objects FOR DELETE TO authenticated USING (bucket_id = 'product-images' AND (storage.foldername(name))[1] = auth.uid()::text);