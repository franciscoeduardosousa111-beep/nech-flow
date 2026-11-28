-- ============================================================================
-- NECHLABS SMART BUSINESS — FASE 4 & FASE 5
-- Migration 004: LGPD Retention/Anonymization, Privilege Guards & Inbox Schema
-- ============================================================================

-- 1. LGPD retention policy per company
ALTER TABLE public.companies
  ADD COLUMN IF NOT EXISTS lgpd_retention_days INTEGER NOT NULL DEFAULT 365
    CHECK (lgpd_retention_days BETWEEN 30 AND 3650);

-- 2. Extend conversations for Phase 5 Inbox & AI/Human Attendance Control
ALTER TABLE public.conversations
  ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'open'
    CHECK (status IN ('open', 'waiting_human', 'in_human_care', 'resolved')),
  ADD COLUMN IF NOT EXISTS last_message_preview TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS last_sender_type TEXT NOT NULL DEFAULT 'contact'
    CHECK (last_sender_type IN ('contact', 'bot', 'human_agent', 'system')),
  ADD COLUMN IF NOT EXISTS ai_paused_reason TEXT,
  ADD COLUMN IF NOT EXISTS handover_requested_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_conversations_company_status
  ON public.conversations(company_id, status, last_message_at DESC);

-- 3. CRM Notes & Important Change History linked to Conversation & Lead
CREATE TABLE IF NOT EXISTS public.conversation_crm_notes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  conversation_id UUID NOT NULL,
  lead_id UUID,
  author_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  note_type TEXT NOT NULL DEFAULT 'note'
    CHECK (note_type IN ('note', 'mode_change', 'status_change', 'lead_update')),
  content TEXT NOT NULL,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  FOREIGN KEY (conversation_id, company_id)
    REFERENCES public.conversations(id, company_id) ON DELETE CASCADE,
  FOREIGN KEY (lead_id, company_id)
    REFERENCES public.leads(id, company_id) ON DELETE SET NULL (lead_id)
);

CREATE INDEX IF NOT EXISTS idx_crm_notes_company_conv
  ON public.conversation_crm_notes(company_id, conversation_id, created_at DESC);

-- 4. LGPD Erasure & Retention Audit Log (no customer PII stored)
CREATE TABLE IF NOT EXISTS public.lgpd_erasure_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  requested_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  target_type TEXT NOT NULL CHECK (target_type IN ('contact', 'conversation', 'retention_purge')),
  target_id UUID,
  reason TEXT NOT NULL DEFAULT 'Solicitação LGPD',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_lgpd_logs_company_created
  ON public.lgpd_erasure_logs(company_id, created_at DESC);

-- 5. Enable & Force RLS on new tables
ALTER TABLE public.conversation_crm_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conversation_crm_notes FORCE ROW LEVEL SECURITY;

ALTER TABLE public.lgpd_erasure_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lgpd_erasure_logs FORCE ROW LEVEL SECURITY;

-- Policies for conversation_crm_notes
DROP POLICY IF EXISTS crm_notes_select ON public.conversation_crm_notes;
CREATE POLICY crm_notes_select ON public.conversation_crm_notes
  FOR SELECT TO authenticated
  USING (public.is_company_member(company_id));

DROP POLICY IF EXISTS crm_notes_insert ON public.conversation_crm_notes;
CREATE POLICY crm_notes_insert ON public.conversation_crm_notes
  FOR INSERT TO authenticated
  WITH CHECK (public.has_company_role(company_id, ARRAY['company_admin', 'company_agent']));

DROP POLICY IF EXISTS crm_notes_delete ON public.conversation_crm_notes;
CREATE POLICY crm_notes_delete ON public.conversation_crm_notes
  FOR DELETE TO authenticated
  USING (public.has_company_role(company_id, ARRAY['company_admin']));

-- Policies for lgpd_erasure_logs (company_admin & superadmin_nech only)
DROP POLICY IF EXISTS lgpd_logs_select ON public.lgpd_erasure_logs;
CREATE POLICY lgpd_logs_select ON public.lgpd_erasure_logs
  FOR SELECT TO authenticated
  USING (public.has_company_role(company_id, ARRAY['company_admin']));

