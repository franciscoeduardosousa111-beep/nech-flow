-- ============================================================================
-- NECHLABS SMART BUSINESS
-- Migration 010: GRANTs explícitos para a Data API do Supabase.
-- Executar depois da 009. O acesso por linha continua controlado pelo RLS.
--   - anon: nenhum acesso (o backend nunca consulta tabelas sem JWT)
--   - authenticated: DML, filtrado pelas policies RLS
--   - service_role: DML usado apenas pelo servidor
-- ============================================================================

GRANT USAGE ON SCHEMA public TO authenticated, service_role;

REVOKE ALL ON TABLE
  public.platform_profiles, public.companies, public.company_members,
  public.agent_configs, public.contacts, public.channels,
  public.conversations, public.messages, public.leads, public.handovers,
  public.webhook_configs, public.webhook_logs, public.system_logs,
  public.conversation_crm_notes, public.lgpd_erasure_logs,
  public.commercial_plans, public.ai_usage_events,
  public.payment_records, public.support_requests
FROM anon, authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE
  public.platform_profiles, public.companies, public.company_members,
  public.agent_configs, public.contacts, public.channels,
  public.conversations, public.messages, public.leads, public.handovers,
  public.webhook_configs, public.webhook_logs, public.system_logs,
  public.conversation_crm_notes, public.lgpd_erasure_logs,
  public.commercial_plans, public.ai_usage_events,
  public.payment_records, public.support_requests
TO authenticated, service_role;
