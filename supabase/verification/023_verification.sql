-- 023_verification.sql — rodar UMA consulta por vez.

-- 1) Constraints
SELECT conname, pg_get_constraintdef(oid) FROM pg_constraint
 WHERE conrelid = 'public.appointments'::regclass AND contype = 'c'
 ORDER BY conname;
-- Esperado: status com 'rescheduled'; time_order com "(all_day OR ends_at > starts_at)"

-- 2) Coluna all_day
SELECT column_name, data_type, is_nullable, column_default
  FROM information_schema.columns
 WHERE table_schema='public' AND table_name='appointments' AND column_name='all_day';
-- Esperado: all_day | boolean | NO | false

-- 3) Teste manual: all_day com ends_at = starts_at deve passar.
-- 4) Teste manual: all_day=false com ends_at = starts_at deve falhar.
-- 5) Teste manual: status='xyz' deve falhar.

-- 6) Estado atual
SELECT status, all_day, count(*) FROM public.appointments
 GROUP BY status, all_day ORDER BY status, all_day;