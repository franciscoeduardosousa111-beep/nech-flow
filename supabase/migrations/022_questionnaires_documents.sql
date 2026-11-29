-- 022_questionnaires_documents.sql — Questionários e Documentos da ficha. Idempotente.

BEGIN;

-- ============ MODELOS DE QUESTIONÁRIO ============
CREATE TABLE IF NOT EXISTS public.questionnaire_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 120),
  is_default BOOLEAN NOT NULL DEFAULT false,
  questions JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (id, company_id)
);

CREATE UNIQUE INDEX IF NOT EXISTS questionnaire_templates_default_per_company
  ON public.questionnaire_templates(company_id) WHERE is_default = true;
CREATE INDEX IF NOT EXISTS questionnaire_templates_company_idx
  ON public.questionnaire_templates(company_id);

-- ============ PREENCHIMENTOS DE QUESTIONÁRIO ============
CREATE TABLE IF NOT EXISTS public.questionnaires (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  customer_id UUID NOT NULL,
  template_id UUID NOT NULL,
  template_name TEXT NOT NULL,
  template_questions JSONB NOT NULL,
  filled_by TEXT NOT NULL CHECK (filled_by IN ('professional','customer')),
  filled_at DATE NOT NULL DEFAULT CURRENT_DATE,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','finalized')),
  answers JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (id, company_id)
);

CREATE INDEX IF NOT EXISTS questionnaires_company_customer_idx
  ON public.questionnaires(company_id, customer_id, created_at DESC);

ALTER TABLE public.questionnaires DROP CONSTRAINT IF EXISTS questionnaires_customer_fk;
ALTER TABLE public.questionnaires
  ADD CONSTRAINT questionnaires_customer_fk
  FOREIGN KEY (customer_id, company_id)
  REFERENCES public.contacts(id, company_id) ON DELETE RESTRICT;

ALTER TABLE public.questionnaires DROP CONSTRAINT IF EXISTS questionnaires_template_fk;
ALTER TABLE public.questionnaires
  ADD CONSTRAINT questionnaires_template_fk
  FOREIGN KEY (template_id, company_id)
  REFERENCES public.questionnaire_templates(id, company_id) ON DELETE RESTRICT;

-- ============ DOCUMENTOS ============
CREATE TABLE IF NOT EXISTS public.documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  customer_id UUID NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('contract','consent','prescription','certificate')),
  title TEXT NOT NULL CHECK (char_length(btrim(title)) BETWEEN 1 AND 200),
  content TEXT NOT NULL CHECK (char_length(content) <= 20000),
  issued_by TEXT CHECK (issued_by IS NULL OR char_length(btrim(issued_by)) <= 120),
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','issued','signed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (id, company_id)
);

CREATE INDEX IF NOT EXISTS documents_company_customer_type_idx
  ON public.documents(company_id, customer_id, type, created_at DESC);

ALTER TABLE public.documents DROP CONSTRAINT IF EXISTS documents_customer_fk;
ALTER TABLE public.documents
  ADD CONSTRAINT documents_customer_fk
  FOREIGN KEY (customer_id, company_id)
  REFERENCES public.contacts(id, company_id) ON DELETE RESTRICT;

-- ============ GATILHO updated_at ============
CREATE OR REPLACE FUNCTION public.questionnaires_documents_touch()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN NEW.updated_at := now(); RETURN NEW; END;
$$;

DROP TRIGGER IF EXISTS questionnaire_templates_touch ON public.questionnaire_templates;
CREATE TRIGGER questionnaire_templates_touch
  BEFORE UPDATE ON public.questionnaire_templates
  FOR EACH ROW EXECUTE FUNCTION public.questionnaires_documents_touch();

DROP TRIGGER IF EXISTS questionnaires_touch ON public.questionnaires;
CREATE TRIGGER questionnaires_touch
  BEFORE UPDATE ON public.questionnaires
  FOR EACH ROW EXECUTE FUNCTION public.questionnaires_documents_touch();

DROP TRIGGER IF EXISTS documents_touch ON public.documents;
CREATE TRIGGER documents_touch
  BEFORE UPDATE ON public.documents
  FOR EACH ROW EXECUTE FUNCTION public.questionnaires_documents_touch();

