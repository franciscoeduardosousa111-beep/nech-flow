-- 024_quote_item_regions_verification.sql — rodar UMA consulta por vez.

-- 1) Coluna existe, é lista de texto e não aceita nulo
SELECT column_name, data_type, is_nullable, column_default
  FROM information_schema.columns
 WHERE table_schema = 'public' AND table_name = 'quote_items' AND column_name = 'regions';
-- Esperado: 1 linha — ARRAY, NO, '{}'::text[]

-- 2) Regra de formato existe
SELECT conname FROM pg_constraint
 WHERE conrelid = 'public.quote_items'::regclass AND conname = 'quote_items_regions_check';
-- Esperado: 1 linha

-- 3) A função de conferência responde certo
SELECT
  public.region_ids_valid('{}')                         AS vazia_ok,        -- true
  public.region_ids_valid(ARRAY['dente-18','dente-11']) AS dois_ok,         -- true
  public.region_ids_valid(ARRAY['dente-18','dente-18']) AS repetido_falha,  -- false
  public.region_ids_valid(ARRAY['DENTE 18'])            AS formato_falha,   -- false
  public.region_ids_valid(ARRAY[NULL]::text[])          AS nulo_falha;      -- false

-- 4) Itens que já existiam ficaram com lista vazia (nenhum com nulo)
SELECT count(*) AS itens, count(*) FILTER (WHERE regions = '{}') AS sem_regiao
  FROM public.quote_items;
-- Esperado: sem_regiao = itens (antes de usar o mapa)

-- 5) Formato inválido deve falhar — rodar manualmente com uma empresa/orçamento seu em aberto
-- INSERT INTO public.quote_items(company_id, quote_id, description, unit_price_cents, regions)
-- VALUES ('<empresa>', '<orcamento>', 'teste', 1000, ARRAY['DENTE 18']);
-- Esperado: erro de violação de quote_items_regions_check

-- 6) RLS continua ligado e forçado (não mudou)
SELECT relname, relrowsecurity, relforcerowsecurity
  FROM pg_class WHERE relname = 'quote_items';
-- Esperado: true/true
