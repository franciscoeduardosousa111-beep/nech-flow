-- ============================================================================
-- 020 — Catálogo e Tabelas de preço (Ajustes > Catálogo e Ajustes > Tabelas de preço)
--   public.catalog_items         serviços ou produtos da empresa (preço base e custo)
--   public.price_tables          tabelas de preço da empresa (só o nome)
--   public.catalog_item_prices   preço de um item numa tabela (só onde for diferente do base)
--   public.contacts.price_table_id   tabela de preço escolhida na ficha do cliente (pode ficar vazia)
--
-- Regras (valem no banco, não só no aplicativo):
--   * "Padrão" NÃO é uma tabela cadastrada: é o preço base do item. Cliente sem tabela
--     paga o preço base. Uma tabela só guarda os itens que têm preço diferente.
--   * Dinheiro em centavos inteiros (BIGINT), de 0 a 10.000.000.000. Nada de decimal.
--   * Nome do item: 1 a 80 caracteres. Nome da tabela: 1 a 60. Sem espaços nas pontas,
--     único por empresa sem diferenciar maiúsculas.
--   * Nada se exclui (sem DELETE em item nem em tabela): só se desativa e se reativa.
--     Só o preço de um item numa tabela pode ser removido (volta a valer o preço base).
--   * Administrador cria e altera. Administrador e atendente consultam.
--     O visualizador não enxerga dinheiro. anon não tem acesso.
--   * Um preço de tabela só liga item e tabela da MESMA empresa (chave composta).
--   * A tabela escolhida na ficha do cliente também precisa ser da mesma empresa.
--   * NÃO altera nenhuma tabela existente além de acrescentar uma coluna vazia em contacts.
--
-- Idempotente: pode ser executada mais de uma vez.
-- Faça o backup do banco ANTES de rodar. Conferência em
-- supabase/verification/020_catalog_price_tables_verification.sql.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1) Itens do catálogo
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.catalog_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  base_price_cents BIGINT NOT NULL DEFAULT 0,
  cost_cents BIGINT NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (id, company_id),
  CONSTRAINT catalog_items_name_length_check CHECK (char_length(name) BETWEEN 1 AND 80),
  CONSTRAINT catalog_items_name_trim_check CHECK (name = btrim(name)),
  CONSTRAINT catalog_items_base_price_check CHECK (base_price_cents BETWEEN 0 AND 10000000000),
  CONSTRAINT catalog_items_cost_check CHECK (cost_cents BETWEEN 0 AND 10000000000)
);

CREATE UNIQUE INDEX IF NOT EXISTS ux_catalog_items_company_name
  ON public.catalog_items (company_id, lower(name));

CREATE INDEX IF NOT EXISTS idx_catalog_items_company_active
  ON public.catalog_items (company_id, is_active, name);

DROP TRIGGER IF EXISTS trg_catalog_items_updated_at ON public.catalog_items;
CREATE TRIGGER trg_catalog_items_updated_at
  BEFORE UPDATE ON public.catalog_items
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 2) Tabelas de preço
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.price_tables (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (id, company_id),
  CONSTRAINT price_tables_name_length_check CHECK (char_length(name) BETWEEN 1 AND 60),
  CONSTRAINT price_tables_name_trim_check CHECK (name = btrim(name))
);

CREATE UNIQUE INDEX IF NOT EXISTS ux_price_tables_company_name
  ON public.price_tables (company_id, lower(name));

CREATE INDEX IF NOT EXISTS idx_price_tables_company_active
  ON public.price_tables (company_id, is_active, name);

