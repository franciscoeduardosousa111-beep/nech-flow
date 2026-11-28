-- ============================================================================
-- NECHLABS SMART BUSINESS — FASE 6: CANAL WIDGET DE SITE
-- Migration 006: Índices e garantias para canal web_widget e Inbox integrado
-- ============================================================================

-- 1. Garante no máximo 1 canal web_widget canônico por empresa
CREATE UNIQUE INDEX IF NOT EXISTS uq_channels_company_web_widget
  ON public.channels(company_id)
  WHERE channel_type = 'web_widget';

-- 2. Índice composto para lookup rápido pelo identificador público do widget
CREATE INDEX IF NOT EXISTS idx_channels_web_widget_lookup
  ON public.channels(external_identifier, is_enabled)
  WHERE channel_type = 'web_widget';

-- 3. Índice para filtrar conversas por canal dentro do Inbox da empresa
CREATE INDEX IF NOT EXISTS idx_conversations_company_channel
  ON public.conversations(company_id, channel_type, last_message_at DESC);

-- 4. Garante que config_public de web_widget nunca armazene campos proibidos
ALTER TABLE public.channels
  DROP CONSTRAINT IF EXISTS chk_channels_no_raw_secrets_in_public;

ALTER TABLE public.channels
  ADD CONSTRAINT chk_channels_no_raw_secrets_in_public
  CHECK (
    NOT (config_public ? 'secretToken')
    AND NOT (config_public ? 'apiKey')
    AND NOT (config_public ? 'serviceRoleKey')
  );
