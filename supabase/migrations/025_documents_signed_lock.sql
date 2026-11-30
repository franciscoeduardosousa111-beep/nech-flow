BEGIN;

CREATE OR REPLACE FUNCTION public.documents_guard_signed()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.status = 'signed' THEN
    RAISE EXCEPTION 'documento assinado nao pode ser alterado';
  END IF;
  IF NEW.company_id IS DISTINCT FROM OLD.company_id THEN
    RAISE EXCEPTION 'company_id imutavel em documents';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS documents_guard ON public.documents;
CREATE TRIGGER documents_guard
  BEFORE UPDATE ON public.documents
  FOR EACH ROW EXECUTE FUNCTION public.documents_guard_signed();

COMMIT;