DROP POLICY IF EXISTS lgpd_logs_insert ON public.lgpd_erasure_logs;
CREATE POLICY lgpd_logs_insert ON public.lgpd_erasure_logs
  FOR INSERT TO authenticated
  WITH CHECK (public.has_company_role(company_id, ARRAY['company_admin']));

-- 6. Privilege Escalation Defense Trigger:
-- Allows standard_user onboarding (global_role = 'standard_user', is_active = TRUE)
-- and controlled non-JWT administrative/auth bootstrap, while blocking any
-- unauthorized promotion to superadmin_nech or tampering with global_role/is_active.
CREATE OR REPLACE FUNCTION public.prevent_platform_role_escalation()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_effective_role TEXT;
  v_jwt_claims TEXT;
BEGIN
  v_effective_role := COALESCE(NULLIF(current_setting('role', true), ''), current_user);
  v_jwt_claims := NULLIF(current_setting('request.jwt.claims', true), '');

  -- Trusted server service_role always permitted
  IF v_effective_role = 'service_role' THEN
    RETURN NEW;
  END IF;

  -- Authenticated SuperAdmin NechLabs permitted
  IF public.is_nech_superadmin() THEN
    RETURN NEW;
  END IF;

  -- Controlled DB/Auth bootstrap path (only outside HTTP anon/authenticated JWT requests)
  IF v_effective_role NOT IN ('anon', 'authenticated')
     AND current_user IN ('postgres', 'supabase_admin', 'supabase_auth_admin')
     AND v_jwt_claims IS NULL THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    IF NEW.global_role = 'standard_user' AND NEW.is_active IS TRUE THEN
      RETURN NEW;
    END IF;
    RAISE EXCEPTION 'Somente SuperAdmin NechLabs ou bootstrap confiável pode definir privilégio global ou status inicial restrito.';
  END IF;

  IF TG_OP = 'UPDATE' THEN
    IF NEW.global_role IS DISTINCT FROM OLD.global_role
       OR NEW.is_active IS DISTINCT FROM OLD.is_active THEN
      RAISE EXCEPTION 'Somente SuperAdmin NechLabs pode alterar privilégios globais ou status da conta.';
    END IF;
    RETURN NEW;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_prevent_platform_role_escalation ON public.platform_profiles;
CREATE TRIGGER trg_prevent_platform_role_escalation
  BEFORE INSERT OR UPDATE OF global_role, is_active ON public.platform_profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_platform_role_escalation();

-- 7. LGPD Contact Anonymization Function (SECURITY INVOKER — preserves RLS strictly)
CREATE OR REPLACE FUNCTION public.anonymize_contact_lgpd(
  p_company_id UUID,
  p_contact_id UUID,
  p_reason TEXT DEFAULT 'Solicitação do titular (LGPD)'
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public, auth
AS $$
DECLARE
  v_updated INTEGER;
BEGIN
  IF NOT public.has_company_role(p_company_id, ARRAY['company_admin']) THEN
    RAISE EXCEPTION 'Permissão insuficiente para anonimização LGPD.';
  END IF;

  UPDATE public.contacts
  SET
    name = 'Contato Anonimizado (LGPD)',
    phone = NULL,
    email = NULL,
    external_id = NULL,
    metadata = jsonb_build_object('anonymized', TRUE, 'anonymized_at', NOW())
  WHERE id = p_contact_id
    AND company_id = p_company_id;

  GET DIAGNOSTICS v_updated = ROW_COUNT;
  IF v_updated = 0 THEN
    RETURN FALSE;
  END IF;

  UPDATE public.leads
  SET
    name = 'Lead Anonimizado (LGPD)',
    phone = NULL,
    email = NULL,
    last_message = '[Conteúdo removido conforme LGPD]'
  WHERE contact_id = p_contact_id
    AND company_id = p_company_id;

  INSERT INTO public.lgpd_erasure_logs (company_id, requested_by, target_type, target_id, reason)
  VALUES (p_company_id, auth.uid(), 'contact', p_contact_id, COALESCE(NULLIF(trim(p_reason), ''), 'Solicitação LGPD'));

  RETURN TRUE;
END;
$$;

REVOKE ALL ON FUNCTION public.anonymize_contact_lgpd(UUID, UUID, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.anonymize_contact_lgpd(UUID, UUID, TEXT) TO authenticated;