DROP TRIGGER IF EXISTS trg_price_tables_updated_at ON public.price_tables;
CREATE TRIGGER trg_price_tables_updated_at
  BEFORE UPDATE ON public.price_tables
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 3) Preço de um item numa tabela (só onde for diferente do preço base)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.catalog_item_prices (
  price_table_id UUID NOT NULL,
  catalog_item_id UUID NOT NULL,
  company_id UUID NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  price_cents BIGINT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (price_table_id, catalog_item_id),
  CONSTRAINT catalog_item_prices_table_fk
    FOREIGN KEY (price_table_id, company_id)
    REFERENCES public.price_tables (id, company_id) ON DELETE CASCADE,
  CONSTRAINT catalog_item_prices_item_fk
    FOREIGN KEY (catalog_item_id, company_id)
    REFERENCES public.catalog_items (id, company_id) ON DELETE CASCADE,
  CONSTRAINT catalog_item_prices_price_check CHECK (price_cents BETWEEN 0 AND 10000000000)
);

CREATE INDEX IF NOT EXISTS idx_catalog_item_prices_company
  ON public.catalog_item_prices (company_id, price_table_id);

DROP TRIGGER IF EXISTS trg_catalog_item_prices_updated_at ON public.catalog_item_prices;
CREATE TRIGGER trg_catalog_item_prices_updated_at
  BEFORE UPDATE ON public.catalog_item_prices
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 4) Tabela de preço escolhida na ficha do cliente (coluna nova, vazia)
--    A chave composta garante que a tabela seja da mesma empresa do cliente.
--    Com price_table_id vazio a chave não é verificada (cliente sem tabela).
-- ----------------------------------------------------------------------------
ALTER TABLE public.contacts ADD COLUMN IF NOT EXISTS price_table_id UUID;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'contacts_price_table_fk'
      AND conrelid = 'public.contacts'::regclass
  ) THEN
    ALTER TABLE public.contacts
      ADD CONSTRAINT contacts_price_table_fk
      FOREIGN KEY (price_table_id, company_id)
      REFERENCES public.price_tables (id, company_id);
  END IF;
END
$$;

CREATE INDEX IF NOT EXISTS idx_contacts_price_table
  ON public.contacts (company_id, price_table_id)
  WHERE price_table_id IS NOT NULL;

-- ----------------------------------------------------------------------------
-- 5) Guardas: o que não pode mudar depois de criado
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.catalog_rows_guard()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public, auth
AS $$
BEGIN
  IF NEW.company_id IS DISTINCT FROM OLD.company_id
     OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'A empresa e a data de criação não podem ser alteradas.'
      USING ERRCODE = 'NF007';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_catalog_items_guard ON public.catalog_items;
CREATE TRIGGER trg_catalog_items_guard
  BEFORE UPDATE ON public.catalog_items
  FOR EACH ROW EXECUTE FUNCTION public.catalog_rows_guard();

DROP TRIGGER IF EXISTS trg_price_tables_guard ON public.price_tables;
CREATE TRIGGER trg_price_tables_guard
  BEFORE UPDATE ON public.price_tables
  FOR EACH ROW EXECUTE FUNCTION public.catalog_rows_guard();

CREATE OR REPLACE FUNCTION public.catalog_item_prices_guard()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public, auth
AS $$
BEGIN
  IF NEW.company_id IS DISTINCT FROM OLD.company_id
     OR NEW.price_table_id IS DISTINCT FROM OLD.price_table_id
     OR NEW.catalog_item_id IS DISTINCT FROM OLD.catalog_item_id
     OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'Só o preço pode ser alterado.'
      USING ERRCODE = 'NF007';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_catalog_item_prices_guard ON public.catalog_item_prices;
CREATE TRIGGER trg_catalog_item_prices_guard
  BEFORE UPDATE ON public.catalog_item_prices
  FOR EACH ROW EXECUTE FUNCTION public.catalog_item_prices_guard();

-- ----------------------------------------------------------------------------
-- 6) RLS e permissões
-- ----------------------------------------------------------------------------
ALTER TABLE public.catalog_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.catalog_items FORCE ROW LEVEL SECURITY;
ALTER TABLE public.price_tables ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.price_tables FORCE ROW LEVEL SECURITY;
ALTER TABLE public.catalog_item_prices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.catalog_item_prices FORCE ROW LEVEL SECURITY;

