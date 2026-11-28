-- ============================================================================
-- 011 — F1: vertical (segmento) e dados cadastrais da empresa
--
-- Acrescenta em public.companies:
--   vertical          segmento do negócio (10 chaves fixas), padrão 'servicos'
--   display_name      nome usado nas comunicações (opcional)
--   document          CNPJ/CPF informado pela empresa (opcional, texto livre curto)
--   responsible_name  nome do responsável (opcional)
--   opening_time      horário de abertura (opcional)
--   closing_time      horário de fechamento (opcional)
--   timezone          fuso IANA, padrão 'America/Sao_Paulo'
--
-- Idempotente: pode ser executada mais de uma vez. O preenchimento inicial da
-- coluna `vertical` (a partir de `niche`) só acontece na execução em que a
-- coluna é criada, para nunca sobrescrever uma escolha feita depois pelo
-- administrador.
--
-- Sem políticas RLS novas: a política companies_update_admin (migração 009) já
-- permite que company_admin atualize a própria empresa, e o gatilho
-- prevent_company_commercial_tampering só bloqueia campos comerciais (plano,
-- status, limites), que não são tocados aqui. Colunas novas herdam os grants de
-- tabela da migração 010. A regra "somente company_admin altera" também é
-- imposta na rota do servidor (assertCompanyScope).
-- ============================================================================

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'companies'
      AND column_name = 'vertical'
  ) THEN
    ALTER TABLE public.companies
      ADD COLUMN vertical TEXT NOT NULL DEFAULT 'servicos';

    -- Preenchimento inicial a partir do texto livre de `niche`.
    -- Ordem importa: o primeiro WHEN que casar vence.
    UPDATE public.companies
    SET vertical = CASE
      WHEN niche ~* 'odont|dentist|dent[aá]ri' THEN 'odontologia'
      WHEN niche ~* 'veterin'                  THEN 'veterinaria'
      WHEN niche ~* 'fisioter'                 THEN 'fisioterapia'
      WHEN niche ~* 'psicolog'                 THEN 'psicologia'
      WHEN niche ~* 'm[eé]dic'                 THEN 'medicina'
      WHEN niche ~* 'est[eé]tic|beleza|barbear|sal[aã]o|cabelei' THEN 'estetica'
      WHEN niche ~* 'padar|confeit'            THEN 'padaria'
      WHEN niche ~* 'restaur|delivery|lanchon|pizz' THEN 'restaurante'
      WHEN niche ~* 'loja|roupa|varejo|boutique'    THEN 'loja'
      ELSE 'servicos'
    END;
  END IF;
END
$$;

ALTER TABLE public.companies
  ADD COLUMN IF NOT EXISTS display_name TEXT,
  ADD COLUMN IF NOT EXISTS document TEXT,
  ADD COLUMN IF NOT EXISTS responsible_name TEXT,
  ADD COLUMN IF NOT EXISTS opening_time TIME,
  ADD COLUMN IF NOT EXISTS closing_time TIME,
  ADD COLUMN IF NOT EXISTS timezone TEXT NOT NULL DEFAULT 'America/Sao_Paulo';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'companies_vertical_check'
      AND conrelid = 'public.companies'::regclass
  ) THEN
    ALTER TABLE public.companies
      ADD CONSTRAINT companies_vertical_check
      CHECK (vertical IN (
        'odontologia', 'medicina', 'veterinaria', 'fisioterapia', 'psicologia',
        'estetica', 'restaurante', 'padaria', 'loja', 'servicos'
      ));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'companies_business_hours_check'
      AND conrelid = 'public.companies'::regclass
  ) THEN
    ALTER TABLE public.companies
      ADD CONSTRAINT companies_business_hours_check
      CHECK (
        opening_time IS NULL
        OR closing_time IS NULL
        OR opening_time < closing_time
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'companies_settings_text_length_check'
      AND conrelid = 'public.companies'::regclass
  ) THEN
    ALTER TABLE public.companies
      ADD CONSTRAINT companies_settings_text_length_check
      CHECK (
        (display_name IS NULL OR char_length(display_name) <= 120)
        AND (document IS NULL OR char_length(document) <= 32)
        AND (responsible_name IS NULL OR char_length(responsible_name) <= 120)
        AND char_length(timezone) <= 64
      );
  END IF;
END
$$;

-- Conferência manual depois de aplicar (rode no SQL Editor do Supabase):
--   SELECT vertical, count(*) FROM public.companies GROUP BY vertical ORDER BY 2 DESC;
--   SELECT id, name, niche, vertical FROM public.companies ORDER BY created_at;
