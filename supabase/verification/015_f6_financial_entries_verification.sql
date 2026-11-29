-- Conferência da migração 015 (somente leitura). Rode no SQL Editor do Supabase, uma
-- consulta por vez, e compare com o "Esperado". Nada aqui altera dados.

-- 1) A tabela existe e o RLS está ligado e forçado.
-- Esperado: 1 linha, rowsecurity = true, forcerowsecurity = true.
SELECT c.relname, c.relrowsecurity AS rowsecurity, c.relforcerowsecurity AS forcerowsecurity
FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public' AND c.relname = 'financial_entries';

-- 2) Quatro políticas.
-- Esperado: financial_entries_delete (DELETE), _insert (INSERT), _select (SELECT), _update (UPDATE).
SELECT policyname, cmd FROM pg_policies
WHERE schemaname = 'public' AND tablename = 'financial_entries' ORDER BY policyname;

-- 3) Leitura só para administrador e atendente (a política de SELECT não pode citar company_viewer).
-- Esperado: 1 linha, qual contendo company_admin e company_agent e NÃO company_viewer.
SELECT qual FROM pg_policies
WHERE schemaname = 'public' AND tablename = 'financial_entries' AND policyname = 'financial_entries_select';

-- 4) Permissões: anon sem nada; authenticated com os quatro comandos.
-- Esperado: nenhuma linha para anon; DELETE, INSERT, SELECT, UPDATE para authenticated e service_role.
SELECT grantee, privilege_type FROM information_schema.role_table_grants
WHERE table_schema = 'public' AND table_name = 'financial_entries'
ORDER BY grantee, privilege_type;

-- 5) Colunas.
-- Esperado: 15 linhas; amount_cents = bigint; due_date e paid_at = date.
SELECT column_name, data_type, is_nullable FROM information_schema.columns
WHERE table_schema = 'public' AND table_name = 'financial_entries' ORDER BY ordinal_position;

-- 6) Restrições (valor positivo, pago exige data, meios de pagamento, tamanhos, chave do cliente).
-- Esperado: financial_entries_amount_check, _category_length_check, _contact_fk, _description_length_check,
-- _kind_check, _method_check, _notes_length_check, _paid_consistency_check, _pkey, _status_check e uma UNIQUE (id, company_id).
SELECT conname, contype FROM pg_constraint
WHERE conrelid = 'public.financial_entries'::regclass ORDER BY conname;

-- 7) A função de anonimização foi atualizada.
-- Esperado: true.
SELECT position('financial_entries' IN pg_get_functiondef('public.anonymize_contact_lgpd(uuid,uuid,text)'::regprocedure)) > 0 AS limpa_financeiro;

-- 8) A tabela começa vazia.
-- Esperado: 0.
SELECT count(*) FROM public.financial_entries;
