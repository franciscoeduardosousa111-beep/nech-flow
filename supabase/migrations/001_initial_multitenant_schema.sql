-- ============================================================================
-- NECHLABS SMART BUSINESS — FASE 2
-- Migration 001: Multi-tenant PostgreSQL Schema (Supabase)
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Automatic updated_at trigger helper
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

-- 0. Platform Profiles (Global SuperAdmin NechLabs vs Standard Users)
CREATE TABLE IF NOT EXISTS public.platform_profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL DEFAULT '',
  global_role TEXT NOT NULL DEFAULT 'standard_user'
    CHECK (global_role IN ('superadmin_nech', 'standard_user')),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_platform_profiles_updated_at
  BEFORE UPDATE ON public.platform_profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 1. companies: Empresas cadastradas na plataforma NechLabs
CREATE TABLE IF NOT EXISTS public.companies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  niche TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active'
    CHECK (status IN ('active', 'inactive', 'suspended')),
  plan_tier TEXT NOT NULL DEFAULT 'starter'
    CHECK (plan_tier IN ('starter', 'pro', 'enterprise')),
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_companies_status ON public.companies(status);
CREATE TRIGGER trg_companies_updated_at
  BEFORE UPDATE ON public.companies
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 2. company_members: Usuários e papéis de acesso por empresa
-- Papéis: company_admin (Administrador), company_agent (Atendente), company_viewer (Visualizador)
CREATE TABLE IF NOT EXISTS public.company_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role TEXT NOT NULL DEFAULT 'company_agent'
    CHECK (role IN ('company_admin', 'company_agent', 'company_viewer')),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (company_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_company_members_user ON public.company_members(user_id);
CREATE INDEX IF NOT EXISTS idx_company_members_company ON public.company_members(company_id);
CREATE TRIGGER trg_company_members_updated_at
  BEFORE UPDATE ON public.company_members
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 3. agent_configs: Configurações e base de conhecimento dos atendentes por empresa
CREATE TABLE IF NOT EXISTS public.agent_configs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  agent_name TEXT NOT NULL DEFAULT 'Assistente Comercial',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  ai_model TEXT NOT NULL DEFAULT 'gemini-4-hydrogen',
  voice_tone TEXT NOT NULL DEFAULT 'Consultivo, acolhedor, empático e natural.',
  business_data JSONB NOT NULL DEFAULT '{}'::jsonb,
  fallback_message TEXT NOT NULL DEFAULT 'No momento estou operando em modo de contingência. Deseja falar com nossa equipe pelo WhatsApp?',
  version INTEGER NOT NULL DEFAULT 1,
  updated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (id, company_id)
);

CREATE INDEX IF NOT EXISTS idx_agent_configs_company ON public.agent_configs(company_id);
CREATE TRIGGER trg_agent_configs_updated_at
  BEFORE UPDATE ON public.agent_configs
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 4. contacts: Contatos e clientes finais isolados por empresa
CREATE TABLE IF NOT EXISTS public.contacts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  name TEXT NOT NULL DEFAULT 'Cliente',
  phone TEXT,
  email TEXT,
  external_id TEXT,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (id, company_id)
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_contacts_company_phone
  ON public.contacts(company_id, phone) WHERE phone IS NOT NULL AND phone <> '';
CREATE UNIQUE INDEX IF NOT EXISTS uq_contacts_company_external
  ON public.contacts(company_id, external_id) WHERE external_id IS NOT NULL AND external_id <> '';
CREATE INDEX IF NOT EXISTS idx_contacts_company ON public.contacts(company_id);
CREATE TRIGGER trg_contacts_updated_at
  BEFORE UPDATE ON public.contacts
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 5. channels: Canais de atendimento configurados por empresa (simulador, futuro WhatsApp, site)
CREATE TABLE IF NOT EXISTS public.channels (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  channel_type TEXT NOT NULL
    CHECK (channel_type IN ('simulator', 'whatsapp', 'web_widget', 'instagram', 'api')),
  is_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  external_identifier TEXT,
  allowed_origins TEXT[] NOT NULL DEFAULT '{}',
  config_public JSONB NOT NULL DEFAULT '{}'::jsonb,
  credentials_encrypted TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (id, company_id)
);

CREATE INDEX IF NOT EXISTS idx_channels_company ON public.channels(company_id);
CREATE UNIQUE INDEX IF NOT EXISTS uq_channels_type_ext_id
  ON public.channels(channel_type, external_identifier)
  WHERE external_identifier IS NOT NULL AND external_identifier <> '';
CREATE TRIGGER trg_channels_updated_at
  BEFORE UPDATE ON public.channels
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 6. conversations: Conversas individuais por empresa, contato e canal
CREATE TABLE IF NOT EXISTS public.conversations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  contact_id UUID NOT NULL,
  channel_id UUID,
  channel_type TEXT NOT NULL DEFAULT 'simulator'
    CHECK (channel_type IN ('simulator', 'whatsapp', 'web_widget', 'instagram', 'api')),
  attendance_mode TEXT NOT NULL DEFAULT 'bot'
    CHECK (attendance_mode IN ('bot', 'human', 'closed')),
  paused_until TIMESTAMPTZ,
  assigned_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  last_message_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (id, company_id),
  FOREIGN KEY (contact_id, company_id) REFERENCES public.contacts(id, company_id) ON DELETE CASCADE,
  FOREIGN KEY (channel_id, company_id) REFERENCES public.channels(id, company_id) ON DELETE SET NULL (channel_id)
);

