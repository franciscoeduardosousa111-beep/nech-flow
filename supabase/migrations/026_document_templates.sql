-- 026_document_templates.sql — Modelos de documento (contrato, termo, receituário, atestado). Idempotente.

BEGIN;

CREATE TABLE IF NOT EXISTS public.document_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN ('contract','consent','prescription','certificate')),
  name TEXT NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 120),
  title TEXT NOT NULL CHECK (char_length(btrim(title)) BETWEEN 1 AND 200),
  content TEXT NOT NULL CHECK (char_length(content) <= 20000),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (id, company_id)
);

CREATE INDEX IF NOT EXISTS document_templates_company_type_idx
  ON public.document_templates(company_id, type, name);

CREATE OR REPLACE FUNCTION public.document_templates_guard()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF NEW.company_id IS DISTINCT FROM OLD.company_id THEN
      RAISE EXCEPTION 'company_id imutavel em document_templates';
    END IF;
    NEW.updated_at := now();
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS document_templates_guard_trg ON public.document_templates;
CREATE TRIGGER document_templates_guard_trg
  BEFORE UPDATE ON public.document_templates
  FOR EACH ROW EXECUTE FUNCTION public.document_templates_guard();

ALTER TABLE public.document_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.document_templates FORCE ROW LEVEL SECURITY;

-- Leitura: admin e atendente. Escrita: só admin.
DROP POLICY IF EXISTS doctemp_select ON public.document_templates;
CREATE POLICY doctemp_select ON public.document_templates FOR SELECT
  USING (public.has_company_role(company_id, ARRAY['company_admin','company_agent']));

DROP POLICY IF EXISTS doctemp_insert ON public.document_templates;
CREATE POLICY doctemp_insert ON public.document_templates FOR INSERT
  WITH CHECK (public.has_company_role(company_id, ARRAY['company_admin']));

DROP POLICY IF EXISTS doctemp_update ON public.document_templates;
CREATE POLICY doctemp_update ON public.document_templates FOR UPDATE
  USING (public.has_company_role(company_id, ARRAY['company_admin']))
  WITH CHECK (public.has_company_role(company_id, ARRAY['company_admin']));

DROP POLICY IF EXISTS doctemp_delete ON public.document_templates;
CREATE POLICY doctemp_delete ON public.document_templates FOR DELETE
  USING (public.has_company_role(company_id, ARRAY['company_admin']));

REVOKE ALL ON public.document_templates FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.document_templates TO authenticated;

COMMIT;
