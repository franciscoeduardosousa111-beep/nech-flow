-- 027_customer_photos.sql — Galeria de fotos antes/depois por cliente.
-- Bucket privado; cada arquivo fica em <company_id>/<customer_id>/<arquivo>. Idempotente.

BEGIN;

-- ============ BUCKET PRIVADO ============
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('customer-photos', 'customer-photos', false, 5242880, ARRAY['image/jpeg','image/png','image/webp'])
ON CONFLICT (id) DO UPDATE
  SET public = false,
      file_size_limit = 5242880,
      allowed_mime_types = ARRAY['image/jpeg','image/png','image/webp'];

-- ============ TABELA ============
CREATE TABLE IF NOT EXISTS public.customer_photos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  customer_id UUID NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('before','after')),
  session_label TEXT CHECK (session_label IS NULL OR char_length(btrim(session_label)) BETWEEN 1 AND 80),
  caption TEXT CHECK (caption IS NULL OR char_length(caption) <= 200),
  taken_at DATE NOT NULL DEFAULT CURRENT_DATE,
  storage_path TEXT NOT NULL UNIQUE,
  content_type TEXT NOT NULL CHECK (content_type IN ('image/jpeg','image/png','image/webp')),
  size_bytes INTEGER NOT NULL CHECK (size_bytes BETWEEN 1 AND 5242880),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (id, company_id),
  CHECK (storage_path LIKE company_id::text || '/' || customer_id::text || '/%')
);

CREATE INDEX IF NOT EXISTS customer_photos_company_customer_idx
  ON public.customer_photos(company_id, customer_id, taken_at DESC, created_at DESC);

ALTER TABLE public.customer_photos DROP CONSTRAINT IF EXISTS customer_photos_customer_fk;
ALTER TABLE public.customer_photos
  ADD CONSTRAINT customer_photos_customer_fk
  FOREIGN KEY (customer_id, company_id)
  REFERENCES public.contacts(id, company_id) ON DELETE RESTRICT;

-- ============ GATILHO: campos fixos ============
CREATE OR REPLACE FUNCTION public.customer_photos_guard()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.company_id IS DISTINCT FROM OLD.company_id
     OR NEW.customer_id IS DISTINCT FROM OLD.customer_id
     OR NEW.storage_path IS DISTINCT FROM OLD.storage_path
     OR NEW.content_type IS DISTINCT FROM OLD.content_type
     OR NEW.size_bytes IS DISTINCT FROM OLD.size_bytes THEN
    RAISE EXCEPTION 'campos fixos de customer_photos nao podem mudar';
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS customer_photos_guard_trg ON public.customer_photos;
CREATE TRIGGER customer_photos_guard_trg
  BEFORE UPDATE ON public.customer_photos
  FOR EACH ROW EXECUTE FUNCTION public.customer_photos_guard();

-- ============ RLS DA TABELA ============
ALTER TABLE public.customer_photos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customer_photos FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS cphotos_select ON public.customer_photos;
CREATE POLICY cphotos_select ON public.customer_photos FOR SELECT
  USING (public.has_company_role(company_id, ARRAY['company_admin','company_agent']));
DROP POLICY IF EXISTS cphotos_insert ON public.customer_photos;
CREATE POLICY cphotos_insert ON public.customer_photos FOR INSERT
  WITH CHECK (public.has_company_role(company_id, ARRAY['company_admin','company_agent']));
DROP POLICY IF EXISTS cphotos_update ON public.customer_photos;
CREATE POLICY cphotos_update ON public.customer_photos FOR UPDATE
  USING (public.has_company_role(company_id, ARRAY['company_admin','company_agent']))
  WITH CHECK (public.has_company_role(company_id, ARRAY['company_admin','company_agent']));
DROP POLICY IF EXISTS cphotos_delete ON public.customer_photos;
CREATE POLICY cphotos_delete ON public.customer_photos FOR DELETE
  USING (public.has_company_role(company_id, ARRAY['company_admin','company_agent']));

REVOKE ALL ON public.customer_photos FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.customer_photos TO authenticated;

-- ============ POLÍTICAS DO STORAGE (isolamento por empresa) ============
-- A primeira pasta do caminho é o company_id. Caminho fora do padrão é negado.
DROP POLICY IF EXISTS customer_photos_obj_select ON storage.objects;
CREATE POLICY customer_photos_obj_select ON storage.objects FOR SELECT TO authenticated
  USING (
    bucket_id = 'customer-photos'
    AND CASE WHEN (storage.foldername(name))[1] ~ '^[0-9a-fA-F-]{36}$'
         THEN public.has_company_role(((storage.foldername(name))[1])::uuid, ARRAY['company_admin','company_agent'])
         ELSE false END
  );

DROP POLICY IF EXISTS customer_photos_obj_insert ON storage.objects;
CREATE POLICY customer_photos_obj_insert ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'customer-photos'
    AND CASE WHEN (storage.foldername(name))[1] ~ '^[0-9a-fA-F-]{36}$'
         THEN public.has_company_role(((storage.foldername(name))[1])::uuid, ARRAY['company_admin','company_agent'])
         ELSE false END
  );

DROP POLICY IF EXISTS customer_photos_obj_delete ON storage.objects;
CREATE POLICY customer_photos_obj_delete ON storage.objects FOR DELETE TO authenticated
  USING (
    bucket_id = 'customer-photos'
    AND CASE WHEN (storage.foldername(name))[1] ~ '^[0-9a-fA-F-]{36}$'
         THEN public.has_company_role(((storage.foldername(name))[1])::uuid, ARRAY['company_admin','company_agent'])
         ELSE false END
  );

COMMIT;