CREATE INDEX IF NOT EXISTS idx_conversations_company_last ON public.conversations(company_id, last_message_at DESC);
CREATE INDEX IF NOT EXISTS idx_conversations_contact ON public.conversations(company_id, contact_id);
CREATE TRIGGER trg_conversations_updated_at
  BEFORE UPDATE ON public.conversations
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 7. messages: Mensagens individuais dentro de cada conversa
CREATE TABLE IF NOT EXISTS public.messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  conversation_id UUID NOT NULL,
  sender_type TEXT NOT NULL
    CHECK (sender_type IN ('contact', 'bot', 'human_agent', 'system')),
  sender_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  content TEXT NOT NULL,
  ai_analysis JSONB,
  ai_model_used TEXT,
  used_fallback BOOLEAN NOT NULL DEFAULT FALSE,
  fallback_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  FOREIGN KEY (conversation_id, company_id) REFERENCES public.conversations(id, company_id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_messages_conversation ON public.messages(company_id, conversation_id, created_at ASC);

-- 8. leads: Oportunidades comerciais vinculadas à empresa
CREATE TABLE IF NOT EXISTS public.leads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  contact_id UUID,
  conversation_id UUID,
  name TEXT NOT NULL,
  phone TEXT,
  email TEXT,
  product_interest TEXT,
  temperature TEXT NOT NULL DEFAULT 'FRIO'
    CHECK (temperature IN ('FRIO', 'MORNO', 'QUENTE', 'PRONTO')),
  intent TEXT NOT NULL DEFAULT 'CURIOSIDADE',
  need TEXT,
  budget TEXT,
  urgency TEXT,
  status TEXT NOT NULL DEFAULT 'em_atendimento'
    CHECK (status IN ('em_atendimento', 'ganho_fechado', 'encaminhado_humano', 'recuperacao')),
  estimated_value NUMERIC(12, 2),
  last_message TEXT,
  messages_total INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (id, company_id),
  FOREIGN KEY (contact_id, company_id) REFERENCES public.contacts(id, company_id) ON DELETE SET NULL (contact_id),
  FOREIGN KEY (conversation_id, company_id) REFERENCES public.conversations(id, company_id) ON DELETE SET NULL (conversation_id)
);

CREATE INDEX IF NOT EXISTS idx_leads_company_status ON public.leads(company_id, status, temperature);
CREATE TRIGGER trg_leads_updated_at
  BEFORE UPDATE ON public.leads
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 9. handovers: Registro de transferências para atendimento humano
CREATE TABLE IF NOT EXISTS public.handovers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  conversation_id UUID NOT NULL,
  lead_id UUID,
  assigned_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  reason TEXT NOT NULL,
  summary JSONB NOT NULL DEFAULT '{}'::jsonb,
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'in_progress', 'resolved')),
  resolved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  FOREIGN KEY (conversation_id, company_id) REFERENCES public.conversations(id, company_id) ON DELETE CASCADE,
  FOREIGN KEY (lead_id, company_id) REFERENCES public.leads(id, company_id) ON DELETE SET NULL (lead_id)
);

CREATE INDEX IF NOT EXISTS idx_handovers_company_status ON public.handovers(company_id, status, created_at DESC);
CREATE TRIGGER trg_handovers_updated_at
  BEFORE UPDATE ON public.handovers
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 10. webhook_configs: Configurações de webhooks por empresa
CREATE TABLE IF NOT EXISTS public.webhook_configs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  enabled BOOLEAN NOT NULL DEFAULT FALSE,
  url TEXT NOT NULL DEFAULT '',
  secret_token_encrypted TEXT,
  secret_token_hint TEXT,
  events JSONB NOT NULL DEFAULT '{"leadClosed": true, "leadQualified": true, "humanHandover": true}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (id, company_id),
  UNIQUE (company_id)
);

CREATE TRIGGER trg_webhook_configs_updated_at
  BEFORE UPDATE ON public.webhook_configs
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 11. webhook_logs: Registros de disparos de webhook por empresa
CREATE TABLE IF NOT EXISTS public.webhook_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  webhook_config_id UUID,
  event TEXT NOT NULL,
  target_url TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('success', 'error')),
  status_code INTEGER,
  duration_ms INTEGER NOT NULL DEFAULT 0,
  payload_summary TEXT,
  response_snippet TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  FOREIGN KEY (webhook_config_id, company_id) REFERENCES public.webhook_configs(id, company_id) ON DELETE SET NULL (webhook_config_id)
);

CREATE INDEX IF NOT EXISTS idx_webhook_logs_company_created ON public.webhook_logs(company_id, created_at DESC);

-- 12. system_logs: Registros técnicos da plataforma e por empresa (sem chaves/segredos)
CREATE TABLE IF NOT EXISTS public.system_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE,
  level TEXT NOT NULL DEFAULT 'info' CHECK (level IN ('info', 'warn', 'error')),
  source TEXT NOT NULL CHECK (source IN ('ai', 'webhook', 'auth', 'db', 'channel', 'system')),
  reason_code TEXT,
  message TEXT NOT NULL,
  details JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_system_logs_company_created ON public.system_logs(company_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_system_logs_level_created ON public.system_logs(level, created_at DESC);
