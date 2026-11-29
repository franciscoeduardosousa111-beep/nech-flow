-- ============================================================================
-- 013 — F3: agenda (consultas, sessões, agendamentos) em public.appointments
--
-- Um agendamento pertence a uma empresa e a um cliente (public.contacts).
-- A ligação usa chave composta (contact_id, company_id): o banco impede apontar
-- para um cliente de outra empresa.
--
-- Colunas:
--   starts_at, ends_at     instantes em UTC (timestamptz). O fuso de exibição é o
--                          da empresa (companies.timezone), tratado no aplicativo.
--   professional_name      nome livre do profissional (equipe cadastrada vem na F10)
--   service                serviço ou motivo (texto livre)
--   status                 scheduled | confirmed | cancelled | no_show | completed
--   notes                  observações internas (até 1000 caracteres)
--   confirmation_sent_at   quando a confirmação foi enviada pelo WhatsApp (botão manual)
--
-- RLS (mesmo desenho de contacts):
--   leitura  company_admin, company_agent, company_viewer
--   escrita  company_admin, company_agent
--   exclusão company_admin (o aplicativo cancela por status e não expõe exclusão)
--
-- Também reescreve anonymize_contact_lgpd para limpar as observações dos
-- agendamentos do cliente anonimizado.
--
-- Idempotente: pode ser executada mais de uma vez.
-- Dados de saúde são sensíveis (LGPD): não cadastre pacientes reais sem
-- orientação jurídica.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.appointments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  contact_id UUID NOT NULL,
  professional_name TEXT,
  service TEXT,
  starts_at TIMESTAMPTZ NOT NULL,
  ends_at TIMESTAMPTZ NOT NULL,
  status TEXT NOT NULL DEFAULT 'scheduled',
  notes TEXT,
  confirmation_sent_at TIMESTAMPTZ,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (id, company_id),
  CONSTRAINT appointments_contact_fk
    FOREIGN KEY (contact_id, company_id)
    REFERENCES public.contacts(id, company_id) ON DELETE CASCADE,
  CONSTRAINT appointments_status_check
    CHECK (status IN ('scheduled', 'confirmed', 'cancelled', 'no_show', 'completed')),
  CONSTRAINT appointments_time_order_check CHECK (ends_at > starts_at),
  CONSTRAINT appointments_duration_check CHECK (ends_at - starts_at <= INTERVAL '12 hours'),
  CONSTRAINT appointments_professional_length_check
    CHECK (professional_name IS NULL OR char_length(professional_name) <= 80),
  CONSTRAINT appointments_service_length_check
    CHECK (service IS NULL OR char_length(service) <= 120),
  CONSTRAINT appointments_notes_length_check
    CHECK (notes IS NULL OR char_length(notes) <= 1000)
);

CREATE INDEX IF NOT EXISTS idx_appointments_company_starts
  ON public.appointments(company_id, starts_at);
CREATE INDEX IF NOT EXISTS idx_appointments_company_contact_starts
  ON public.appointments(company_id, contact_id, starts_at DESC);

DROP TRIGGER IF EXISTS trg_appointments_updated_at ON public.appointments;
CREATE TRIGGER trg_appointments_updated_at
  BEFORE UPDATE ON public.appointments
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.appointments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.appointments FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS appointments_select ON public.appointments;
CREATE POLICY appointments_select ON public.appointments
  FOR SELECT TO authenticated
  USING (public.is_company_member(company_id));

DROP POLICY IF EXISTS appointments_insert ON public.appointments;
CREATE POLICY appointments_insert ON public.appointments
  FOR INSERT TO authenticated
  WITH CHECK (public.has_company_role(company_id, ARRAY['company_admin', 'company_agent']));

DROP POLICY IF EXISTS appointments_update ON public.appointments;
CREATE POLICY appointments_update ON public.appointments
  FOR UPDATE TO authenticated
  USING (public.has_company_role(company_id, ARRAY['company_admin', 'company_agent']))
  WITH CHECK (public.has_company_role(company_id, ARRAY['company_admin', 'company_agent']));

DROP POLICY IF EXISTS appointments_delete ON public.appointments;
CREATE POLICY appointments_delete ON public.appointments
  FOR DELETE TO authenticated
  USING (public.has_company_role(company_id, ARRAY['company_admin']));

-- A migração 010 concede acesso tabela a tabela: tabela nova precisa do seu GRANT.
-- anon não recebe nada; o acesso por linha continua controlado pelo RLS.
REVOKE ALL ON TABLE public.appointments FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.appointments TO authenticated, service_role;

-- LGPD: a anonimização do cliente também apaga as observações dos agendamentos
-- dele. Mesma assinatura e mesmo corpo da migração 012, mais um UPDATE.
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

  UPDATE public.appointments
  SET notes = NULL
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
-- Conferência (rode depois, separado): deve listar a tabela e as 4 políticas.
-- SELECT policyname, cmd FROM pg_policies
-- WHERE schemaname = 'public' AND tablename = 'appointments' ORDER BY policyname;
--
-- SELECT column_name, data_type FROM information_schema.columns
-- WHERE table_schema = 'public' AND table_name = 'appointments' ORDER BY ordinal_position;
