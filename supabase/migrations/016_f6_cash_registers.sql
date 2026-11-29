-- ============================================================================
-- 016 — F6 (fatia 2): fechamento de caixa
--   public.cash_registers   um caixa por conta (aberto ou fechado)
--   public.cash_movements   aportes e retiradas (somente acréscimo)
--   financial_entries.cash_register_id   liga um recebimento/despesa em dinheiro a um caixa
--
-- Regras (todas valem no banco, não só no aplicativo):
--   * Valores sempre em CENTAVOS inteiros (BIGINT). Nunca decimal.
--   * Um caixa ABERTO por conta em cada empresa (índice único parcial, sem diferenciar maiúsculas).
--   * Saldo atual = saldo inicial + aportes − retiradas
--                   + lançamentos de receita pagos em dinheiro ligados ao caixa
--                   − lançamentos de despesa pagos em dinheiro ligados ao caixa.
--   * O valor do sistema no fechamento é calculado AQUI, nunca enviado pelo navegador.
--   * diferença = contado − sistema (negativo = falta, positivo = sobra).
--   * Caixa fechado é congelado: nada nele muda e os lançamentos ligados a ele
--     não mudam de valor, meio, situação ou ligação (só descrição e observação
--     podem ser alteradas, porque a anonimização LGPD precisa disso).
--   * Aportes e retiradas não têm edição nem exclusão; erro se corrige com movimento contrário.
--   * Retirada maior que o saldo atual é recusada.
--   * Só administrador abre, movimenta e fecha. Administrador e atendente consultam.
--     O visualizador não enxerga dinheiro. anon não tem acesso.
--
-- Erros de regra usam códigos próprios (SQLSTATE), que o servidor traduz:
--   NF001 conta já tem caixa aberto      NF002 caixa fechado
--   NF003 saldo insuficiente             NF004 lançamento de caixa fechado
--   NF005 caixa não encontrado           NF006 permissão insuficiente
--   NF007 dados inválidos
--
-- Idempotente: pode ser executada mais de uma vez.
-- ATENÇÃO: altera public.financial_entries, que já tem dados reais.
-- Faça o backup do banco ANTES de rodar. Conferência em
-- supabase/verification/016_f6_cash_registers_verification.sql.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1) Caixas
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.cash_registers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  account TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open',
  initial_cents BIGINT NOT NULL DEFAULT 0,
  opened_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  opened_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  closed_at TIMESTAMPTZ,
  closed_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  counted_cents BIGINT,
  system_cents BIGINT,
  difference_cents BIGINT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (id, company_id),
  CONSTRAINT cash_registers_status_check CHECK (status IN ('open', 'closed')),
  CONSTRAINT cash_registers_account_length_check CHECK (char_length(account) BETWEEN 1 AND 60),
  CONSTRAINT cash_registers_initial_check CHECK (initial_cents >= 0 AND initial_cents <= 10000000000),
  CONSTRAINT cash_registers_counted_check CHECK (counted_cents IS NULL OR counted_cents >= 0),
  -- Fechado: tudo do fechamento preenchido. Aberto: tudo vazio. (closed_by pode virar
  -- NULL se o usuário for removido, por isso não entra aqui.)
  CONSTRAINT cash_registers_closing_consistency_check CHECK (
    (status = 'open'
      AND closed_at IS NULL AND counted_cents IS NULL
      AND system_cents IS NULL AND difference_cents IS NULL)
    OR
    (status = 'closed'
      AND closed_at IS NOT NULL AND counted_cents IS NOT NULL
      AND system_cents IS NOT NULL AND difference_cents IS NOT NULL
      AND difference_cents = counted_cents - system_cents)
  )
);

-- Um caixa ABERTO por conta em cada empresa.
CREATE UNIQUE INDEX IF NOT EXISTS ux_cash_registers_open_account
  ON public.cash_registers (company_id, lower(account))
  WHERE status = 'open';

CREATE INDEX IF NOT EXISTS idx_cash_registers_company_status_opened
  ON public.cash_registers (company_id, status, opened_at DESC);

