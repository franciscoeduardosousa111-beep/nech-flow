-- 021_quotes.sql — Orçamentos (Pedidos). Idempotente. Depende da 020.

BEGIN;

CREATE TABLE IF NOT EXISTS public.quotes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  customer_id UUID NOT NULL,
  description TEXT NOT NULL CHECK (char_length(btrim(description)) BETWEEN 1 AND 500),
  responsible TEXT CHECK (responsible IS NULL OR char_length(btrim(responsible)) <= 120),
  quote_date DATE NOT NULL DEFAULT CURRENT_DATE,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','approved','rejected')),
  total_cents BIGINT NOT NULL DEFAULT 0 CHECK (total_cents BETWEEN 0 AND 10000000000),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (id, company_id)
);

CREATE INDEX IF NOT EXISTS quotes_company_customer_idx ON public.quotes(company_id, customer_id);
CREATE INDEX IF NOT EXISTS quotes_company_status_idx ON public.quotes(company_id, status);

ALTER TABLE public.quotes DROP CONSTRAINT IF EXISTS quotes_customer_fk;
ALTER TABLE public.quotes
  ADD CONSTRAINT quotes_customer_fk
  FOREIGN KEY (customer_id, company_id)
  REFERENCES public.contacts(id, company_id)
  ON DELETE RESTRICT;

CREATE TABLE IF NOT EXISTS public.quote_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  quote_id UUID NOT NULL,
  company_id UUID NOT NULL,
  description TEXT NOT NULL CHECK (char_length(btrim(description)) BETWEEN 1 AND 200),
  catalog_item_id UUID,
  quantity INT NOT NULL DEFAULT 1 CHECK (quantity BETWEEN 1 AND 999),
  unit_price_cents BIGINT NOT NULL CHECK (unit_price_cents BETWEEN 0 AND 10000000000),
  cost_cents BIGINT NOT NULL DEFAULT 0 CHECK (cost_cents BETWEEN 0 AND 10000000000),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (id, company_id)
);

CREATE INDEX IF NOT EXISTS quote_items_quote_idx ON public.quote_items(quote_id);

ALTER TABLE public.quote_items DROP CONSTRAINT IF EXISTS quote_items_quote_fk;
ALTER TABLE public.quote_items
  ADD CONSTRAINT quote_items_quote_fk
  FOREIGN KEY (quote_id, company_id)
  REFERENCES public.quotes(id, company_id)
  ON DELETE CASCADE;

ALTER TABLE public.quote_items DROP CONSTRAINT IF EXISTS quote_items_catalog_fk;
ALTER TABLE public.quote_items
  ADD CONSTRAINT quote_items_catalog_fk
  FOREIGN KEY (catalog_item_id, company_id)
  REFERENCES public.catalog_items(id, company_id)
  ON DELETE RESTRICT;

CREATE OR REPLACE FUNCTION public.quotes_touch_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS quotes_touch_updated_at ON public.quotes;
CREATE TRIGGER quotes_touch_updated_at
  BEFORE UPDATE ON public.quotes
  FOR EACH ROW EXECUTE FUNCTION public.quotes_touch_updated_at();

CREATE OR REPLACE FUNCTION public.quotes_guard()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.company_id IS DISTINCT FROM OLD.company_id THEN
    RAISE EXCEPTION 'company_id imutavel em quotes';
  END IF;
  IF NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'created_at imutavel em quotes';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS quotes_guard ON public.quotes;
CREATE TRIGGER quotes_guard
  BEFORE UPDATE ON public.quotes
  FOR EACH ROW EXECUTE FUNCTION public.quotes_guard();

