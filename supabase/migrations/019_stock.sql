-- ============================================================================
-- 019 — Estoque: produtos, entradas e saídas
--   public.stock_items       produtos cadastrados por empresa
--   public.stock_movements   entradas e saídas (histórico que não se altera)
--   public.stock_balances    saldo de cada produto (somente leitura)
--
-- Regras (valem no banco, não só no aplicativo):
--   * Quantidades são NÚMEROS INTEIROS (de 1 até 1.000.000.000 por movimento).
--     O que se mede em kg ou litro é controlado em gramas (g) ou mililitros (ml).
--   * Unidades permitidas: un, cx, pct, par, g, ml. A unidade não muda depois
--     de criada (mudar a unidade bagunçaria as quantidades já lançadas).
--   * Nome do produto de 1 a 80 caracteres, sem espaços nas pontas, único por
--     empresa sem diferenciar maiúsculas. O nome pode ser corrigido pelo
--     administrador (os movimentos apontam para o id do produto, não para o nome).
--   * Produto não se exclui (sem DELETE para ninguém): só se desativa e reativa.
--     Produto desativado não recebe novos movimentos.
--   * Movimento NUNCA se altera nem se apaga. Erro de lançamento se corrige com
--     um movimento contrário. A data e a hora são as do registro (não há data
--     retroativa).
--   * O SALDO não é guardado em tabela: é calculado na hora (entradas menos saídas).
--   * Uma saída não pode deixar o saldo negativo. A trava vive no banco e é
--     serializada por produto (duas saídas ao mesmo tempo não furam o saldo).
--   * Administrador cadastra e altera produtos. Administrador e atendente
--     consultam e lançam entradas e saídas. O visualizador não enxerga o
--     estoque. anon não tem acesso.
--   * NÃO altera financial_entries, cash_registers nem cash_movements.
--
-- Idempotente: pode ser executada mais de uma vez.
-- Faça o backup do banco ANTES de rodar. Conferência em
-- supabase/verification/019_stock_verification.sql.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1) Produtos
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.stock_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  unit TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (id, company_id),
  CONSTRAINT stock_items_name_length_check CHECK (char_length(name) BETWEEN 1 AND 80),
  CONSTRAINT stock_items_name_trim_check CHECK (name = btrim(name)),
  CONSTRAINT stock_items_unit_check CHECK (unit IN ('un', 'cx', 'pct', 'par', 'g', 'ml'))
);

CREATE UNIQUE INDEX IF NOT EXISTS ux_stock_items_company_name
  ON public.stock_items (company_id, lower(name));

CREATE INDEX IF NOT EXISTS idx_stock_items_company_active
  ON public.stock_items (company_id, is_active, created_at);

DROP TRIGGER IF EXISTS trg_stock_items_updated_at ON public.stock_items;
CREATE TRIGGER trg_stock_items_updated_at
  BEFORE UPDATE ON public.stock_items
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Guarda: empresa, unidade e data de criação nunca mudam.
-- Só nome e is_active (e updated_at) podem mudar.
CREATE OR REPLACE FUNCTION public.stock_items_guard()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public, auth
AS $$
BEGIN
  IF NEW.company_id IS DISTINCT FROM OLD.company_id
     OR NEW.unit IS DISTINCT FROM OLD.unit
     OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'A unidade do produto não pode ser alterada. Desative o produto e cadastre outro.'
      USING ERRCODE = 'NF007';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_stock_items_guard ON public.stock_items;
CREATE TRIGGER trg_stock_items_guard
  BEFORE UPDATE ON public.stock_items
  FOR EACH ROW EXECUTE FUNCTION public.stock_items_guard();

ALTER TABLE public.stock_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stock_items FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS stock_items_select ON public.stock_items;
CREATE POLICY stock_items_select ON public.stock_items
  FOR SELECT TO authenticated
  USING (public.has_company_role(company_id, ARRAY['company_admin', 'company_agent']));

DROP POLICY IF EXISTS stock_items_insert ON public.stock_items;
CREATE POLICY stock_items_insert ON public.stock_items
  FOR INSERT TO authenticated
  WITH CHECK (public.has_company_role(company_id, ARRAY['company_admin']));

DROP POLICY IF EXISTS stock_items_update ON public.stock_items;
CREATE POLICY stock_items_update ON public.stock_items
  FOR UPDATE TO authenticated
  USING (public.has_company_role(company_id, ARRAY['company_admin']))
  WITH CHECK (public.has_company_role(company_id, ARRAY['company_admin']));

-- A migração 010 concede acesso tabela a tabela. Produto: sem DELETE.
REVOKE ALL ON TABLE public.stock_items FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON TABLE public.stock_items TO authenticated, service_role;

-- ----------------------------------------------------------------------------
-- 2) Movimentos (só entram; nunca mudam nem somem)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.stock_movements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  item_id UUID NOT NULL,
  kind TEXT NOT NULL,
  quantity BIGINT NOT NULL,
  reason TEXT,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT stock_movements_item_fkey
    FOREIGN KEY (item_id, company_id) REFERENCES public.stock_items (id, company_id),
  CONSTRAINT stock_movements_kind_check CHECK (kind IN ('in', 'out')),
  CONSTRAINT stock_movements_quantity_check CHECK (quantity BETWEEN 1 AND 1000000000),
  CONSTRAINT stock_movements_reason_check CHECK (
    reason IS NULL OR (char_length(reason) BETWEEN 1 AND 120 AND reason = btrim(reason))
  )
);