DROP TRIGGER IF EXISTS trg_cash_registers_updated_at ON public.cash_registers;
CREATE TRIGGER trg_cash_registers_updated_at
  BEFORE UPDATE ON public.cash_registers
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 2) Movimentos (aporte e retirada). Somente acréscimo.
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.cash_movements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  cash_register_id UUID NOT NULL,
  kind TEXT NOT NULL,
  amount_cents BIGINT NOT NULL,
  reason TEXT NOT NULL,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT cash_movements_register_fk
    FOREIGN KEY (cash_register_id, company_id)
    REFERENCES public.cash_registers(id, company_id),
  CONSTRAINT cash_movements_kind_check CHECK (kind IN ('contribution', 'withdrawal')),
  CONSTRAINT cash_movements_amount_check CHECK (amount_cents > 0 AND amount_cents <= 10000000000),
  CONSTRAINT cash_movements_reason_length_check CHECK (char_length(reason) BETWEEN 1 AND 150)
);

CREATE INDEX IF NOT EXISTS idx_cash_movements_register
  ON public.cash_movements (cash_register_id, created_at);

-- ----------------------------------------------------------------------------
-- 3) Ligação do lançamento ao caixa (a tabela já tem dados: coluna nova é opcional)
-- ----------------------------------------------------------------------------
ALTER TABLE public.financial_entries ADD COLUMN IF NOT EXISTS cash_register_id UUID;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.financial_entries'::regclass AND conname = 'financial_entries_cash_register_fk'
  ) THEN
    ALTER TABLE public.financial_entries
      ADD CONSTRAINT financial_entries_cash_register_fk
      FOREIGN KEY (cash_register_id, company_id)
      REFERENCES public.cash_registers(id, company_id);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.financial_entries'::regclass AND conname = 'financial_entries_cash_register_check'
  ) THEN
    ALTER TABLE public.financial_entries
      ADD CONSTRAINT financial_entries_cash_register_check
      CHECK (cash_register_id IS NULL OR (status = 'paid' AND payment_method = 'cash'));
  END IF;
END
$$;

CREATE INDEX IF NOT EXISTS idx_financial_entries_cash_register
  ON public.financial_entries (cash_register_id)
  WHERE cash_register_id IS NOT NULL;

-- ----------------------------------------------------------------------------
-- 4) Saldo atual de um caixa (em centavos). Respeita o RLS de quem chama.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.cash_register_balance(p_register_id UUID)
RETURNS BIGINT
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public, auth
AS $$
DECLARE
  v_initial BIGINT;
  v_moves BIGINT;
  v_entries BIGINT;
BEGIN
  SELECT initial_cents INTO v_initial
  FROM public.cash_registers
  WHERE id = p_register_id;
  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  SELECT COALESCE(SUM(CASE WHEN kind = 'contribution' THEN amount_cents ELSE -amount_cents END), 0)::BIGINT
  INTO v_moves
  FROM public.cash_movements
  WHERE cash_register_id = p_register_id;

  SELECT COALESCE(SUM(CASE WHEN kind = 'income' THEN amount_cents ELSE -amount_cents END), 0)::BIGINT
  INTO v_entries
  FROM public.financial_entries
  WHERE cash_register_id = p_register_id
    AND status = 'paid'
    AND payment_method = 'cash';

  RETURN v_initial + v_moves + v_entries;
END;
$$;

-- ----------------------------------------------------------------------------
-- 5) Guardas (valem para qualquer caminho de escrita, não só para as funções)
-- ----------------------------------------------------------------------------

-- 5a) Caixas: identidade imutável; caixa fechado congelado; o valor do sistema
--     no fechamento precisa ser exatamente o saldo calculado agora.
CREATE OR REPLACE FUNCTION public.cash_registers_guard()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public, auth
AS $$
DECLARE
  v_balance BIGINT;
