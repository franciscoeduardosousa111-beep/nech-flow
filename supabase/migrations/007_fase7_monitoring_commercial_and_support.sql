-- ============================================================================
-- NECHLABS SMART BUSINESS — FASE 7: MONITORAMENTO, GESTÃO E PREPARAÇÃO COMERCIAL
-- Migration 007: Planos comerciais, telemetria real de IA, registros
-- administrativos de pagamento e solicitações de suporte com RLS forçado.
-- ============================================================================

-- 1. Planos comerciais de referência (sem cobrança automática/gateway)
CREATE TABLE IF NOT EXISTS public.commercial_plans (
  id TEXT PRIMARY KEY CHECK (id IN ('starter', 'pro', 'enterprise')),
  display_name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  monthly_price_brl NUMERIC(10, 2) NOT NULL DEFAULT 0,
  monthly_ai_requests_limit INTEGER NOT NULL DEFAULT 1000 CHECK (monthly_ai_requests_limit >= 50),
  monthly_tokens_limit INTEGER NOT NULL DEFAULT 500000 CHECK (monthly_tokens_limit >= 10000),
  max_team_members INTEGER NOT NULL DEFAULT 3 CHECK (max_team_members >= 1),
  default_trial_days INTEGER NOT NULL DEFAULT 14 CHECK (default_trial_days BETWEEN 0 AND 90),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS trg_commercial_plans_updated_at ON public.commercial_plans;
CREATE TRIGGER trg_commercial_plans_updated_at
  BEFORE UPDATE ON public.commercial_plans
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

INSERT INTO public.commercial_plans (
  id, display_name, description, monthly_price_brl,
  monthly_ai_requests_limit, monthly_tokens_limit, max_team_members, default_trial_days
)
VALUES
  ('starter', 'Starter', 'Atendente inteligente + Widget de site + Inbox para pequenas operações.', 197.00, 1000, 500000, 3, 14),
  ('pro', 'Pro', 'Maior capacidade de atendimentos simultâneos, webhooks e equipe ampliada.', 497.00, 5000, 2500000, 10, 14),
  ('enterprise', 'Enterprise', 'Operação corporativa com limites estendidos e suporte prioritário NechLabs.', 997.00, 25000, 12000000, 50, 30)
ON CONFLICT (id) DO NOTHING;

-- 2. Extensão comercial e limites individuais por empresa
ALTER TABLE public.companies
  ADD COLUMN IF NOT EXISTS onboarding_status TEXT NOT NULL DEFAULT 'configuring'
    CHECK (onboarding_status IN ('setup_pending', 'configuring', 'live', 'paused')),
  ADD COLUMN IF NOT EXISTS subscription_status TEXT NOT NULL DEFAULT 'trial'
    CHECK (subscription_status IN ('trial', 'active', 'past_due', 'suspended', 'cancelled')),
  ADD COLUMN IF NOT EXISTS trial_ends_at TIMESTAMPTZ DEFAULT (NOW() + INTERVAL '14 days'),
  ADD COLUMN IF NOT EXISTS monthly_ai_requests_limit INTEGER NOT NULL DEFAULT 1000
    CHECK (monthly_ai_requests_limit >= 50),
  ADD COLUMN IF NOT EXISTS monthly_tokens_limit INTEGER NOT NULL DEFAULT 500000
    CHECK (monthly_tokens_limit >= 10000);

-- 3. Registro real de requisições e consumo de tokens de IA por empresa
CREATE TABLE IF NOT EXISTS public.ai_usage_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  conversation_id UUID,
  channel_type TEXT NOT NULL DEFAULT 'simulator'
    CHECK (channel_type IN ('simulator', 'web_widget', 'inbox', 'summary', 'other')),
  model_used TEXT,
  prompt_tokens INTEGER NOT NULL DEFAULT 0 CHECK (prompt_tokens >= 0),
  candidates_tokens INTEGER NOT NULL DEFAULT 0 CHECK (candidates_tokens >= 0),
  total_tokens INTEGER NOT NULL DEFAULT 0 CHECK (total_tokens >= 0),
  measurement_source TEXT NOT NULL DEFAULT 'estimated'
    CHECK (measurement_source IN ('api_measured', 'estimated')),
  estimated_cost_usd NUMERIC(12, 6) NOT NULL DEFAULT 0,
  used_fallback BOOLEAN NOT NULL DEFAULT FALSE,
  error_code TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  FOREIGN KEY (conversation_id, company_id)
    REFERENCES public.conversations(id, company_id) ON DELETE SET NULL (conversation_id)
);

CREATE INDEX IF NOT EXISTS idx_ai_usage_company_created
  ON public.ai_usage_events(company_id, created_at DESC);

