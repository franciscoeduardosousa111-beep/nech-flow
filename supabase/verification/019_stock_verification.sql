-- Conferência da migração 019 (somente leitura). Rode no SQL Editor do Supabase, uma
-- consulta por vez, e compare com o "Esperado". Nada aqui altera dados.

-- 1) As duas tabelas existem e o RLS está ligado e forçado.
-- Esperado: 2 linhas (stock_items e stock_movements), rowsecurity = true, forcerowsecurity = true.
SELECT c.relname, c.relrowsecurity AS rowsecurity, c.relforcerowsecurity AS forcerowsecurity
FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public' AND c.relname IN ('stock_items', 'stock_movements')
ORDER BY c.relname;

-- 2) Políticas.
-- Esperado: stock_items_insert (INSERT), stock_items_select (SELECT), stock_items_update (UPDATE),
-- stock_movements_insert (INSERT) e stock_movements_select (SELECT).
-- Não pode haver política de DELETE nem de UPDATE em stock_movements.
SELECT tablename, policyname, cmd FROM pg_policies
WHERE schemaname = 'public' AND tablename IN ('stock_items', 'stock_movements')
ORDER BY tablename, policyname;

-- 3) Quem lê e quem escreve.
-- Esperado: select das duas tabelas cita company_admin e company_agent e NÃO company_viewer;
-- stock_items_insert e stock_items_update citam só company_admin;
-- stock_movements_insert cita company_admin e company_agent e created_by = auth.uid().
SELECT tablename, policyname, qual, with_check FROM pg_policies
WHERE schemaname = 'public' AND tablename IN ('stock_items', 'stock_movements')
ORDER BY tablename, policyname;

-- 4) Permissões: anon sem nada, sem DELETE e sem UPDATE nos movimentos.
-- Esperado: stock_items = INSERT, SELECT e UPDATE para authenticated e service_role;
-- stock_movements = INSERT e SELECT para authenticated e service_role. Nenhuma linha para anon.
SELECT table_name, grantee, privilege_type FROM information_schema.role_table_grants
WHERE table_schema = 'public' AND table_name IN ('stock_items', 'stock_movements')
ORDER BY table_name, grantee, privilege_type;

-- 5) Colunas.
-- Esperado: stock_items com 8 colunas (id, company_id, name, unit, is_active, created_by, created_at, updated_at);
-- stock_movements com 8 colunas (id, company_id, item_id, kind, quantity, reason, created_by, created_at);
-- quantity = bigint.
SELECT table_name, column_name, data_type, is_nullable FROM information_schema.columns
WHERE table_schema = 'public' AND table_name IN ('stock_items', 'stock_movements')
ORDER BY table_name, ordinal_position;

-- 6) Regras de valor.
-- Esperado: stock_items_name_length_check, stock_items_name_trim_check, stock_items_unit_check
-- (un, cx, pct, par, g, ml), stock_movements_kind_check (in, out),
-- stock_movements_quantity_check (1 a 1000000000), stock_movements_reason_check,
-- além das chaves únicas e da chave estrangeira stock_movements_item_fkey.
SELECT conrelid::regclass AS tabela, conname, pg_get_constraintdef(oid) AS definicao FROM pg_constraint
WHERE conrelid IN ('public.stock_items'::regclass, 'public.stock_movements'::regclass)
  AND contype IN ('c', 'u', 'f')
ORDER BY conrelid::regclass::text, conname;

-- 7) Travas (triggers).
-- Esperado: trg_stock_items_guard, trg_stock_items_updated_at, trg_stock_movements_guard
-- e trg_stock_movements_no_update, todos BEFORE.
SELECT event_object_table AS tabela, trigger_name, action_timing, event_manipulation
FROM information_schema.triggers
WHERE event_object_schema = 'public' AND event_object_table IN ('stock_items', 'stock_movements')
ORDER BY event_object_table, trigger_name;

-- 8) Função do saldo.
-- Esperado: 1 linha (stock_balances), security_definer = false (roda com a permissão de quem chama).
SELECT p.proname, p.prosecdef AS security_definer, pg_get_function_identity_arguments(p.oid) AS argumentos
FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public' AND p.proname = 'stock_balances';

-- 9) Quem pode chamar a função do saldo.
-- Esperado: authenticated com EXECUTE; nenhuma linha para anon nem PUBLIC.
SELECT grantee, privilege_type FROM information_schema.routine_privileges
WHERE routine_schema = 'public' AND routine_name = 'stock_balances'
ORDER BY grantee;

-- 10) Integridade dos dados: nenhum produto com saldo negativo.
-- Esperado: 0 linhas (e, depois de usar o Estoque, continua 0 linhas).
SELECT i.company_id, i.id AS item_id,
       SUM(CASE WHEN m.kind = 'in' THEN m.quantity ELSE -m.quantity END) AS saldo
FROM public.stock_items i
JOIN public.stock_movements m ON m.item_id = i.id AND m.company_id = i.company_id
GROUP BY i.company_id, i.id
HAVING SUM(CASE WHEN m.kind = 'in' THEN m.quantity ELSE -m.quantity END) < 0;
