-- 024_quote_item_regions.sql — F4: regiões marcadas no mapa visual (dentes, corpo, animal, veículo)
-- em cada item de orçamento. Idempotente. Depende da 021.
--
-- Guarda só os CÓDIGOS das regiões (ex.: 'dente-18', 'corpo-torax'), em ordem.
-- O isolamento por empresa continua o mesmo do item: company_id + RLS da 021.
-- Nada muda para itens que já existem: ficam com lista vazia.

BEGIN;

-- Confere o formato da lista: até 40 códigos, sem repetir, cada um em minúsculas/números/_/-.
-- (A lista de códigos válidos de cada vertical fica no código do app; aqui só se protege o formato.)
CREATE OR REPLACE FUNCTION public.region_ids_valid(r TEXT[])
RETURNS BOOLEAN
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT r IS NOT NULL
     AND cardinality(r) <= 40
     AND NOT EXISTS (
       SELECT 1 FROM unnest(r) AS x
        WHERE x IS NULL OR x !~ '^[a-z0-9][a-z0-9_-]{0,39}$'
     )
     AND cardinality(r) = (SELECT count(DISTINCT x) FROM unnest(r) AS x);
$$;

ALTER TABLE public.quote_items
  ADD COLUMN IF NOT EXISTS regions TEXT[] NOT NULL DEFAULT '{}';

ALTER TABLE public.quote_items DROP CONSTRAINT IF EXISTS quote_items_regions_check;
ALTER TABLE public.quote_items
  ADD CONSTRAINT quote_items_regions_check CHECK (public.region_ids_valid(regions));

COMMIT;
