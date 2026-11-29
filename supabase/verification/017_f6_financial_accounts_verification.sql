-- Conferência da migração 017 (somente leitura). Rode no SQL Editor do Supabase, uma
-- consulta por vez, e compare com o "Esperado". Nada aqui altera dados.

-- 1) A tabela existe e o RLS está ligado e forçado.
-- Esperado: 1 linha (financial_accounts), rowsecurity = true, forcerowsecurity = true.
SELECT c.relname, c.relrowsecurity AS rowsecurity, c.relforcerowsecurity AS forcerowsecurity
FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public' AND c.relname = 'financial_accounts';

-- 2) Políticas.
-- Esperado: financial_accounts_insert (INSERT), financial_accounts_select (SELECT),
-- financial_accounts_update (UPDATE). Não pode haver política de DELETE.
SELECT policyname, cmd FROM pg_policies
WHERE schemaname = 'public' AND tablename = 'financial_accounts'
ORDER BY policyname;

-- 3) Leitura só para administrador e atendente.
-- Esperado: 1 linha, citando company_admin e company_agent e NÃO company_viewer.
SELECT policyname, qual FROM pg_policies
WHERE schemaname = 'public' AND tablename = 'financial_accounts' AND cmd = 'SELECT';

-- 4) Permissões: anon sem nada e sem DELETE.
-- Esperado: INSERT, SELECT e UPDATE para authenticated e service_role. Nenhuma linha para anon.
SELECT grantee, privilege_type FROM information_schema.role_table_grants
WHERE table_schema = 'public' AND table_name = 'financial_accounts'
ORDER BY grantee, privilege_type;

-- 5) Colunas.
-- Esperado: 7 linhas (id, company_id, name, is_active, created_by, created_at, updated_at);
-- is_active = boolean; created_at e updated_at = timestamp with time zone.
SELECT column_name, data_type, is_nullable FROM information_schema.columns
WHERE table_schema = 'public' AND table_name = 'financial_accounts' ORDER BY ordinal_position;

-- 6) Nome único por empresa, sem diferenciar maiúsculas.
-- Esperado: 1 linha, definição citando (company_id, lower(name)).
SELECT indexname, indexdef FROM pg_indexes
WHERE schemaname = 'public' AND tablename = 'financial_accounts'
  AND indexname = 'ux_financial_accounts_company_name';

-- 7) Guarda do nome (o nome não muda).
-- Esperado: trg_financial_accounts_guard (antes de UPDATE) e trg_financial_accounts_updated_at.
SELECT tgname, pg_get_triggerdef(oid) AS definicao FROM pg_trigger
WHERE tgrelid = 'public.financial_accounts'::regclass AND NOT tgisinternal
ORDER BY tgname;

-- 8) A função de abrir caixa exige conta cadastrada.
-- Esperado: 1 linha, com exige_conta = true e usa_nf007 = true.
SELECT proname, prosrc LIKE '%financial_accounts%' AS exige_conta, prosrc LIKE '%NF007%' AS usa_nf007
FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public' AND proname = 'open_cash_register';

-- 9) Cadastro inicial: todo nome de conta de caixa existente tem conta cadastrada.
-- Esperado: 0 linhas.
SELECT DISTINCT r.company_id, btrim(r.account) AS conta_sem_cadastro
FROM public.cash_registers r
WHERE NOT EXISTS (
  SELECT 1 FROM public.financial_accounts a
  WHERE a.company_id = r.company_id AND lower(a.name) = lower(btrim(r.account))
);

-- 10) Caixas não foram tocados.
-- Esperado: mesma contagem de antes da migração (compare com o que você anotou antes do backup).
SELECT status, count(*) FROM public.cash_registers GROUP BY status ORDER BY status;
