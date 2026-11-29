-- Conferência da migração 016 (somente leitura). Rode no SQL Editor do Supabase, uma
-- consulta por vez, e compare com o "Esperado". Nada aqui altera dados.

-- 1) As duas tabelas existem e o RLS está ligado e forçado.
-- Esperado: 2 linhas (cash_movements e cash_registers), rowsecurity = true, forcerowsecurity = true.
SELECT c.relname, c.relrowsecurity AS rowsecurity, c.relforcerowsecurity AS forcerowsecurity
FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public' AND c.relname IN ('cash_registers', 'cash_movements')
ORDER BY c.relname;

-- 2) Políticas.
-- Esperado: cash_movements_insert (INSERT), cash_movements_select (SELECT),
-- cash_registers_insert (INSERT), cash_registers_select (SELECT), cash_registers_update (UPDATE).
-- Não pode haver política de DELETE nem de UPDATE em cash_movements.
SELECT tablename, policyname, cmd FROM pg_policies
WHERE schemaname = 'public' AND tablename IN ('cash_registers', 'cash_movements')
ORDER BY tablename, policyname;

-- 3) Leitura só para administrador e atendente.
-- Esperado: 2 linhas, cada qual citando company_admin e company_agent e NÃO company_viewer.
SELECT policyname, qual FROM pg_policies
WHERE schemaname = 'public' AND tablename IN ('cash_registers', 'cash_movements') AND cmd = 'SELECT'
ORDER BY policyname;

-- 4) Permissões: anon sem nada; sem DELETE; movimentos só com SELECT e INSERT.
-- Esperado: nenhuma linha para anon.
--   cash_registers: INSERT, SELECT, UPDATE para authenticated e service_role.
--   cash_movements: INSERT, SELECT para authenticated e service_role.
SELECT table_name, grantee, privilege_type FROM information_schema.role_table_grants
WHERE table_schema = 'public' AND table_name IN ('cash_registers', 'cash_movements')
ORDER BY table_name, grantee, privilege_type;

-- 5) Colunas de cash_registers.
-- Esperado: 14 linhas; initial_cents, counted_cents, system_cents e difference_cents = bigint;
-- opened_at, closed_at, created_at e updated_at = timestamp with time zone.
SELECT column_name, data_type, is_nullable FROM information_schema.columns
WHERE table_schema = 'public' AND table_name = 'cash_registers' ORDER BY ordinal_position;

-- 6) Colunas de cash_movements.
-- Esperado: 8 linhas; amount_cents = bigint.
SELECT column_name, data_type, is_nullable FROM information_schema.columns
WHERE table_schema = 'public' AND table_name = 'cash_movements' ORDER BY ordinal_position;

-- 7) Restrições.
-- Esperado em cash_registers: _account_length_check, _closing_consistency_check, _counted_check,
-- _initial_check, _status_check, _pkey, duas chaves para auth.users (opened_by e closed_by),
-- a chave para companies e uma UNIQUE (id, company_id).
-- Esperado em cash_movements: _amount_check, _kind_check, _reason_length_check, _register_fk,
-- _pkey e a chave para companies.
SELECT conrelid::regclass AS tabela, conname, contype FROM pg_constraint
WHERE conrelid IN ('public.cash_registers'::regclass, 'public.cash_movements'::regclass)
ORDER BY conrelid::regclass::text, conname;

-- 8) Um caixa aberto por conta.
-- Esperado: 1 linha, ux_cash_registers_open_account, com UNIQUE, lower(account) e WHERE (status = 'open').
SELECT indexname, indexdef FROM pg_indexes
WHERE schemaname = 'public' AND tablename = 'cash_registers' AND indexname = 'ux_cash_registers_open_account';

-- 9) Ligação do lançamento ao caixa.
-- Esperado: 1 linha, cash_register_id, uuid, YES.
SELECT column_name, data_type, is_nullable FROM information_schema.columns
WHERE table_schema = 'public' AND table_name = 'financial_entries' AND column_name = 'cash_register_id';

-- 10) Restrições novas em financial_entries.
-- Esperado: 2 linhas: financial_entries_cash_register_check (c) e financial_entries_cash_register_fk (f).
SELECT conname, contype FROM pg_constraint
WHERE conrelid = 'public.financial_entries'::regclass AND conname LIKE 'financial_entries_cash_register%'
ORDER BY conname;

-- 11) Gatilhos.
-- Esperado: trg_cash_movements_guard (cash_movements), trg_cash_registers_guard e
-- trg_cash_registers_updated_at (cash_registers), trg_financial_entries_cash_guard (financial_entries).
SELECT c.relname AS tabela, t.tgname
FROM pg_trigger t JOIN pg_class c ON c.oid = t.tgrelid
WHERE NOT t.tgisinternal
  AND t.tgname IN ('trg_cash_movements_guard', 'trg_cash_registers_guard',
                   'trg_cash_registers_updated_at', 'trg_financial_entries_cash_guard')
ORDER BY c.relname, t.tgname;

-- 12) Funções (todas SECURITY INVOKER, ou seja, prosecdef = false) e sem acesso para anon.
-- Esperado: 7 linhas, todas com prosecdef = false.
SELECT p.proname, p.prosecdef
FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public'
  AND p.proname IN ('cash_register_balance', 'open_cash_register', 'add_cash_movement',
                    'close_cash_register', 'cash_registers_guard', 'cash_movements_guard',
                    'financial_entries_cash_guard')
ORDER BY p.proname;

-- 13) As funções de operação travam a linha do caixa.
-- Esperado: 2 linhas (add_cash_movement trava dentro da guarda, então só close_cash_register
-- e cash_movements_guard aparecem), ambas com trava = true.
SELECT p.proname, pg_get_functiondef(p.oid) ~ 'FOR\s+UPD' AS trava
FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public' AND p.proname IN ('close_cash_register', 'cash_movements_guard')
ORDER BY p.proname;

-- 14) Quem pode executar as funções de operação.
-- Esperado: nenhuma linha com grantee = PUBLIC ou anon; authenticated presente.
SELECT routine_name, grantee FROM information_schema.routine_privileges
WHERE routine_schema = 'public'
  AND routine_name IN ('open_cash_register', 'add_cash_movement', 'close_cash_register', 'cash_register_balance')
ORDER BY routine_name, grantee;

-- 15) As tabelas novas começam vazias e nenhum lançamento antigo foi ligado a caixa.
-- Esperado: 0, 0 e 0.
SELECT
  (SELECT count(*) FROM public.cash_registers) AS caixas,
  (SELECT count(*) FROM public.cash_movements) AS movimentos,
  (SELECT count(*) FROM public.financial_entries WHERE cash_register_id IS NOT NULL) AS lancamentos_ligados;
