-- 029_module_prices.sql — Módulos cobrados à parte (extras) e o preço mensal de cada um.
-- Só o SuperAdmin da Nech lê e muda esta tabela (a empresa não vê os preços).
-- Não existe cobrança automática: o valor é só referência para o total mensal mostrado em Plataforma.
-- As chaves são as mesmas do CHECK da migration 028. Idempotente.

BEGIN;

CREATE TABLE IF NOT EXISTS public.module_prices (
  module_key TEXT PRIMARY KEY
    CHECK (module_key IN ('clientes', 'agenda', 'vendas', 'mensagens', 'financeiro', 'ia')),
  is_extra BOOLEAN NOT NULL DEFAULT FALSE,
  monthly_price_brl NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (monthly_price_brl >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS trg_module_prices_updated_at ON public.module_prices;
CREATE TRIGGER trg_module_prices_updated_at
  BEFORE UPDATE ON public.module_prices
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Ponto de partida: só o Financeiro (que inclui Estoque) é cobrado à parte, com preço 0
-- até a Emylle definir o valor. Os outros módulos vêm incluídos no setor da empresa.
INSERT INTO public.module_prices (module_key, is_extra, monthly_price_brl)
VALUES
  ('clientes', FALSE, 0),
  ('agenda', FALSE, 0),
  ('vendas', FALSE, 0),
  ('mensagens', FALSE, 0),
  ('financeiro', TRUE, 0),
  ('ia', FALSE, 0)
ON CONFLICT (module_key) DO NOTHING;

ALTER TABLE public.module_prices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.module_prices FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS module_prices_superadmin ON public.module_prices;
CREATE POLICY module_prices_superadmin ON public.module_prices
  FOR ALL TO authenticated
  USING (public.is_nech_superadmin())
  WITH CHECK (public.is_nech_superadmin());

COMMIT;
