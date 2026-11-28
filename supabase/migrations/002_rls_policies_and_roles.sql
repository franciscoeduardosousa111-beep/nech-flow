-- ============================================================================
-- NECHLABS SMART BUSINESS — FASE 2
-- Migration 002: Row Level Security (RLS) & Role-Based Isolation Policies
-- Roles:
--   - superadmin_nech (Global NechLabs platform administrator)
--   - company_admin   (Empresa administrator)
--   - company_agent   (Atendente da empresa)
--   - company_viewer  (Visualizador somente leitura)
-- ============================================================================

-- 1. Security-definer helper functions (avoid RLS recursion & search_path hijacking)
CREATE OR REPLACE FUNCTION public.is_nech_superadmin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, auth
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.platform_profiles p
    WHERE p.id = auth.uid()
      AND p.global_role = 'superadmin_nech'
      AND p.is_active = TRUE
  );
$$;

CREATE OR REPLACE FUNCTION public.is_company_member(target_company_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, auth
AS $$
  SELECT public.is_nech_superadmin()
    OR EXISTS (
      SELECT 1
      FROM public.company_members cm
      JOIN public.companies c ON c.id = cm.company_id
      WHERE cm.company_id = target_company_id
        AND cm.user_id = auth.uid()
        AND cm.is_active = TRUE
        AND c.status = 'active'
    );
$$;

CREATE OR REPLACE FUNCTION public.has_company_role(target_company_id UUID, allowed_roles TEXT[])
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, auth
AS $$
  SELECT public.is_nech_superadmin()
    OR EXISTS (
      SELECT 1
      FROM public.company_members cm
      JOIN public.companies c ON c.id = cm.company_id
      WHERE cm.company_id = target_company_id
        AND cm.user_id = auth.uid()
        AND cm.is_active = TRUE
        AND cm.role = ANY(allowed_roles)
        AND c.status = 'active'
    );
$$;

REVOKE ALL ON FUNCTION public.is_nech_superadmin() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.is_company_member(UUID) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.has_company_role(UUID, TEXT[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_nech_superadmin() TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_company_member(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.has_company_role(UUID, TEXT[]) TO authenticated;

-- 2. Enable & Force RLS on every table (default deny)
ALTER TABLE public.platform_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platform_profiles FORCE ROW LEVEL SECURITY;

ALTER TABLE public.companies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.companies FORCE ROW LEVEL SECURITY;

ALTER TABLE public.company_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.company_members FORCE ROW LEVEL SECURITY;

ALTER TABLE public.agent_configs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.agent_configs FORCE ROW LEVEL SECURITY;

ALTER TABLE public.contacts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contacts FORCE ROW LEVEL SECURITY;

ALTER TABLE public.channels ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.channels FORCE ROW LEVEL SECURITY;

ALTER TABLE public.conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conversations FORCE ROW LEVEL SECURITY;

ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages FORCE ROW LEVEL SECURITY;

ALTER TABLE public.leads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.leads FORCE ROW LEVEL SECURITY;

ALTER TABLE public.handovers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.handovers FORCE ROW LEVEL SECURITY;

ALTER TABLE public.webhook_configs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.webhook_configs FORCE ROW LEVEL SECURITY;

ALTER TABLE public.webhook_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.webhook_logs FORCE ROW LEVEL SECURITY;

ALTER TABLE public.system_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.system_logs FORCE ROW LEVEL SECURITY;

-- 3. Policies: platform_profiles
CREATE POLICY platform_profiles_select ON public.platform_profiles
  FOR SELECT TO authenticated
  USING (id = auth.uid() OR public.is_nech_superadmin());

CREATE POLICY platform_profiles_insert_superadmin ON public.platform_profiles
  FOR INSERT TO authenticated
  WITH CHECK (public.is_nech_superadmin());

CREATE POLICY platform_profiles_update_superadmin ON public.platform_profiles
  FOR UPDATE TO authenticated
  USING (public.is_nech_superadmin())
  WITH CHECK (public.is_nech_superadmin());

CREATE POLICY platform_profiles_delete_superadmin ON public.platform_profiles
  FOR DELETE TO authenticated
  USING (public.is_nech_superadmin());

-- 4. Policies: companies
CREATE POLICY companies_select ON public.companies
  FOR SELECT TO authenticated
  USING (public.is_company_member(id));

CREATE POLICY companies_insert_superadmin ON public.companies
  FOR INSERT TO authenticated
  WITH CHECK (public.is_nech_superadmin());

CREATE POLICY companies_update ON public.companies
  FOR UPDATE TO authenticated
  USING (public.has_company_role(id, ARRAY['company_admin']))
  WITH CHECK (public.has_company_role(id, ARRAY['company_admin']));

CREATE POLICY companies_delete_superadmin ON public.companies
  FOR DELETE TO authenticated
  USING (public.is_nech_superadmin());

-- 5. Policies: company_members
CREATE POLICY company_members_select ON public.company_members
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.has_company_role(company_id, ARRAY['company_admin']));

CREATE POLICY company_members_insert ON public.company_members
  FOR INSERT TO authenticated
  WITH CHECK (public.has_company_role(company_id, ARRAY['company_admin']));

CREATE POLICY company_members_update ON public.company_members
  FOR UPDATE TO authenticated
  USING (public.has_company_role(company_id, ARRAY['company_admin']))
  WITH CHECK (public.has_company_role(company_id, ARRAY['company_admin']));

CREATE POLICY company_members_delete ON public.company_members
  FOR DELETE TO authenticated
  USING (public.has_company_role(company_id, ARRAY['company_admin']));

-- 6. Policies: agent_configs (Admin edits, Agent/Viewer read)
CREATE POLICY agent_configs_select ON public.agent_configs
  FOR SELECT TO authenticated
  USING (public.is_company_member(company_id));

CREATE POLICY agent_configs_insert ON public.agent_configs
  FOR INSERT TO authenticated
  WITH CHECK (public.has_company_role(company_id, ARRAY['company_admin']));

CREATE POLICY agent_configs_update ON public.agent_configs
  FOR UPDATE TO authenticated
  USING (public.has_company_role(company_id, ARRAY['company_admin']))
  WITH CHECK (public.has_company_role(company_id, ARRAY['company_admin']));

CREATE POLICY agent_configs_delete ON public.agent_configs
  FOR DELETE TO authenticated
  USING (public.is_nech_superadmin());

-- 7. Policies: contacts (Admin & Agent read/write, Viewer read-only)
CREATE POLICY contacts_select ON public.contacts
  FOR SELECT TO authenticated
  USING (public.is_company_member(company_id));

CREATE POLICY contacts_insert ON public.contacts
  FOR INSERT TO authenticated
  WITH CHECK (public.has_company_role(company_id, ARRAY['company_admin', 'company_agent']));

CREATE POLICY contacts_update ON public.contacts
  FOR UPDATE TO authenticated
  USING (public.has_company_role(company_id, ARRAY['company_admin', 'company_agent']))
  WITH CHECK (public.has_company_role(company_id, ARRAY['company_admin', 'company_agent']));

CREATE POLICY contacts_delete ON public.contacts
  FOR DELETE TO authenticated
  USING (public.has_company_role(company_id, ARRAY['company_admin']));

-- 8. Policies: conversations
CREATE POLICY conversations_select ON public.conversations
  FOR SELECT TO authenticated
  USING (public.is_company_member(company_id));

CREATE POLICY conversations_insert ON public.conversations
  FOR INSERT TO authenticated
  WITH CHECK (public.has_company_role(company_id, ARRAY['company_admin', 'company_agent']));

CREATE POLICY conversations_update ON public.conversations
  FOR UPDATE TO authenticated
  USING (public.has_company_role(company_id, ARRAY['company_admin', 'company_agent']))
  WITH CHECK (public.has_company_role(company_id, ARRAY['company_admin', 'company_agent']));

CREATE POLICY conversations_delete ON public.conversations
  FOR DELETE TO authenticated
  USING (public.has_company_role(company_id, ARRAY['company_admin']));

-- 9. Policies: messages
CREATE POLICY messages_select ON public.messages
  FOR SELECT TO authenticated
  USING (public.is_company_member(company_id));

CREATE POLICY messages_insert ON public.messages
  FOR INSERT TO authenticated
  WITH CHECK (public.has_company_role(company_id, ARRAY['company_admin', 'company_agent']));

CREATE POLICY messages_delete ON public.messages
  FOR DELETE TO authenticated
  USING (public.is_nech_superadmin());

-- 10. Policies: leads
CREATE POLICY leads_select ON public.leads
  FOR SELECT TO authenticated
  USING (public.is_company_member(company_id));

CREATE POLICY leads_insert ON public.leads
  FOR INSERT TO authenticated
  WITH CHECK (public.has_company_role(company_id, ARRAY['company_admin', 'company_agent']));

CREATE POLICY leads_update ON public.leads
  FOR UPDATE TO authenticated
  USING (public.has_company_role(company_id, ARRAY['company_admin', 'company_agent']))
  WITH CHECK (public.has_company_role(company_id, ARRAY['company_admin', 'company_agent']));

CREATE POLICY leads_delete ON public.leads
  FOR DELETE TO authenticated
  USING (public.has_company_role(company_id, ARRAY['company_admin']));

-- 11. Policies: handovers
CREATE POLICY handovers_select ON public.handovers
  FOR SELECT TO authenticated
  USING (public.is_company_member(company_id));

CREATE POLICY handovers_insert ON public.handovers
  FOR INSERT TO authenticated
  WITH CHECK (public.has_company_role(company_id, ARRAY['company_admin', 'company_agent']));

CREATE POLICY handovers_update ON public.handovers
  FOR UPDATE TO authenticated
  USING (public.has_company_role(company_id, ARRAY['company_admin', 'company_agent']))
  WITH CHECK (public.has_company_role(company_id, ARRAY['company_admin', 'company_agent']));

-- 12. Policies: channels (Restricted to company_admin & superadmin_nech; credentials never exposed to viewers/agents)
CREATE POLICY channels_select ON public.channels
  FOR SELECT TO authenticated
  USING (public.has_company_role(company_id, ARRAY['company_admin']));

CREATE POLICY channels_insert ON public.channels
  FOR INSERT TO authenticated
  WITH CHECK (public.has_company_role(company_id, ARRAY['company_admin']));

CREATE POLICY channels_update ON public.channels
  FOR UPDATE TO authenticated
  USING (public.has_company_role(company_id, ARRAY['company_admin']))
  WITH CHECK (public.has_company_role(company_id, ARRAY['company_admin']));

CREATE POLICY channels_delete ON public.channels
  FOR DELETE TO authenticated
  USING (public.has_company_role(company_id, ARRAY['company_admin']));

-- 13. Policies: webhook_configs & webhook_logs (Admin only)
CREATE POLICY webhook_configs_select ON public.webhook_configs
  FOR SELECT TO authenticated
  USING (public.has_company_role(company_id, ARRAY['company_admin']));

CREATE POLICY webhook_configs_insert ON public.webhook_configs
  FOR INSERT TO authenticated
  WITH CHECK (public.has_company_role(company_id, ARRAY['company_admin']));

CREATE POLICY webhook_configs_update ON public.webhook_configs
  FOR UPDATE TO authenticated
  USING (public.has_company_role(company_id, ARRAY['company_admin']))
  WITH CHECK (public.has_company_role(company_id, ARRAY['company_admin']));

CREATE POLICY webhook_configs_delete ON public.webhook_configs
  FOR DELETE TO authenticated
  USING (public.has_company_role(company_id, ARRAY['company_admin']));

CREATE POLICY webhook_logs_select ON public.webhook_logs
  FOR SELECT TO authenticated
  USING (public.has_company_role(company_id, ARRAY['company_admin']));

CREATE POLICY webhook_logs_insert_superadmin ON public.webhook_logs
  FOR INSERT TO authenticated
  WITH CHECK (public.is_nech_superadmin());

-- 14. Policies: system_logs (Global logs only for SuperAdmin; company logs for company_admin)
CREATE POLICY system_logs_select ON public.system_logs
  FOR SELECT TO authenticated
  USING (
    public.is_nech_superadmin()
    OR (company_id IS NOT NULL AND public.has_company_role(company_id, ARRAY['company_admin']))
  );

CREATE POLICY system_logs_insert_superadmin ON public.system_logs
  FOR INSERT TO authenticated
  WITH CHECK (public.is_nech_superadmin());
