-- ============================================================================
-- 012 — F2: ficha de cliente (paciente, tutor, cliente) sobre public.contacts
--
-- Em vez de criar uma tabela "customers" separada, estende public.contacts, que
-- já guarda os visitantes do widget e os futuros contatos de WhatsApp. Assim um
-- contato que conversou com o robô vira cliente sem duplicar cadastro, e as
-- ligações (conversations, leads) continuam apontando para o mesmo registro.
--
-- Acrescenta em public.contacts:
--   birth_date  data de nascimento (opcional)
--   document    CPF, somente dígitos (opcional)
--   notes       observações internas (opcional, até 2000 caracteres)
--   status      'active' (padrão) ou 'archived'
--   tags        etiquetas (até 10)
--
-- Também reescreve anonymize_contact_lgpd para limpar as colunas novas e marcar
-- o contato como arquivado.
--
-- Idempotente: pode ser executada mais de uma vez.
-- Sem políticas RLS novas: contacts_select/insert/update/delete (migração 002)
-- já valem para as colunas novas, e os grants da migração 010 são da tabela
-- inteira. Dados de saúde são sensíveis (LGPD): não cadastre pacientes reais
-- sem orientação jurídica.
-- ============================================================================

ALTER TABLE public.contacts
  ADD COLUMN IF NOT EXISTS birth_date DATE,
  ADD COLUMN IF NOT EXISTS document TEXT,
  ADD COLUMN IF NOT EXISTS notes TEXT,
  ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'active',
  ADD COLUMN IF NOT EXISTS tags TEXT[] NOT NULL DEFAULT '{}';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.contacts'::regclass AND conname = 'contacts_status_check'
  ) THEN
    ALTER TABLE public.contacts
      ADD CONSTRAINT contacts_status_check CHECK (status IN ('active', 'archived'));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.contacts'::regclass AND conname = 'contacts_notes_length_check'
  ) THEN
    ALTER TABLE public.contacts
      ADD CONSTRAINT contacts_notes_length_check CHECK (notes IS NULL OR char_length(notes) <= 2000);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.contacts'::regclass AND conname = 'contacts_document_length_check'
  ) THEN
    ALTER TABLE public.contacts
      ADD CONSTRAINT contacts_document_length_check CHECK (document IS NULL OR char_length(document) <= 20);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.contacts'::regclass AND conname = 'contacts_tags_size_check'
  ) THEN
    ALTER TABLE public.contacts
      ADD CONSTRAINT contacts_tags_size_check CHECK (cardinality(tags) <= 10);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.contacts'::regclass AND conname = 'contacts_birth_date_check'
  ) THEN
    ALTER TABLE public.contacts
      ADD CONSTRAINT contacts_birth_date_check CHECK (birth_date IS NULL OR birth_date >= DATE '1900-01-01');
  END IF;
END
$$;

CREATE INDEX IF NOT EXISTS idx_contacts_company_status_name
  ON public.contacts(company_id, status, name);

-- Contatos já anonimizados antes desta migração passam a aparecer como arquivados.
UPDATE public.contacts
SET status = 'archived'
WHERE status = 'active'
  AND metadata ->> 'anonymized' = 'true';

-- LGPD: a anonimização agora também limpa os campos da ficha (SECURITY INVOKER,
-- mantém a RLS). Mesma assinatura da migração 004.
CREATE OR REPLACE FUNCTION public.anonymize_contact_lgpd(
  p_company_id UUID,
  p_contact_id UUID,
  p_reason TEXT DEFAULT 'Solicitação do titular (LGPD)'
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public, auth
AS $$
DECLARE
  v_updated INTEGER;
BEGIN
  IF NOT public.has_company_role(p_company_id, ARRAY['company_admin']) THEN
    RAISE EXCEPTION 'Permissão insuficiente para anonimização LGPD.';
  END IF;

  UPDATE public.contacts
  SET
    name = 'Contato Anonimizado (LGPD)',
    phone = NULL,
    email = NULL,
    external_id = NULL,
    birth_date = NULL,
    document = NULL,
    notes = NULL,
    tags = '{}',
    status = 'archived',
    metadata = jsonb_build_object('anonymized', TRUE, 'anonymized_at', NOW())
  WHERE id = p_contact_id
    AND company_id = p_company_id;

  GET DIAGNOSTICS v_updated = ROW_COUNT;
  IF v_updated = 0 THEN
    RETURN FALSE;
  END IF;

  UPDATE public.leads
  SET
    name = 'Lead Anonimizado (LGPD)',
    phone = NULL,
    email = NULL,
    last_message = '[Conteúdo removido conforme LGPD]'
  WHERE contact_id = p_contact_id
    AND company_id = p_company_id;

  INSERT INTO public.lgpd_erasure_logs (company_id, requested_by, target_type, target_id, reason)
  VALUES (p_company_id, auth.uid(), 'contact', p_contact_id, COALESCE(NULLIF(trim(p_reason), ''), 'Solicitação LGPD'));

  RETURN TRUE;
END;
$$;

REVOKE ALL ON FUNCTION public.anonymize_contact_lgpd(UUID, UUID, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.anonymize_contact_lgpd(UUID, UUID, TEXT) TO authenticated;

-- ----------------------------------------------------------------------------
-- Conferência (rode depois, separado): deve listar as 5 colunas novas.
-- SELECT column_name, data_type, column_default
-- FROM information_schema.columns
-- WHERE table_schema = 'public' AND table_name = 'contacts'
--   AND column_name IN ('birth_date', 'document', 'notes', 'status', 'tags')
-- ORDER BY column_name;
-- ----------------------------------------------------------------------------