-- ============ GATILHO: questionário finalizado é imutável ============
CREATE OR REPLACE FUNCTION public.questionnaires_guard_finalized()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.company_id IS DISTINCT FROM OLD.company_id THEN
    RAISE EXCEPTION 'company_id imutavel em questionnaires';
  END IF;
  IF NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'created_at imutavel em questionnaires';
  END IF;
  IF OLD.status = 'finalized' AND NEW.status <> 'finalized' THEN
    RAISE EXCEPTION 'questionario finalizado nao pode ser reaberto';
  END IF;
  IF OLD.status = 'finalized' THEN
    IF NEW.answers IS DISTINCT FROM OLD.answers THEN
      RAISE EXCEPTION 'respostas de questionario finalizado sao imutaveis';
    END IF;
    IF NEW.template_questions IS DISTINCT FROM OLD.template_questions THEN
      RAISE EXCEPTION 'template_questions imutavel apos finalizacao';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS questionnaires_guard ON public.questionnaires;
CREATE TRIGGER questionnaires_guard
  BEFORE UPDATE ON public.questionnaires
  FOR EACH ROW EXECUTE FUNCTION public.questionnaires_guard_finalized();

-- ============ RLS ============
ALTER TABLE public.questionnaire_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.questionnaire_templates FORCE ROW LEVEL SECURITY;
ALTER TABLE public.questionnaires ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.questionnaires FORCE ROW LEVEL SECURITY;
ALTER TABLE public.documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.documents FORCE ROW LEVEL SECURITY;

-- MODELOS: leitura admin+agent, escrita só admin
DROP POLICY IF EXISTS qtemp_select ON public.questionnaire_templates;
CREATE POLICY qtemp_select ON public.questionnaire_templates FOR SELECT
  USING (public.has_company_role(company_id, ARRAY['company_admin','company_agent']));

DROP POLICY IF EXISTS qtemp_insert ON public.questionnaire_templates;
CREATE POLICY qtemp_insert ON public.questionnaire_templates FOR INSERT
  WITH CHECK (public.has_company_role(company_id, ARRAY['company_admin']));

DROP POLICY IF EXISTS qtemp_update ON public.questionnaire_templates;
CREATE POLICY qtemp_update ON public.questionnaire_templates FOR UPDATE
  USING (public.has_company_role(company_id, ARRAY['company_admin']))
  WITH CHECK (public.has_company_role(company_id, ARRAY['company_admin']));

DROP POLICY IF EXISTS qtemp_delete ON public.questionnaire_templates;
CREATE POLICY qtemp_delete ON public.questionnaire_templates FOR DELETE
  USING (public.has_company_role(company_id, ARRAY['company_admin']));

-- PREENCHIMENTOS: admin+agent lê e escreve
DROP POLICY IF EXISTS questionnaires_select ON public.questionnaires;
CREATE POLICY questionnaires_select ON public.questionnaires FOR SELECT
  USING (public.has_company_role(company_id, ARRAY['company_admin','company_agent']));
DROP POLICY IF EXISTS questionnaires_insert ON public.questionnaires;
CREATE POLICY questionnaires_insert ON public.questionnaires FOR INSERT
  WITH CHECK (public.has_company_role(company_id, ARRAY['company_admin','company_agent']));
DROP POLICY IF EXISTS questionnaires_update ON public.questionnaires;
CREATE POLICY questionnaires_update ON public.questionnaires FOR UPDATE
  USING (public.has_company_role(company_id, ARRAY['company_admin','company_agent']))
  WITH CHECK (public.has_company_role(company_id, ARRAY['company_admin','company_agent']));

-- DOCUMENTOS: admin+agent lê e escreve
DROP POLICY IF EXISTS documents_select ON public.documents;
CREATE POLICY documents_select ON public.documents FOR SELECT
  USING (public.has_company_role(company_id, ARRAY['company_admin','company_agent']));
DROP POLICY IF EXISTS documents_insert ON public.documents;
CREATE POLICY documents_insert ON public.documents FOR INSERT
  WITH CHECK (public.has_company_role(company_id, ARRAY['company_admin','company_agent']));
DROP POLICY IF EXISTS documents_update ON public.documents;
CREATE POLICY documents_update ON public.documents FOR UPDATE
  USING (public.has_company_role(company_id, ARRAY['company_admin','company_agent']))
  WITH CHECK (public.has_company_role(company_id, ARRAY['company_admin','company_agent']));

REVOKE ALL ON public.questionnaire_templates FROM anon;
REVOKE ALL ON public.questionnaires FROM anon;
REVOKE ALL ON public.documents FROM anon;

COMMIT;