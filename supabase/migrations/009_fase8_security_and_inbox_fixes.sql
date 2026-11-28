-- ============================================================================
-- NECHLABS SMART BUSINESS — FASE 8: CORREÇÕES DE SEGURANÇA, VERSIONAMENTO E INBOX
-- Migration 009: Blindagem da policy companies_update contra escalonamento
-- comercial por company_admin e índice de versionamento de agent_configs.
-- OBS: Criar arquivo para aplicação controlada posterior; não executar aqui.
-- ============================================================================

-- 1. Substituir a política genérica companies_update por políticas explícitas
-- separando SuperAdmin NechLabs e Administrador da Empresa.
DROP POLICY IF EXISTS companies_update ON public.companies;
DROP POLICY IF EXISTS companies_update_superadmin ON public.companies;
DROP POLICY IF EXISTS companies_update_admin ON public.companies;

CREATE POLICY companies_update_superadmin ON public.companies
  FOR UPDATE TO authenticated
  USING (public.is_nech_superadmin())
  WITH CHECK (public.is_nech_superadmin());

CREATE POLICY companies_update_admin ON public.companies
  FOR UPDATE TO authenticated
  USING (public.has_company_role(id, ARRAY['company_admin']))
  WITH CHECK (public.has_company_role(id, ARRAY['company_admin']));

-- 2. Trigger de defesa em profundidade na tabela public.companies:
-- Mesmo com permissão de UPDATE em name, niche e lgpd_retention_days para
-- company_admin, bloqueia qualquer alteração direta de plano, status,
-- onboarding, assinatura ou limites mensais por quem não for SuperAdmin.
CREATE OR REPLACE FUNCTION public.prevent_company_commercial_tampering()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
BEGIN
  IF current_setting('role', true) = 'service_role' THEN
    RETURN NEW;
  END IF;

  IF public.is_nech_superadmin() THEN
    RETURN NEW;
  END IF;

  IF (
    NEW.id IS DISTINCT FROM OLD.id OR
    NEW.slug IS DISTINCT FROM OLD.slug OR
    NEW.status IS DISTINCT FROM OLD.status OR
    NEW.plan_tier IS DISTINCT FROM OLD.plan_tier OR
    NEW.onboarding_status IS DISTINCT FROM OLD.onboarding_status OR
    NEW.subscription_status IS DISTINCT FROM OLD.subscription_status OR
    NEW.trial_ends_at IS DISTINCT FROM OLD.trial_ends_at OR
    NEW.monthly_ai_requests_limit IS DISTINCT FROM OLD.monthly_ai_requests_limit OR
    NEW.monthly_tokens_limit IS DISTINCT FROM OLD.monthly_tokens_limit OR
    NEW.created_by IS DISTINCT FROM OLD.created_by
  ) THEN
    RAISE EXCEPTION 'Somente SuperAdmin NechLabs pode alterar plano, status ou limites comerciais da empresa.';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_company_commercial_fields ON public.companies;
CREATE TRIGGER trg_guard_company_commercial_fields
  BEFORE UPDATE ON public.companies
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_company_commercial_tampering();

-- 3. Índice para leitura rápida da versão ativa mais recente de agent_configs
CREATE INDEX IF NOT EXISTS idx_agent_configs_company_active_version
  ON public.agent_configs(company_id, is_active, version DESC, created_at DESC);