BEGIN
  IF OLD.status = 'closed' THEN
    -- Só opened_by/closed_by podem virar NULL (usuário removido) e updated_at mudar.
    IF (to_jsonb(NEW) - 'opened_by' - 'closed_by' - 'updated_at')
       IS DISTINCT FROM (to_jsonb(OLD) - 'opened_by' - 'closed_by' - 'updated_at') THEN
      RAISE EXCEPTION 'Este caixa já foi fechado e não pode ser alterado.' USING ERRCODE = 'NF002';
    END IF;
    RETURN NEW;
  END IF;

  IF NEW.company_id IS DISTINCT FROM OLD.company_id
     OR NEW.account IS DISTINCT FROM OLD.account
     OR NEW.initial_cents IS DISTINCT FROM OLD.initial_cents
     OR NEW.opened_at IS DISTINCT FROM OLD.opened_at
     OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'Conta, saldo inicial e abertura do caixa não podem ser alterados.' USING ERRCODE = 'NF007';
  END IF;

  IF NEW.status = 'closed' THEN
    v_balance := public.cash_register_balance(OLD.id);
    IF NEW.system_cents IS DISTINCT FROM v_balance THEN
      RAISE EXCEPTION 'O valor do sistema no fechamento não confere com o saldo do caixa.' USING ERRCODE = 'NF007';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_cash_registers_guard ON public.cash_registers;
CREATE TRIGGER trg_cash_registers_guard
  BEFORE UPDATE ON public.cash_registers
  FOR EACH ROW EXECUTE FUNCTION public.cash_registers_guard();

-- 5b) Movimentos: caixa precisa estar aberto; retirada não passa do saldo.
--     A linha do caixa é travada para duas pessoas não se atropelarem.
CREATE OR REPLACE FUNCTION public.cash_movements_guard()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public, auth
AS $$
DECLARE
  v_status TEXT;
  v_balance BIGINT;
BEGIN
  SELECT status INTO v_status
  FROM public.cash_registers
  WHERE id = NEW.cash_register_id AND company_id = NEW.company_id
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Caixa não encontrado nesta empresa.' USING ERRCODE = 'NF005';
  END IF;
  IF v_status <> 'open' THEN
    RAISE EXCEPTION 'Este caixa está fechado.' USING ERRCODE = 'NF002';
  END IF;

  IF NEW.kind = 'withdrawal' THEN
    v_balance := public.cash_register_balance(NEW.cash_register_id);
    IF NEW.amount_cents > v_balance THEN
      RAISE EXCEPTION 'Saldo insuficiente no caixa para esta retirada.' USING ERRCODE = 'NF003';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_cash_movements_guard ON public.cash_movements;
CREATE TRIGGER trg_cash_movements_guard
  BEFORE INSERT ON public.cash_movements
  FOR EACH ROW EXECUTE FUNCTION public.cash_movements_guard();

-- 5c) Lançamentos: ligação só a caixa aberto; lançamento de caixa fechado congelado.
--     Exceção: descrição, observação, created_by e updated_at podem mudar (a anonimização
--     LGPD e a remoção de usuário dependem disso); valor, meio, situação, datas e ligação não.
CREATE OR REPLACE FUNCTION public.financial_entries_cash_guard()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public, auth
AS $$
DECLARE
  v_status TEXT;
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF OLD.cash_register_id IS NOT NULL THEN
      SELECT status INTO v_status
      FROM public.cash_registers
      WHERE id = OLD.cash_register_id AND company_id = OLD.company_id
      FOR SHARE;
      IF v_status = 'closed' THEN
        RAISE EXCEPTION 'Este lançamento faz parte de um caixa fechado e não pode ser apagado.' USING ERRCODE = 'NF004';
      END IF;
    END IF;
    RETURN OLD;
  END IF;

  IF TG_OP = 'UPDATE' AND OLD.cash_register_id IS NOT NULL THEN
    SELECT status INTO v_status
    FROM public.cash_registers
    WHERE id = OLD.cash_register_id AND company_id = OLD.company_id
    FOR SHARE;
    IF v_status = 'closed' THEN
      IF (to_jsonb(NEW) - 'description' - 'notes' - 'created_by' - 'updated_at')
         IS DISTINCT FROM (to_jsonb(OLD) - 'description' - 'notes' - 'created_by' - 'updated_at') THEN
        RAISE EXCEPTION 'Este lançamento faz parte de um caixa fechado e não pode ser alterado.' USING ERRCODE = 'NF004';
      END IF;
      RETURN NEW;
    END IF;
  END IF;

  IF NEW.cash_register_id IS NOT NULL THEN
    SELECT status INTO v_status
    FROM public.cash_registers
    WHERE id = NEW.cash_register_id AND company_id = NEW.company_id
    FOR SHARE;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Caixa não encontrado nesta empresa.' USING ERRCODE = 'NF005';
    END IF;
    IF v_status <> 'open' THEN
      RAISE EXCEPTION 'Este caixa está fechado. Escolha um caixa aberto.' USING ERRCODE = 'NF002';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_financial_entries_cash_guard ON public.financial_entries;