-- Itens
DROP POLICY IF EXISTS catalog_items_select ON public.catalog_items;
CREATE POLICY catalog_items_select ON public.catalog_items
  FOR SELECT TO authenticated
  USING (public.has_company_role(company_id, ARRAY['company_admin', 'company_agent']));

DROP POLICY IF EXISTS catalog_items_insert ON public.catalog_items;
CREATE POLICY catalog_items_insert ON public.catalog_items
  FOR INSERT TO authenticated
  WITH CHECK (public.has_company_role(company_id, ARRAY['company_admin']));

DROP POLICY IF EXISTS catalog_items_update ON public.catalog_items;
CREATE POLICY catalog_items_update ON public.catalog_items
  FOR UPDATE TO authenticated
  USING (public.has_company_role(company_id, ARRAY['company_admin']))
  WITH CHECK (public.has_company_role(company_id, ARRAY['company_admin']));

-- Tabelas de preço
DROP POLICY IF EXISTS price_tables_select ON public.price_tables;
CREATE POLICY price_tables_select ON public.price_tables
  FOR SELECT TO authenticated
  USING (public.has_company_role(company_id, ARRAY['company_admin', 'company_agent']));

DROP POLICY IF EXISTS price_tables_insert ON public.price_tables;
CREATE POLICY price_tables_insert ON public.price_tables
  FOR INSERT TO authenticated
  WITH CHECK (public.has_company_role(company_id, ARRAY['company_admin']));

DROP POLICY IF EXISTS price_tables_update ON public.price_tables;
CREATE POLICY price_tables_update ON public.price_tables
  FOR UPDATE TO authenticated
  USING (public.has_company_role(company_id, ARRAY['company_admin']))
  WITH CHECK (public.has_company_role(company_id, ARRAY['company_admin']));

-- Preços por tabela (aqui o administrador também pode remover um preço)
DROP POLICY IF EXISTS catalog_item_prices_select ON public.catalog_item_prices;
CREATE POLICY catalog_item_prices_select ON public.catalog_item_prices
  FOR SELECT TO authenticated
  USING (public.has_company_role(company_id, ARRAY['company_admin', 'company_agent']));

DROP POLICY IF EXISTS catalog_item_prices_insert ON public.catalog_item_prices;
CREATE POLICY catalog_item_prices_insert ON public.catalog_item_prices
  FOR INSERT TO authenticated
  WITH CHECK (public.has_company_role(company_id, ARRAY['company_admin']));

DROP POLICY IF EXISTS catalog_item_prices_update ON public.catalog_item_prices;
CREATE POLICY catalog_item_prices_update ON public.catalog_item_prices
  FOR UPDATE TO authenticated
  USING (public.has_company_role(company_id, ARRAY['company_admin']))
  WITH CHECK (public.has_company_role(company_id, ARRAY['company_admin']));

DROP POLICY IF EXISTS catalog_item_prices_delete ON public.catalog_item_prices;
CREATE POLICY catalog_item_prices_delete ON public.catalog_item_prices
  FOR DELETE TO authenticated
  USING (public.has_company_role(company_id, ARRAY['company_admin']));

-- A migração 010 concede acesso tabela a tabela. Item e tabela: sem DELETE.
REVOKE ALL ON TABLE public.catalog_items FROM anon, authenticated;
REVOKE ALL ON TABLE public.price_tables FROM anon, authenticated;
REVOKE ALL ON TABLE public.catalog_item_prices FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON TABLE public.catalog_items TO authenticated, service_role;
GRANT SELECT, INSERT, UPDATE ON TABLE public.price_tables TO authenticated, service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.catalog_item_prices TO authenticated, service_role;

-- ----------------------------------------------------------------------------
-- Conferência (rode depois, separado). Roteiro completo em
-- supabase/verification/020_catalog_price_tables_verification.sql.
-- ----------------------------------------------------------------------------
