-- ============================================================================
-- 015 — F6 (fatia 1): lançamentos financeiros em public.financial_entries
--
-- Cada lançamento é uma receita ou uma despesa de uma empresa. Alimenta as abas
-- Fluxo de caixa e Transações da tela Financeiro.
--
-- Colunas:
--   kind            income (receita) | expense (despesa)
--   description     o que é (1 a 120 caracteres)
--   amount_cents    valor em CENTAVOS, inteiro positivo (R$ 10,50 = 1050). Nunca decimal.
--   due_date        vencimento (data, sem hora)
--   paid_at         data do pagamento; obrigatória quando status = paid, vazia nos demais
--   status          planned (previsto) | paid (pago) | cancelled (cancelado)
--   payment_method  cash | pix | credit_card | debit_card | bank_slip | transfer | check | other
--   category        texto livre (até 60 caracteres)
--   contact_id      cliente (opcional); chave composta impede cliente de outra empresa
--   notes           observação interna (até 500 caracteres)
--
-- RLS (o visualizador NÃO enxerga dinheiro):
--   leitura   company_admin, company_agent
--   escrita   company_admin (insert, update, delete)
--   O aplicativo não expõe exclusão: lançamento errado vira status cancelled.
--
-- Cliente: a chave para public.contacts não tem exclusão em cascata. Lançamento
-- financeiro é registro contábil; o banco impede apagar um cliente que tenha
-- lançamento (o aplicativo arquiva e anonimiza, nunca apaga).
--
-- Também reescreve anonymize_contact_lgpd (mesma assinatura e corpo da 013) para
-- remover descrição e observações dos lançamentos do cliente anonimizado.
--
-- Idempotente: pode ser executada mais de uma vez.
-- Faça o backup do banco ANTES de rodar. A conferência está no fim deste arquivo
-- e em supabase/verification/015_f6_financial_entries_verification.sql.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.financial_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  description TEXT NOT NULL,
  amount_cents BIGINT NOT NULL,
  due_date DATE NOT NULL,
  paid_at DATE,
  status TEXT NOT NULL DEFAULT 'planned',
  payment_method TEXT,
  category TEXT,
  contact_id UUID,
  notes TEXT,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (id, company_id),
  CONSTRAINT financial_entries_contact_fk
    FOREIGN KEY (contact_id, company_id)
    REFERENCES public.contacts(id, company_id),
  CONSTRAINT financial_entries_kind_check CHECK (kind IN ('income', 'expense')),
  CONSTRAINT financial_entries_status_check CHECK (status IN ('planned', 'paid', 'cancelled')),
  CONSTRAINT financial_entries_amount_check CHECK (amount_cents > 0 AND amount_cents <= 10000000000),
  CONSTRAINT financial_entries_paid_consistency_check
    CHECK ((status = 'paid' AND paid_at IS NOT NULL) OR (status <> 'paid' AND paid_at IS NULL)),
  CONSTRAINT financial_entries_method_check
    CHECK (payment_method IS NULL OR payment_method IN
      ('cash', 'pix', 'credit_card', 'debit_card', 'bank_slip', 'transfer', 'check', 'other')),
  CONSTRAINT financial_entries_description_length_check
    CHECK (char_length(description) BETWEEN 1 AND 120),
  CONSTRAINT financial_entries_category_length_check
    CHECK (category IS NULL OR char_length(category) <= 60),
  CONSTRAINT financial_entries_notes_length_check
    CHECK (notes IS NULL OR char_length(notes) <= 500)
);

CREATE INDEX IF NOT EXISTS idx_financial_entries_company_due
  ON public.financial_entries(company_id, due_date);
CREATE INDEX IF NOT EXISTS idx_financial_entries_company_status_due
  ON public.financial_entries(company_id, status, due_date);
CREATE INDEX IF NOT EXISTS idx_financial_entries_company_contact
  ON public.financial_entries(company_id, contact_id)
  WHERE contact_id IS NOT NULL;

DROP TRIGGER IF EXISTS trg_financial_entries_updated_at ON public.financial_entries;
CREATE TRIGGER trg_financial_entries_updated_at
  BEFORE UPDATE ON public.financial_entries
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.financial_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.financial_entries FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS financial_entries_select ON public.financial_entries;
CREATE POLICY financial_entries_select ON public.financial_entries
  FOR SELECT TO authenticated
  USING (public.has_company_role(company_id, ARRAY['company_admin', 'company_agent']));

DROP POLICY IF EXISTS financial_entries_insert ON public.financial_entries;
CREATE POLICY financial_entries_insert ON public.financial_entries
  FOR INSERT TO authenticated
  WITH CHECK (public.has_company_role(company_id, ARRAY['company_admin']));

DROP POLICY IF EXISTS financial_entries_update ON public.financial_entries;
CREATE POLICY financial_entries_update ON public.financial_entries
  FOR UPDATE TO authenticated
  USING (public.has_company_role(company_id, ARRAY['company_admin']))
  WITH CHECK (public.has_company_role(company_id, ARRAY['company_admin']));

DROP POLICY IF EXISTS financial_entries_delete ON public.financial_entries;
CREATE POLICY financial_entries_delete ON public.financial_entries
  FOR DELETE TO authenticated
  USING (public.has_company_role(company_id, ARRAY['company_admin']));

-- A migração 010 concede acesso tabela a tabela: tabela nova precisa do seu GRANT.
-- anon não recebe nada; o acesso por linha continua controlado pelo RLS.
REVOKE ALL ON TABLE public.financial_entries FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.financial_entries TO authenticated, service_role;

-- LGPD: ver o cabeçalho.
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

  -- Financeiro: os valores e datas ficam (obrigação contábil); o texto que pode
  -- conter nome ou dado de saúde é removido.
  UPDATE public.financial_entries
  SET
    description = '[Descrição removida conforme LGPD]',
    notes = NULL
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
-- Conferência (rode depois, separado). Roteiro completo em 015_f6_financial_entries_verification.sql.
-- ----------------------------------------------------------------------------
