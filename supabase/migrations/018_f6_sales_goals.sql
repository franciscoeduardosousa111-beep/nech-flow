-- ============================================================================
-- 018 — F6: meta de vendas do mês (Financeiro)
--   public.sales_goals          uma meta por empresa e por mês, em centavos
--   public.sales_goal_progress  meta + realizado do mês (somente leitura)
--   public.set_sales_goal       define ou altera a meta do mês (só administrador)
--
-- Regras (valem no banco, não só no aplicativo):
--   * Uma meta por empresa e por mês (month = dia 1 do mês).
--   * Valor em CENTAVOS inteiros, de 1 até 10.000.000.000. Nunca decimal.
--   * Empresa, mês e quem criou nunca mudam; só o valor da meta pode ser alterado.
--   * Meta não se exclui (sem DELETE para ninguém).
--   * Só administrador define e altera. Administrador e atendente consultam.
--     O visualizador não enxerga dinheiro. anon não tem acesso.
--   * O REALIZADO não é guardado em tabela: é calculado na hora, somando as
--     receitas PAGAS do mês pelo dia do pagamento (paid_at). Lançamentos
--     cancelados e despesas nunca entram. As receitas previstas do mês (pelo
--     vencimento) vêm separadas e NÃO entram no realizado.
--   * NÃO altera financial_entries, cash_registers nem cash_movements.
--
-- Idempotente: pode ser executada mais de uma vez.
-- Faça o backup do banco ANTES de rodar. Conferência em
-- supabase/verification/018_f6_sales_goals_verification.sql.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1) Tabela
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.sales_goals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  month DATE NOT NULL,
  target_cents BIGINT NOT NULL,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT sales_goals_company_month_key UNIQUE (company_id, month),
  CONSTRAINT sales_goals_month_first_day_check CHECK (EXTRACT(DAY FROM month) = 1),
  CONSTRAINT sales_goals_month_range_check CHECK (month BETWEEN DATE '2000-01-01' AND DATE '2100-12-01'),
  CONSTRAINT sales_goals_target_check CHECK (target_cents BETWEEN 1 AND 10000000000)
);

DROP TRIGGER IF EXISTS trg_sales_goals_updated_at ON public.sales_goals;
CREATE TRIGGER trg_sales_goals_updated_at
  BEFORE UPDATE ON public.sales_goals
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 2) Guarda: só o valor da meta (e quem alterou) pode mudar
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.sales_goals_guard()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public, auth
AS $$
BEGIN
  IF NEW.company_id IS DISTINCT FROM OLD.company_id
     OR NEW.month IS DISTINCT FROM OLD.month
     OR NEW.created_by IS DISTINCT FROM OLD.created_by
     OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'Só o valor da meta pode ser alterado.'
      USING ERRCODE = 'NF007';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_sales_goals_guard ON public.sales_goals;
CREATE TRIGGER trg_sales_goals_guard
  BEFORE UPDATE ON public.sales_goals
  FOR EACH ROW EXECUTE FUNCTION public.sales_goals_guard();

-- ----------------------------------------------------------------------------
-- 3) RLS e permissões
-- ----------------------------------------------------------------------------
ALTER TABLE public.sales_goals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sales_goals FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS sales_goals_select ON public.sales_goals;
CREATE POLICY sales_goals_select ON public.sales_goals
  FOR SELECT TO authenticated
  USING (public.has_company_role(company_id, ARRAY['company_admin', 'company_agent']));

DROP POLICY IF EXISTS sales_goals_insert ON public.sales_goals;
CREATE POLICY sales_goals_insert ON public.sales_goals
  FOR INSERT TO authenticated
  WITH CHECK (public.has_company_role(company_id, ARRAY['company_admin']));

DROP POLICY IF EXISTS sales_goals_update ON public.sales_goals;
CREATE POLICY sales_goals_update ON public.sales_goals
  FOR UPDATE TO authenticated
  USING (public.has_company_role(company_id, ARRAY['company_admin']))
  WITH CHECK (public.has_company_role(company_id, ARRAY['company_admin']));

-- A migração 010 concede acesso tabela a tabela. Meta: sem DELETE.
REVOKE ALL ON TABLE public.sales_goals FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON TABLE public.sales_goals TO authenticated, service_role;

