-- 028_company_modules.sql — Módulos ligados/desligados por empresa.
-- enabled_modules NULL = a empresa usa os módulos padrão do setor (vertical).
-- Lista preenchida = só esses módulos ficam ativos para a empresa.
-- Só o SuperAdmin da Nech muda esta coluna. Idempotente.

BEGIN;

ALTER TABLE public.companies
  ADD COLUMN IF NOT EXISTS enabled_modules TEXT[];

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'companies_enabled_modules_check'
  ) THEN
    ALTER TABLE public.companies
      ADD CONSTRAINT companies_enabled_modules_check
      CHECK (
        enabled_modules IS NULL
        OR (
          cardinality(enabled_modules) >= 1
          AND enabled_modules <@ ARRAY['clientes','agenda','vendas','mensagens','financeiro','ia']::TEXT[]
        )
      );
  END IF;
END $$;

-- A política companies_update deixa o administrador da empresa alterar a linha.
-- Este gatilho impede que ele mude os módulos contratados: só o SuperAdmin muda.
-- Sem usuário logado (editor SQL do Supabase, service role), a mudança é permitida.
CREATE OR REPLACE FUNCTION public.guard_company_enabled_modules()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
BEGIN
  IF NEW.enabled_modules IS DISTINCT FROM OLD.enabled_modules
     AND auth.uid() IS NOT NULL
     AND NOT public.is_nech_superadmin() THEN
    RAISE EXCEPTION 'Somente o SuperAdmin pode alterar os módulos da empresa.'
      USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_company_enabled_modules ON public.companies;
CREATE TRIGGER trg_guard_company_enabled_modules
  BEFORE UPDATE ON public.companies
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_company_enabled_modules();

COMMIT;