CREATE OR REPLACE FUNCTION public.quote_items_guard()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE v_status TEXT;
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF NEW.company_id IS DISTINCT FROM OLD.company_id THEN
      RAISE EXCEPTION 'company_id imutavel em quote_items';
    END IF;
    IF NEW.created_at IS DISTINCT FROM OLD.created_at THEN
      RAISE EXCEPTION 'created_at imutavel em quote_items';
    END IF;
    IF NEW.quote_id IS DISTINCT FROM OLD.quote_id THEN
      RAISE EXCEPTION 'quote_id imutavel em quote_items';
    END IF;
  END IF;

  SELECT status INTO v_status FROM public.quotes
   WHERE id = COALESCE(NEW.quote_id, OLD.quote_id)
     AND company_id = COALESCE(NEW.company_id, OLD.company_id);
  IF v_status IS NULL THEN
    RAISE EXCEPTION 'orcamento inexistente';
  END IF;
  IF v_status <> 'open' THEN
    RAISE EXCEPTION 'orcamento nao esta em aberto';
  END IF;
  RETURN COALESCE(NEW, OLD);
END;
$$;

DROP TRIGGER IF EXISTS quote_items_guard ON public.quote_items;
CREATE TRIGGER quote_items_guard
  BEFORE INSERT OR UPDATE OR DELETE ON public.quote_items
  FOR EACH ROW EXECUTE FUNCTION public.quote_items_guard();

CREATE OR REPLACE FUNCTION public.quotes_recalc_total()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE v_quote UUID; v_company UUID;
BEGIN
  v_quote := COALESCE(NEW.quote_id, OLD.quote_id);
  v_company := COALESCE(NEW.company_id, OLD.company_id);
  UPDATE public.quotes q
     SET total_cents = COALESCE((
       SELECT SUM(quantity * unit_price_cents)::BIGINT
         FROM public.quote_items
        WHERE quote_id = v_quote AND company_id = v_company
     ), 0)
   WHERE q.id = v_quote AND q.company_id = v_company;
  RETURN COALESCE(NEW, OLD);
END;
$$;

DROP TRIGGER IF EXISTS quote_items_recalc ON public.quote_items;
CREATE TRIGGER quote_items_recalc
  AFTER INSERT OR UPDATE OR DELETE ON public.quote_items
  FOR EACH ROW EXECUTE FUNCTION public.quotes_recalc_total();

ALTER TABLE public.quotes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quotes FORCE ROW LEVEL SECURITY;
ALTER TABLE public.quote_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quote_items FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS quotes_select ON public.quotes;
CREATE POLICY quotes_select ON public.quotes FOR SELECT
  USING (public.has_company_role(company_id, ARRAY['company_admin','company_agent']));

DROP POLICY IF EXISTS quotes_insert ON public.quotes;
CREATE POLICY quotes_insert ON public.quotes FOR INSERT
  WITH CHECK (public.has_company_role(company_id, ARRAY['company_admin','company_agent']));

DROP POLICY IF EXISTS quotes_update ON public.quotes;
CREATE POLICY quotes_update ON public.quotes FOR UPDATE
  USING (public.has_company_role(company_id, ARRAY['company_admin','company_agent']))
  WITH CHECK (public.has_company_role(company_id, ARRAY['company_admin','company_agent']));

DROP POLICY IF EXISTS quote_items_select ON public.quote_items;
CREATE POLICY quote_items_select ON public.quote_items FOR SELECT
  USING (public.has_company_role(company_id, ARRAY['company_admin','company_agent']));

DROP POLICY IF EXISTS quote_items_insert ON public.quote_items;
CREATE POLICY quote_items_insert ON public.quote_items FOR INSERT
  WITH CHECK (public.has_company_role(company_id, ARRAY['company_admin','company_agent']));

DROP POLICY IF EXISTS quote_items_update ON public.quote_items;
CREATE POLICY quote_items_update ON public.quote_items FOR UPDATE
  USING (public.has_company_role(company_id, ARRAY['company_admin','company_agent']))
  WITH CHECK (public.has_company_role(company_id, ARRAY['company_admin','company_agent']));

DROP POLICY IF EXISTS quote_items_delete ON public.quote_items;
CREATE POLICY quote_items_delete ON public.quote_items FOR DELETE
  USING (public.has_company_role(company_id, ARRAY['company_admin','company_agent']));

REVOKE ALL ON public.quotes FROM anon;
REVOKE ALL ON public.quote_items FROM anon;

COMMIT;