-- 4. Registro administrativo manual de pagamentos (sem gateway financeiro)
CREATE TABLE IF NOT EXISTS public.payment_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  reference_month TEXT NOT NULL CHECK (reference_month ~ '^\d{4}-\d{2}$'),
  amount_brl NUMERIC(10, 2) NOT NULL CHECK (amount_brl >= 0),
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'paid', 'overdue', 'waived')),
  payment_method_note TEXT NOT NULL DEFAULT 'Combinado com NechLabs',
  paid_at TIMESTAMPTZ,
  notes TEXT NOT NULL DEFAULT '',
  recorded_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_payment_records_company_month
  ON public.payment_records(company_id, reference_month DESC);

DROP TRIGGER IF EXISTS trg_payment_records_updated_at ON public.payment_records;
CREATE TRIGGER trg_payment_records_updated_at
  BEFORE UPDATE ON public.payment_records
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 5. Chamados de ajuda / suporte enviados pelas empresas para a NechLabs
CREATE TABLE IF NOT EXISTS public.support_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  requested_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  subject TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'duvida'
    CHECK (category IN ('duvida', 'configuracao', 'erro_tecnico', 'ajuste_comercial')),
  message TEXT NOT NULL,
  priority TEXT NOT NULL DEFAULT 'normal'
    CHECK (priority IN ('normal', 'alta')),
  status TEXT NOT NULL DEFAULT 'open'
    CHECK (status IN ('open', 'in_progress', 'resolved')),
  admin_response TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_support_requests_company_created
  ON public.support_requests(company_id, created_at DESC);

DROP TRIGGER IF EXISTS trg_support_requests_updated_at ON public.support_requests;
CREATE TRIGGER trg_support_requests_updated_at
  BEFORE UPDATE ON public.support_requests
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 6. Habilitar e forçar RLS em todas as novas tabelas
ALTER TABLE public.commercial_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.commercial_plans FORCE ROW LEVEL SECURITY;

ALTER TABLE public.ai_usage_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_usage_events FORCE ROW LEVEL SECURITY;

ALTER TABLE public.payment_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_records FORCE ROW LEVEL SECURITY;

ALTER TABLE public.support_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.support_requests FORCE ROW LEVEL SECURITY;

-- Policies: commercial_plans (leitura para autenticados; alteração só SuperAdmin)
DROP POLICY IF EXISTS commercial_plans_select ON public.commercial_plans;
CREATE POLICY commercial_plans_select ON public.commercial_plans
  FOR SELECT TO authenticated
  USING (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS commercial_plans_write_superadmin ON public.commercial_plans;
CREATE POLICY commercial_plans_write_superadmin ON public.commercial_plans
  FOR ALL TO authenticated
  USING (public.is_nech_superadmin())
  WITH CHECK (public.is_nech_superadmin());

-- Policies: ai_usage_events (empresa lê apenas seus dados; gravação via servidor/SuperAdmin)
DROP POLICY IF EXISTS ai_usage_select ON public.ai_usage_events;
CREATE POLICY ai_usage_select ON public.ai_usage_events
  FOR SELECT TO authenticated
  USING (public.is_company_member(company_id));

DROP POLICY IF EXISTS ai_usage_insert_superadmin ON public.ai_usage_events;
CREATE POLICY ai_usage_insert_superadmin ON public.ai_usage_events
  FOR INSERT TO authenticated
  WITH CHECK (public.is_nech_superadmin());

-- Policies: payment_records (admin da empresa consulta apenas sua empresa; SuperAdmin gerencia)
DROP POLICY IF EXISTS payment_records_select ON public.payment_records;
CREATE POLICY payment_records_select ON public.payment_records
  FOR SELECT TO authenticated
  USING (public.has_company_role(company_id, ARRAY['company_admin']));

DROP POLICY IF EXISTS payment_records_write_superadmin ON public.payment_records;
CREATE POLICY payment_records_write_superadmin ON public.payment_records
  FOR ALL TO authenticated
  USING (public.is_nech_superadmin())
  WITH CHECK (public.is_nech_superadmin());

-- Policies: support_requests (membros da empresa abrem e acompanham apenas da própria empresa; SuperAdmin responde)
DROP POLICY IF EXISTS support_requests_select ON public.support_requests;
CREATE POLICY support_requests_select ON public.support_requests
  FOR SELECT TO authenticated
  USING (public.is_company_member(company_id));

DROP POLICY IF EXISTS support_requests_insert ON public.support_requests;
CREATE POLICY support_requests_insert ON public.support_requests
  FOR INSERT TO authenticated
  WITH CHECK (public.has_company_role(company_id, ARRAY['company_admin', 'company_agent']));

DROP POLICY IF EXISTS support_requests_update_superadmin ON public.support_requests;
CREATE POLICY support_requests_update_superadmin ON public.support_requests
  FOR UPDATE TO authenticated
  USING (public.is_nech_superadmin())
  WITH CHECK (public.is_nech_superadmin());