CREATE TRIGGER trg_financial_entries_cash_guard
  BEFORE INSERT OR UPDATE OR DELETE ON public.financial_entries
  FOR EACH ROW EXECUTE FUNCTION public.financial_entries_cash_guard();

-- ----------------------------------------------------------------------------
-- 6) RLS e permissões
-- ----------------------------------------------------------------------------
ALTER TABLE public.cash_registers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cash_registers FORCE ROW LEVEL SECURITY;
ALTER TABLE public.cash_movements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cash_movements FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS cash_registers_select ON public.cash_registers;
CREATE POLICY cash_registers_select ON public.cash_registers
  FOR SELECT TO authenticated
  USING (public.has_company_role(company_id, ARRAY['company_admin', 'company_agent']));

DROP POLICY IF EXISTS cash_registers_insert ON public.cash_registers;
CREATE POLICY cash_registers_insert ON public.cash_registers
  FOR INSERT TO authenticated
  WITH CHECK (public.has_company_role(company_id, ARRAY['company_admin']));

DROP POLICY IF EXISTS cash_registers_update ON public.cash_registers;
CREATE POLICY cash_registers_update ON public.cash_registers
  FOR UPDATE TO authenticated
  USING (public.has_company_role(company_id, ARRAY['company_admin']))
  WITH CHECK (public.has_company_role(company_id, ARRAY['company_admin']));

DROP POLICY IF EXISTS cash_movements_select ON public.cash_movements;
CREATE POLICY cash_movements_select ON public.cash_movements
  FOR SELECT TO authenticated
  USING (public.has_company_role(company_id, ARRAY['company_admin', 'company_agent']));

DROP POLICY IF EXISTS cash_movements_insert ON public.cash_movements;
CREATE POLICY cash_movements_insert ON public.cash_movements
  FOR INSERT TO authenticated
  WITH CHECK (public.has_company_role(company_id, ARRAY['company_admin']));

-- A migração 010 concede acesso tabela a tabela. Caixa: sem DELETE. Movimento: só SELECT e INSERT.
REVOKE ALL ON TABLE public.cash_registers FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON TABLE public.cash_registers TO authenticated, service_role;

REVOKE ALL ON TABLE public.cash_movements FROM anon, authenticated;
GRANT SELECT, INSERT ON TABLE public.cash_movements TO authenticated, service_role;

-- ----------------------------------------------------------------------------
-- 7) Funções de operação (SECURITY INVOKER: valem as permissões de quem chama)
-- ----------------------------------------------------------------------------

-- Abre um caixa. Recusa conta que já tem caixa aberto.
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

  BEGIN
    INSERT INTO public.cash_registers (company_id, account, initial_cents, opened_by)
    VALUES (p_company_id, v_account, p_initial_cents, auth.uid())
    RETURNING * INTO v_row;
  EXCEPTION WHEN unique_violation THEN
    RAISE EXCEPTION 'Já existe um caixa aberto para esta conta.' USING ERRCODE = 'NF001';
  END;

  RETURN v_row;
END;
$$;

