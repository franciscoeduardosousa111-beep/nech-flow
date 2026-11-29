-- ============================================================================
-- 017 — F6: contas da empresa (Ajustes > Contas)
--   public.financial_accounts   nomes de conta cadastrados por empresa
--   public.open_cash_register   passa a exigir uma conta cadastrada e ativa
--
-- Regras (valem no banco, não só no aplicativo):
--   * O nome da conta NUNCA muda depois de criada (o histórico não diverge).
--     Só o campo is_active pode ser alterado (desativar e reativar).
--   * Nome de 1 a 60 caracteres, sem espaços nas pontas, único por empresa
--     sem diferenciar maiúsculas.
--   * Conta não se exclui (sem DELETE para ninguém).
--   * Só administrador cria e desativa. Administrador e atendente consultam.
--     O visualizador não enxerga dinheiro. anon não tem acesso.
--   * Abrir caixa exige uma conta cadastrada e ativa. O nome gravado no caixa
--     é o nome cadastrado (mesma grafia).
--   * NÃO altera cash_registers nem cash_movements: caixa fechado continua congelado.
--   * Os nomes de conta já usados em caixas existentes são cadastrados
--     automaticamente (uma vez por empresa), para ninguém ficar sem conta.
--
-- Idempotente: pode ser executada mais de uma vez.
-- Faça o backup do banco ANTES de rodar. Conferência em
-- supabase/verification/017_f6_financial_accounts_verification.sql.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1) Tabela
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.financial_accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (id, company_id),
  CONSTRAINT financial_accounts_name_length_check CHECK (char_length(name) BETWEEN 1 AND 60),
  CONSTRAINT financial_accounts_name_trim_check CHECK (name = btrim(name))
);

CREATE UNIQUE INDEX IF NOT EXISTS ux_financial_accounts_company_name
  ON public.financial_accounts (company_id, lower(name));

CREATE INDEX IF NOT EXISTS idx_financial_accounts_company_active
  ON public.financial_accounts (company_id, is_active, created_at);

DROP TRIGGER IF EXISTS trg_financial_accounts_updated_at ON public.financial_accounts;
CREATE TRIGGER trg_financial_accounts_updated_at
  BEFORE UPDATE ON public.financial_accounts
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 2) Cadastro inicial: nomes de conta já usados em caixas existentes
--    (não altera cash_registers; repetir a migração não duplica nada)
-- ----------------------------------------------------------------------------
INSERT INTO public.financial_accounts (company_id, name)
SELECT DISTINCT ON (r.company_id, lower(btrim(r.account)))
       r.company_id, btrim(r.account)
FROM public.cash_registers r
WHERE char_length(btrim(r.account)) BETWEEN 1 AND 60
ORDER BY r.company_id, lower(btrim(r.account)), r.opened_at DESC
ON CONFLICT DO NOTHING;

-- ----------------------------------------------------------------------------
-- 3) Guarda: o nome não muda; só is_active (e updated_at) podem mudar
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.financial_accounts_guard()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public, auth
AS $$
BEGIN
  IF NEW.company_id IS DISTINCT FROM OLD.company_id
     OR NEW.name IS DISTINCT FROM OLD.name
     OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'O nome da conta não pode ser alterado. Desative a conta e cadastre outra.'
      USING ERRCODE = 'NF007';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_financial_accounts_guard ON public.financial_accounts;
CREATE TRIGGER trg_financial_accounts_guard
  BEFORE UPDATE ON public.financial_accounts
  FOR EACH ROW EXECUTE FUNCTION public.financial_accounts_guard();

-- ----------------------------------------------------------------------------
-- 4) RLS e permissões
-- ----------------------------------------------------------------------------
ALTER TABLE public.financial_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.financial_accounts FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS financial_accounts_select ON public.financial_accounts;
CREATE POLICY financial_accounts_select ON public.financial_accounts
  FOR SELECT TO authenticated
  USING (public.has_company_role(company_id, ARRAY['company_admin', 'company_agent']));

DROP POLICY IF EXISTS financial_accounts_insert ON public.financial_accounts;
CREATE POLICY financial_accounts_insert ON public.financial_accounts
  FOR INSERT TO authenticated
  WITH CHECK (public.has_company_role(company_id, ARRAY['company_admin']));

DROP POLICY IF EXISTS financial_accounts_update ON public.financial_accounts;
CREATE POLICY financial_accounts_update ON public.financial_accounts
  FOR UPDATE TO authenticated
  USING (public.has_company_role(company_id, ARRAY['company_admin']))
  WITH CHECK (public.has_company_role(company_id, ARRAY['company_admin']));

-- A migração 010 concede acesso tabela a tabela. Conta: sem DELETE.
REVOKE ALL ON TABLE public.financial_accounts FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON TABLE public.financial_accounts TO authenticated, service_role;

-- ----------------------------------------------------------------------------
-- 5) Abrir caixa: a conta precisa estar cadastrada e ativa.
--    Mesma assinatura da 016 (CREATE OR REPLACE mantém quem já chamava a função).
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.open_cash_register(
  p_company_id UUID,
  p_account TEXT,
  p_initial_cents BIGINT
)
RETURNS public.cash_registers
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public, auth
AS $$
DECLARE
  v_account TEXT := btrim(COALESCE(p_account, ''));
  v_canonical TEXT;
  v_row public.cash_registers;
BEGIN
  IF NOT public.has_company_role(p_company_id, ARRAY['company_admin']) THEN
    RAISE EXCEPTION 'Permissão insuficiente para abrir o caixa.' USING ERRCODE = 'NF006';
  END IF;
  IF char_length(v_account) < 1 OR char_length(v_account) > 60 THEN
    RAISE EXCEPTION 'A conta deve ter de 1 a 60 caracteres.' USING ERRCODE = 'NF007';
  END IF;
  IF p_initial_cents IS NULL OR p_initial_cents < 0 OR p_initial_cents > 10000000000 THEN
    RAISE EXCEPTION 'Saldo inicial inválido.' USING ERRCODE = 'NF007';
  END IF;

  SELECT a.name INTO v_canonical
  FROM public.financial_accounts a
  WHERE a.company_id = p_company_id
    AND lower(a.name) = lower(v_account)
    AND a.is_active;
  IF v_canonical IS NULL THEN
    RAISE EXCEPTION 'Conta não cadastrada ou inativa. Cadastre em Ajustes > Contas.' USING ERRCODE = 'NF007';
  END IF;

  BEGIN
    INSERT INTO public.cash_registers (company_id, account, initial_cents, opened_by)
    VALUES (p_company_id, v_canonical, p_initial_cents, auth.uid())
    RETURNING * INTO v_row;
  EXCEPTION WHEN unique_violation THEN
    RAISE EXCEPTION 'Já existe um caixa aberto para esta conta.' USING ERRCODE = 'NF001';
  END;

  RETURN v_row;
END;
$$;

REVOKE ALL ON FUNCTION public.open_cash_register(UUID, TEXT, BIGINT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.open_cash_register(UUID, TEXT, BIGINT) TO authenticated;

-- ----------------------------------------------------------------------------
-- Conferência (rode depois, separado). Roteiro completo em
-- supabase/verification/017_f6_financial_accounts_verification.sql.
-- ----------------------------------------------------------------------------
