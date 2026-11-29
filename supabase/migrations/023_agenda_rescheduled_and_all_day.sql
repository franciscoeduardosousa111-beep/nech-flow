-- 023_agenda_rescheduled_and_all_day.sql
-- Adiciona status 'rescheduled' e coluna 'all_day' em public.appointments.
-- Idempotente. Defensiva: descobre o nome das constraints pelo conteúdo.

BEGIN;

-- 1) Status: derruba o CHECK atual e recria com 'rescheduled'
DO $$
DECLARE r RECORD;
BEGIN
  FOR r IN
    SELECT conname, pg_get_constraintdef(oid) AS def
    FROM pg_constraint
    WHERE conrelid = 'public.appointments'::regclass AND contype = 'c'
  LOOP
    IF r.def ILIKE '%status%' THEN
      EXECUTE format('ALTER TABLE public.appointments DROP CONSTRAINT %I', r.conname);
    END IF;
  END LOOP;
END $$;

ALTER TABLE public.appointments
  ADD CONSTRAINT appointments_status_check
  CHECK (status IN ('scheduled','confirmed','completed','no_show','cancelled','rescheduled'));

-- 2) Coluna all_day (idempotente)
ALTER TABLE public.appointments
  ADD COLUMN IF NOT EXISTS all_day BOOLEAN NOT NULL DEFAULT false;

-- 3) Tempo: normal exige ends_at > starts_at; all_day permite ends_at >= starts_at
DO $$
DECLARE r RECORD;
BEGIN
  FOR r IN
    SELECT conname, pg_get_constraintdef(oid) AS def
    FROM pg_constraint
    WHERE conrelid = 'public.appointments'::regclass AND contype = 'c'
  LOOP
    IF r.def ILIKE '%ends_at%' AND r.def ILIKE '%starts_at%' THEN
      EXECUTE format('ALTER TABLE public.appointments DROP CONSTRAINT %I', r.conname);
    END IF;
  END LOOP;
END $$;

ALTER TABLE public.appointments
  ADD CONSTRAINT appointments_time_order_check
  CHECK (all_day OR ends_at > starts_at);

COMMIT;