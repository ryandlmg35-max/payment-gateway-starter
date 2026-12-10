DROP POLICY IF EXISTS "Settings select" ON public.platform_settings;
CREATE POLICY "Settings select" ON public.platform_settings FOR SELECT TO authenticated
  USING (key = 'fees' OR (select public.has_role((select auth.uid()), 'admin'::app_role)));

DROP POLICY IF EXISTS "Product images public read" ON storage.objects;
CREATE POLICY "Product images owner read" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'product-images' AND (storage.foldername(name))[1] = (select auth.uid())::text);