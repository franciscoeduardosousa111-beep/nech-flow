-- 021_quotes_verification.sql — rodar UMA consulta por vez.

-- 1) Tabelas existem
SELECT table_name FROM information_schema.tables
 WHERE table_schema = 'public' AND table_name IN ('quotes','quote_items')
 ORDER BY table_name;
-- Esperado: quote_items, quotes (2 linhas)

-- 2) RLS ligado e forçado
SELECT relname, relrowsecurity, relforcerowsecurity
  FROM pg_class WHERE relname IN ('quotes','quote_items');
-- Esperado: ambos true/true

-- 3) Políticas
SELECT tablename, policyname, cmd FROM pg_policies
 WHERE tablename IN ('quotes','quote_items') ORDER BY tablename, policyname;
-- Esperado: 7 linhas (3 quotes + 4 quote_items)

-- 4) Gatilhos
SELECT event_object_table, trigger_name
  FROM information_schema.triggers
 WHERE event_object_table IN ('quotes','quote_items')
 ORDER BY event_object_table, trigger_name;
-- Esperado: 4 linhas (quotes: guard + touch; quote_items: guard + recalc)

-- 5) anon sem privilégio
SELECT grantee, privilege_type FROM information_schema.role_table_grants
 WHERE table_name IN ('quotes','quote_items') AND grantee = 'anon';
-- Esperado: 0 linhas

-- 6) Status inválido (deve falhar) — rodar manualmente com valor 'pago'
-- INSERT INTO public.quotes(company_id, customer_id, description, status)
-- VALUES ('<empresa>', '<cliente>', 'teste', 'pago');

-- 7) Item após aprovar (deve falhar) — criar orçamento, aprovar, tentar adicionar item

-- 8) Soma dos itens = total_cents
SELECT q.id, q.total_cents, COALESCE(SUM(i.quantity*i.unit_price_cents),0) AS soma
  FROM public.quotes q LEFT JOIN public.quote_items i ON i.quote_id=q.id
 GROUP BY q.id, q.total_cents
 HAVING q.total_cents <> COALESCE(SUM(i.quantity*i.unit_price_cents),0);
-- Esperado: 0 linhas