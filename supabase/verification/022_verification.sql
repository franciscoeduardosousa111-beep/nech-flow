-- 022_verification.sql — rodar UMA consulta por vez.

-- 1) Tabelas existem
SELECT table_name FROM information_schema.tables
 WHERE table_schema='public'
   AND table_name IN ('questionnaire_templates','questionnaires','documents')
 ORDER BY table_name;
-- Esperado: 3 linhas

-- 2) RLS ligado e forçado
SELECT relname, relrowsecurity, relforcerowsecurity FROM pg_class
 WHERE relname IN ('questionnaire_templates','questionnaires','documents');
-- Esperado: ambos true/true em cada

-- 3) Políticas
SELECT tablename, policyname, cmd FROM pg_policies
 WHERE tablename IN ('questionnaire_templates','questionnaires','documents')
 ORDER BY tablename, policyname;
-- Esperado: 4 + 3 + 3 = 10 linhas

-- 4) Gatilhos de updated_at
SELECT event_object_table, trigger_name FROM information_schema.triggers
 WHERE event_object_table IN ('questionnaire_templates','questionnaires','documents')
 ORDER BY event_object_table, trigger_name;
-- Esperado: 3 triggers de touch + 1 guard em questionnaires = 4

-- 5) anon sem privilégio
SELECT grantee, privilege_type FROM information_schema.role_table_grants
 WHERE table_name IN ('questionnaire_templates','questionnaires','documents') AND grantee='anon';
-- Esperado: 0 linhas

-- 6) Teste: questionário finalizado não pode ser editado (rodar manualmente)
--    Criar questionnaire com status='finalized', tentar UPDATE answers → deve falhar.

-- 7) Teste: só um is_default por empresa
--    Criar 2 templates com is_default=true na mesma empresa → deve falhar.

-- 8) Constraint de tipo de documento
SELECT constraint_name, check_clause FROM information_schema.check_constraints
 WHERE constraint_name LIKE 'documents_type_check';
-- Esperado: 1 linha com o CHECK de 4 tipos