-- ----------------------------------------------------------------------------
-- 4) Meta + realizado do mês (somente leitura)
--    goal_cents   = meta do mês (NULL quando não há meta)
--    paid_cents   = receitas PAGAS no mês, pelo dia do pagamento
--    planned_cents = receitas PREVISTAS no mês, pelo vencimento (não entram na meta)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.sales_goal_progress(
  p_company_id UUID,
  p_month DATE
)
RETURNS TABLE (goal_cents BIGINT, paid_cents BIGINT, planned_cents BIGINT)
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = public, auth
AS $$
DECLARE
  v_end DATE;
BEGIN
  IF NOT public.has_company_role(p_company_id, ARRAY['company_admin', 'company_agent']) THEN
    RAISE EXCEPTION 'Permissão insuficiente para consultar a meta de vendas.' USING ERRCODE = 'NF006';
  END IF;
  IF p_month IS NULL OR EXTRACT(DAY FROM p_month) <> 1
     OR p_month < DATE '2000-01-01' OR p_month > DATE '2100-12-01' THEN
    RAISE EXCEPTION 'Mês inválido.' USING ERRCODE = 'NF007';
  END IF;

  v_end := (p_month + INTERVAL '1 month')::DATE;

  RETURN QUERY
  SELECT
    (SELECT g.target_cents
       FROM public.sales_goals g
      WHERE g.company_id = p_company_id AND g.month = p_month),
    COALESCE((SELECT SUM(e.amount_cents)
                FROM public.financial_entries e
               WHERE e.company_id = p_company_id
                 AND e.kind = 'income'
                 AND e.status = 'paid'
                 AND e.paid_at >= p_month AND e.paid_at < v_end), 0)::BIGINT,
    COALESCE((SELECT SUM(e.amount_cents)
                FROM public.financial_entries e
               WHERE e.company_id = p_company_id
                 AND e.kind = 'income'
                 AND e.status = 'planned'
                 AND e.due_date >= p_month AND e.due_date < v_end), 0)::BIGINT;
END;
$$;

REVOKE ALL ON FUNCTION public.sales_goal_progress(UUID, DATE) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.sales_goal_progress(UUID, DATE) TO authenticated;

-- ----------------------------------------------------------------------------
-- 5) Definir ou alterar a meta do mês (só administrador)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.set_sales_goal(
  p_company_id UUID,
  p_month DATE,
  p_target_cents BIGINT
)
RETURNS public.sales_goals
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public, auth
AS $$
DECLARE
  v_row public.sales_goals;
BEGIN
  IF NOT public.has_company_role(p_company_id, ARRAY['company_admin']) THEN
    RAISE EXCEPTION 'Só administrador define a meta de vendas.' USING ERRCODE = 'NF006';
  END IF;
  IF p_month IS NULL OR EXTRACT(DAY FROM p_month) <> 1
     OR p_month < DATE '2000-01-01' OR p_month > DATE '2100-12-01' THEN
    RAISE EXCEPTION 'Mês inválido.' USING ERRCODE = 'NF007';
  END IF;
  IF p_target_cents IS NULL OR p_target_cents < 1 OR p_target_cents > 10000000000 THEN
    RAISE EXCEPTION 'Valor da meta inválido.' USING ERRCODE = 'NF007';
  END IF;

  INSERT INTO public.sales_goals (company_id, month, target_cents, created_by, updated_by)
  VALUES (p_company_id, p_month, p_target_cents, auth.uid(), auth.uid())
  ON CONFLICT (company_id, month)
  DO UPDATE SET target_cents = EXCLUDED.target_cents, updated_by = auth.uid()
  RETURNING * INTO v_row;

  RETURN v_row;
END;
$$;

REVOKE ALL ON FUNCTION public.set_sales_goal(UUID, DATE, BIGINT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.set_sales_goal(UUID, DATE, BIGINT) TO authenticated;

-- ----------------------------------------------------------------------------
-- Conferência (rode depois, separado). Roteiro completo em
-- supabase/verification/018_f6_sales_goals_verification.sql.
-- ----------------------------------------------------------------------------
