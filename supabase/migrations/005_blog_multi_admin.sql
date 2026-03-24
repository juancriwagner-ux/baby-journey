-- ═══════════════════════════════════════════════════════════
-- Baby Journey — Migración: Blog multi-admin
-- Ejecutar en: Supabase Dashboard → SQL Editor → New Query
-- ═══════════════════════════════════════════════════════════

-- Reemplaza las políticas anteriores por versiones multi-admin
DROP POLICY IF EXISTS "blog_write_admin"  ON public.blog_posts;
DROP POLICY IF EXISTS "blog_delete_admin" ON public.blog_posts;
DROP POLICY IF EXISTS "blog_update_admin" ON public.blog_posts;

CREATE POLICY "blog_write_admin" ON public.blog_posts FOR INSERT
  WITH CHECK (auth.jwt() ->> 'email' IN (
    'juancriwagnerl@gmail.com',
    'juancriwagner@gmail.com',
    'jcwagner@uc.cl'
  ));

CREATE POLICY "blog_delete_admin" ON public.blog_posts FOR DELETE
  USING (auth.jwt() ->> 'email' IN (
    'juancriwagnerl@gmail.com',
    'juancriwagner@gmail.com',
    'jcwagner@uc.cl'
  ));

CREATE POLICY "blog_update_admin" ON public.blog_posts FOR UPDATE
  USING (auth.jwt() ->> 'email' IN (
    'juancriwagnerl@gmail.com',
    'juancriwagner@gmail.com',
    'jcwagner@uc.cl'
  ));
