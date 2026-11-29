-- Conferência da migração 020 (somente leitura). Rode no SQL Editor do Supabase, uma
-- consulta por vez, e compare com o "Esperado". Nada aqui altera dados.

-- 1) As três tabelas existem e o RLS está ligado e forçado.
-- Esperado: 3 linhas (catalog_item_prices, catalog_items e price_tables),
-- rowsecurity = true e forcerowsecurity = true nas três.
SELECT c.relname, c.relrowsecurity AS rowsecurity, c.relforcerowsecurity AS forcerowsecurity
FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public' AND c.relname IN ('catalog_items', 'price_tables', 'catalog_item_prices')
ORDER BY c.relname;

-- 2) Políticas.
-- Esperado: catalog_items e price_tables com _insert, _select e _update (nenhuma de DELETE);
-- catalog_item_prices com _delete, _insert, _select e _update.
SELECT tablename, policyname, cmd FROM pg_policies
WHERE schemaname = 'public' AND tablename IN ('catalog_items', 'price_tables', 'catalog_item_prices')
ORDER BY tablename, policyname;

-- 3) Quem lê e quem escreve.
-- Esperado: todos os _select citam company_admin e company_agent e NÃO company_viewer;
-- todos os _insert, _update e _delete citam só company_admin.
SELECT tablename, policyname, qual, with_check FROM pg_policies
WHERE schemaname = 'public' AND tablename IN ('catalog_items', 'price_tables', 'catalog_item_prices')
ORDER BY tablename, policyname;

-- 4) Permissões: anon sem nada.
-- Esperado: catalog_items e price_tables = INSERT, SELECT e UPDATE para authenticated e service_role;
-- catalog_item_prices = DELETE, INSERT, SELECT e UPDATE para authenticated e service_role.
-- Nenhuma linha para anon.
SELECT table_name, grantee, privilege_type FROM information_schema.role_table_grants
WHERE table_schema = 'public' AND table_name IN ('catalog_items', 'price_tables', 'catalog_item_prices')
ORDER BY table_name, grantee, privilege_type;

-- 5) A coluna nova em contacts existe e está vazia para todos.
-- Esperado: 1 linha (price_table_id, uuid, YES) na primeira consulta; total_com_tabela = 0 na segunda.
SELECT column_name, data_type, is_nullable FROM information_schema.columns
WHERE table_schema = 'public' AND table_name = 'contacts' AND column_name = 'price_table_id';

SELECT count(*) AS total_com_tabela FROM public.contacts WHERE price_table_id IS NOT NULL;

-- 6) As chaves compostas (item e tabela da mesma empresa).
-- Esperado: 3 linhas: catalog_item_prices_item_fk, catalog_item_prices_table_fk e contacts_price_table_fk.
SELECT conname, conrelid::regclass AS tabela FROM pg_constraint
WHERE conname IN ('catalog_item_prices_item_fk', 'catalog_item_prices_table_fk', 'contacts_price_table_fk')
ORDER BY conname;

-- 7) Os gatilhos de guarda.
-- Esperado: trg_catalog_item_prices_guard, trg_catalog_items_guard e trg_price_tables_guard.
SELECT tgname, tgrelid::regclass AS tabela FROM pg_trigger
WHERE tgname IN ('trg_catalog_items_guard', 'trg_price_tables_guard', 'trg_catalog_item_prices_guard')
  AND NOT tgisinternal
ORDER BY tgname;

-- 8) As três tabelas novas começam vazias.
-- Esperado: 1 linha com itens = 0, tabelas = 0 e precos = 0 (logo após a migração).
SELECT (SELECT count(*) FROM public.catalog_items) AS itens,
       (SELECT count(*) FROM public.price_tables) AS tabelas,
       (SELECT count(*) FROM public.catalog_item_prices) AS precos;