CREATE INDEX IF NOT EXISTS idx_stock_movements_item
  ON public.stock_movements (company_id, item_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_stock_movements_company_recent
  ON public.stock_movements (company_id, created_at DESC);

-- Guarda de entrada: produto da mesma empresa e ativo; saída não passa do saldo.
-- O bloqueio por produto faz duas saídas simultâneas esperarem uma pela outra.
CREATE OR REPLACE FUNCTION public.stock_movements_guard()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public, auth
AS $$
DECLARE
  v_active BOOLEAN;
  v_balance BIGINT;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended(NEW.item_id::text, 0));

  SELECT i.is_active INTO v_active
  FROM public.stock_items i
  WHERE i.id = NEW.item_id AND i.company_id = NEW.company_id;

  IF v_active IS NULL THEN
    RAISE EXCEPTION 'Produto não encontrado nesta empresa.' USING ERRCODE = 'NF007';
  END IF;
  IF NOT v_active THEN
    RAISE EXCEPTION 'Produto desativado. Reative o produto para lançar movimentos.' USING ERRCODE = 'NF007';
  END IF;

  IF NEW.kind = 'out' THEN
    SELECT COALESCE(SUM(CASE WHEN m.kind = 'in' THEN m.quantity ELSE -m.quantity END), 0)::BIGINT
      INTO v_balance
    FROM public.stock_movements m
    WHERE m.item_id = NEW.item_id AND m.company_id = NEW.company_id;

    IF NEW.quantity > v_balance THEN
      RAISE EXCEPTION 'Saldo insuficiente para esta saída.' USING ERRCODE = 'NF008';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_stock_movements_guard ON public.stock_movements;
CREATE TRIGGER trg_stock_movements_guard
  BEFORE INSERT ON public.stock_movements
  FOR EACH ROW EXECUTE FUNCTION public.stock_movements_guard();

-- Movimento não se altera (belt: quem tem o privilégio de UPDATE também é barrado).
-- Única exceção: quando o usuário que lançou é removido do Auth, o banco zera
-- created_by (ON DELETE SET NULL) e o resto do movimento continua idêntico.
CREATE OR REPLACE FUNCTION public.stock_movements_no_update()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public, auth
AS $$
BEGIN
  IF NEW.created_by IS NULL
     AND OLD.created_by IS NOT NULL
     AND (NEW.id, NEW.company_id, NEW.item_id, NEW.kind, NEW.quantity, NEW.reason, NEW.created_at)
         IS NOT DISTINCT FROM
         (OLD.id, OLD.company_id, OLD.item_id, OLD.kind, OLD.quantity, OLD.reason, OLD.created_at) THEN
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'Movimento de estoque não pode ser alterado. Registre um movimento contrário.'
    USING ERRCODE = 'NF007';
END;
$$;

DROP TRIGGER IF EXISTS trg_stock_movements_no_update ON public.stock_movements;
CREATE TRIGGER trg_stock_movements_no_update
  BEFORE UPDATE ON public.stock_movements
  FOR EACH ROW EXECUTE FUNCTION public.stock_movements_no_update();

ALTER TABLE public.stock_movements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stock_movements FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS stock_movements_select ON public.stock_movements;
CREATE POLICY stock_movements_select ON public.stock_movements
  FOR SELECT TO authenticated
  USING (public.has_company_role(company_id, ARRAY['company_admin', 'company_agent']));

DROP POLICY IF EXISTS stock_movements_insert ON public.stock_movements;
CREATE POLICY stock_movements_insert ON public.stock_movements
  FOR INSERT TO authenticated
  WITH CHECK (
    public.has_company_role(company_id, ARRAY['company_admin', 'company_agent'])
    AND created_by = auth.uid()
  );

-- Movimento: só SELECT e INSERT. Sem UPDATE e sem DELETE para ninguém.
REVOKE ALL ON TABLE public.stock_movements FROM anon, authenticated;
GRANT SELECT, INSERT ON TABLE public.stock_movements TO authenticated, service_role;

-- ----------------------------------------------------------------------------
-- 3) Saldo de cada produto (somente leitura; o saldo não é guardado em tabela)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.stock_balances(p_company_id UUID)
RETURNS TABLE (
  item_id UUID,
  item_name TEXT,
  item_unit TEXT,
  item_active BOOLEAN,
  balance_qty BIGINT,
  item_created_at TIMESTAMPTZ
)
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = public, auth
AS $$
BEGIN
  IF NOT public.has_company_role(p_company_id, ARRAY['company_admin', 'company_agent']) THEN
    RAISE EXCEPTION 'Permissão insuficiente para consultar o estoque.' USING ERRCODE = 'NF006';
  END IF;

  RETURN QUERY
  SELECT
    i.id,
    i.name,
    i.unit,
    i.is_active,
    COALESCE((
      SELECT SUM(CASE WHEN m.kind = 'in' THEN m.quantity ELSE -m.quantity END)
      FROM public.stock_movements m
      WHERE m.item_id = i.id AND m.company_id = i.company_id
    ), 0)::BIGINT,
    i.created_at
  FROM public.stock_items i
  WHERE i.company_id = p_company_id
  ORDER BY i.is_active DESC, lower(i.name) ASC
  LIMIT 500;
END;
$$;

REVOKE ALL ON FUNCTION public.stock_balances(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.stock_balances(UUID) TO authenticated;

-- ----------------------------------------------------------------------------
-- Conferência (rode depois, separado). Roteiro completo em
-- supabase/verification/019_stock_verification.sql.
-- ----------------------------------------------------------------------------
