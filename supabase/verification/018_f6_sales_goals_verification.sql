-- Conferência da migração 018 (somente leitura). Rode no SQL Editor do Supabase, uma
-- consulta por vez, e compare com o "Esperado". Nada aqui altera dados.

-- 1) A tabela existe e o RLS está ligado e forçado.
-- Esperado: 1 linha (sales_goals), rowsecurity = true, forcerowsecurity = true.
SELECT c.relname, c.relrowsecurity AS rowsecurity, c.relforcerowsecurity AS forcerowsecurity
FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public' AND c.relname = 'sales_goals';

-- 2) Políticas.
-- Esperado: sales_goals_insert (INSERT), sales_goals_select (SELECT), sales_goals_update (UPDATE).
-- Não pode haver política de DELETE.
SELECT policyname, cmd FROM pg_policies
WHERE schemaname = 'public' AND tablename = 'sales_goals'
ORDER BY policyname;

-- 3) Leitura só para administrador e atendente.
-- Esperado: 1 linha, citando company_admin e company_agent e NÃO company_viewer.
SELECT policyname, qual FROM pg_policies
WHERE schemaname = 'public' AND tablename = 'sales_goals' AND cmd = 'SELECT';

-- 4) Permissões: anon sem nada e sem DELETE.
-- Esperado: INSERT, SELECT e UPDATE para authenticated e service_role. Nenhuma linha para anon.
SELECT grantee, privilege_type FROM information_schema.role_table_grants
WHERE table_schema = 'public' AND table_name = 'sales_goals'
ORDER BY grantee, privilege_type;

-- 5) Colunas.
-- Esperado: 8 linhas (id, company_id, month, target_cents, created_by, updated_by, created_at, updated_at);
-- month = date; target_cents = bigint.
SELECT column_name, data_type, is_nullable FROM information_schema.columns
WHERE table_schema = 'public' AND table_name = 'sales_goals' ORDER BY ordinal_position;

-- 6) Regras de valor e de mês.
-- Esperado: sales_goals_company_month_key (UNIQUE), sales_goals_month_first_day_check,
-- sales_goals_month_range_check e sales_goals_target_check (CHECK).
SELECT conname, pg_get_constraintdef(oid) AS definicao FROM pg_constraint
WHERE conrelid = 'public.sales_goals'::regclass AND contype IN ('c', 'u')
ORDER BY conname;

-- 7) Guarda (empresa, mês e criador não mudam).
-- Esperado: trg_sales_goals_guard (antes de UPDATE) e trg_sales_goals_updated_at.
SELECT tgname, pg_get_triggerdef(oid) AS definicao FROM pg_trigger
WHERE tgrelid = 'public.sales_goals'::regclass AND NOT tgisinternal
ORDER BY tgname;

-- 8) Funções: só quem está logado executa; não são SECURITY DEFINER.
-- Esperado: 2 linhas (sales_goal_progress, set_sales_goal), security_definer = false.
SELECT p.proname, p.prosecdef AS security_definer,
       has_function_privilege('anon', p.oid, 'EXECUTE') AS anon_executa,
       has_function_privilege('authenticated', p.oid, 'EXECUTE') AS authenticated_executa
FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public' AND p.proname IN ('sales_goal_progress', 'set_sales_goal')
ORDER BY p.proname;
-- Esperado (continuação): anon_executa = false e authenticated_executa = true nas duas.

-- 9) O realizado conta só receita paga (e a previsão fica à parte).
-- Esperado: 1 linha, com conta_paga = true, conta_receita = true e ignora_cancelado = true.
SELECT proname,
       prosrc LIKE '%e.status = ''paid''%' AS conta_paga,
       prosrc LIKE '%e.kind = ''income''%' AS conta_receita,
       prosrc NOT LIKE '%cancelled%' AS ignora_cancelado
FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public' AND proname = 'sales_goal_progress';

-- 10) Lançamentos e caixas não foram tocados.
-- Esperado: mesma contagem de antes da migração (compare com o que você anotou antes do backup).
SELECT 'financial_entries' AS tabela, count(*) FROM public.financial_entries
UNION ALL SELECT 'cash_registers', count(*) FROM public.cash_registers;