-- Aporte ou retirada. As regras (caixa aberto, saldo) estão na guarda do movimento.
CREATE OR REPLACE FUNCTION public.add_cash_movement(
  p_company_id UUID,
  p_register_id UUID,
  p_kind TEXT,
  p_amount_cents BIGINT,
  p_reason TEXT
)
RETURNS public.cash_movements
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public, auth
AS $$
DECLARE
  v_reason TEXT := btrim(COALESCE(p_reason, ''));
  v_row public.cash_movements;
BEGIN
  IF NOT public.has_company_role(p_company_id, ARRAY['company_admin']) THEN
    RAISE EXCEPTION 'Permissão insuficiente para movimentar o caixa.' USING ERRCODE = 'NF006';
  END IF;
  IF p_kind IS NULL OR p_kind NOT IN ('contribution', 'withdrawal') THEN
    RAISE EXCEPTION 'Tipo de movimento inválido.' USING ERRCODE = 'NF007';
  END IF;
  IF p_amount_cents IS NULL OR p_amount_cents < 1 OR p_amount_cents > 10000000000 THEN
    RAISE EXCEPTION 'Valor inválido.' USING ERRCODE = 'NF007';
  END IF;
  IF char_length(v_reason) < 1 OR char_length(v_reason) > 150 THEN
    RAISE EXCEPTION 'O motivo deve ter de 1 a 150 caracteres.' USING ERRCODE = 'NF007';
  END IF;

  INSERT INTO public.cash_movements (company_id, cash_register_id, kind, amount_cents, reason, created_by)
  VALUES (p_company_id, p_register_id, p_kind, p_amount_cents, v_reason, auth.uid())
  RETURNING * INTO v_row;

  RETURN v_row;
END;
$$;

-- Fecha o caixa. O valor do sistema é calculado aqui, com a linha travada.
CREATE OR REPLACE FUNCTION public.close_cash_register(
  p_company_id UUID,
  p_register_id UUID,
  p_counted_cents BIGINT
)
RETURNS public.cash_registers
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public, auth
AS $$
DECLARE
  v_status TEXT;
  v_system BIGINT;
  v_row public.cash_registers;
BEGIN
  IF NOT public.has_company_role(p_company_id, ARRAY['company_admin']) THEN
    RAISE EXCEPTION 'Permissão insuficiente para fechar o caixa.' USING ERRCODE = 'NF006';
  END IF;
  IF p_counted_cents IS NULL OR p_counted_cents < 0 OR p_counted_cents > 10000000000 THEN
    RAISE EXCEPTION 'Valor contado inválido.' USING ERRCODE = 'NF007';
  END IF;

  SELECT status INTO v_status
  FROM public.cash_registers
  WHERE id = p_register_id AND company_id = p_company_id
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Caixa não encontrado nesta empresa.' USING ERRCODE = 'NF005';
  END IF;
  IF v_status <> 'open' THEN
    RAISE EXCEPTION 'Este caixa já está fechado.' USING ERRCODE = 'NF002';
  END IF;

  v_system := public.cash_register_balance(p_register_id);

  UPDATE public.cash_registers
  SET status = 'closed',
      closed_at = NOW(),
      closed_by = auth.uid(),
      counted_cents = p_counted_cents,
      system_cents = v_system,
      difference_cents = p_counted_cents - v_system
  WHERE id = p_register_id AND company_id = p_company_id
  RETURNING * INTO v_row;

  RETURN v_row;
END;
$$;

REVOKE ALL ON FUNCTION public.cash_register_balance(UUID) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.open_cash_register(UUID, TEXT, BIGINT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.add_cash_movement(UUID, UUID, TEXT, BIGINT, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.close_cash_register(UUID, UUID, BIGINT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.cash_register_balance(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.open_cash_register(UUID, TEXT, BIGINT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.add_cash_movement(UUID, UUID, TEXT, BIGINT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.close_cash_register(UUID, UUID, BIGINT) TO authenticated;

-- ----------------------------------------------------------------------------
-- Conferência (rode depois, separado). Roteiro completo em 016_f6_cash_registers_verification.sql.
-- ----------------------------------------------------------------------------
