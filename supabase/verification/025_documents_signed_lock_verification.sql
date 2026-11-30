SELECT trigger_name, event_manipulation FROM information_schema.triggers
 WHERE event_object_table = 'documents' AND trigger_name = 'documents_guard';
-- Esperado: 1 linha (UPDATE)