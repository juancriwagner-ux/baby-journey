-- ═══════════════════════════════════════════════════════════════════════════
-- Primerizos — 010: Almacenamiento privado
--
-- ⚠️  El bucket `photos` original es PÚBLICO: cualquiera con la URL ve la foto
--     de un bebé, y las URLs de Supabase son adivinables. Para fotos de
--     menores eso no es aceptable.
--
--     Los buckets nuevos son privados y se sirven con URLs firmadas de vida
--     corta. Convención de rutas: {family_id}/{child_id}/{archivo}
--     El primer segmento es lo que la política de RLS verifica.
-- ═══════════════════════════════════════════════════════════════════════════

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('baby-photos',   'baby-photos',   FALSE, 15728640,  -- 15 MB
   ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif']),
  ('medical-files', 'medical-files', FALSE, 10485760,  -- 10 MB
   ARRAY['image/jpeg', 'image/png', 'image/webp', 'application/pdf'])
ON CONFLICT (id) DO UPDATE
  SET public             = EXCLUDED.public,
      file_size_limit    = EXCLUDED.file_size_limit,
      allowed_mime_types = EXCLUDED.allowed_mime_types;

-- El blog sí es público: son imágenes de marketing, no de niños.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('blog-images', 'blog-images', TRUE, 5242880,
        ARRAY['image/jpeg', 'image/png', 'image/webp'])
ON CONFLICT (id) DO UPDATE SET public = TRUE;

-- ─── Políticas: la carpeta raíz debe ser una familia a la que pertenezco ───

DROP POLICY IF EXISTS baby_photos_family   ON storage.objects;
DROP POLICY IF EXISTS medical_files_family ON storage.objects;
DROP POLICY IF EXISTS blog_images_read     ON storage.objects;
DROP POLICY IF EXISTS blog_images_write    ON storage.objects;

CREATE POLICY baby_photos_family ON storage.objects
  FOR ALL
  USING (
    bucket_id = 'baby-photos'
    AND (storage.foldername(name))[1] IN (SELECT public.my_family_ids()::TEXT)
  )
  WITH CHECK (
    bucket_id = 'baby-photos'
    AND (storage.foldername(name))[1] IN (SELECT public.my_family_ids()::TEXT)
  );

CREATE POLICY medical_files_family ON storage.objects
  FOR ALL
  USING (
    bucket_id = 'medical-files'
    AND (storage.foldername(name))[1] IN (SELECT public.my_family_ids()::TEXT)
  )
  WITH CHECK (
    bucket_id = 'medical-files'
    AND (storage.foldername(name))[1] IN (SELECT public.my_family_ids()::TEXT)
  );

CREATE POLICY blog_images_read ON storage.objects
  FOR SELECT USING (bucket_id = 'blog-images');

CREATE POLICY blog_images_write ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'blog-images');

-- ─── Marca las fotos antiguas para migrar ──────────────────────────────────
-- Las fotos ya subidas siguen en el bucket público `photos`. La app las lee
-- por `url` cuando `storage_path` es NULL, así no se rompe nada.
-- Para moverlas: scripts/migrate-photos.ts
ALTER TABLE public.photos ADD COLUMN IF NOT EXISTS is_legacy_public BOOLEAN NOT NULL DEFAULT FALSE;
UPDATE public.photos SET is_legacy_public = TRUE WHERE storage_path IS NULL AND url IS NOT NULL;
