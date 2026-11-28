-- ============================================================================
-- NECHLABS SMART BUSINESS — FASE 7: VERIFICAÇÃO DE ISOLAMENTO E RBAC
-- Migration 008: Testes transacionais (executam e revertem com ROLLBACK)
-- ============================================================================

BEGIN;

DO $$
DECLARE
  v_user_a UUID := '11111111-1111-4111-8111-111111111111';
  v_user_b UUID := '22222222-2222-4222-8222-222222222222';
  v_viewer_a UUID := '33333333-3333-4333-8333-333333333333';
  v_company_a UUID := gen_random_uuid();
  v_company_b UUID := gen_random_uuid();
  v_count INTEGER;
BEGIN
  INSERT INTO auth.users (id, email) VALUES
    (v_user_a, 'admin_f7_a@teste.local'),
    (v_user_b, 'admin_f7_b@teste.local'),
    (v_viewer_a, 'viewer_f7_a@teste.local')
  ON CONFLICT DO NOTHING;

  INSERT INTO public.platform_profiles (id, email, full_name, global_role)
  VALUES
    (v_user_a, 'admin_f7_a@teste.local', 'Admin A', 'standard_user'),
    (v_user_b, 'admin_f7_b@teste.local', 'Admin B', 'standard_user'),
    (v_viewer_a, 'viewer_f7_a@teste.local', 'Viewer A', 'standard_user')
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.companies (id, slug, name, niche, status, plan_tier)
  VALUES
    (v_company_a, 'empresa-f7-a', 'Empresa F7 A', 'Saúde', 'active', 'pro'),
    (v_company_b, 'empresa-f7-b', 'Empresa F7 B', 'Varejo', 'active', 'starter');

  INSERT INTO public.company_members (company_id, user_id, role, is_active)
  VALUES
    (v_company_a, v_user_a, 'company_admin', TRUE),
    (v_company_a, v_viewer_a, 'company_viewer', TRUE),
    (v_company_b, v_user_b, 'company_admin', TRUE);

  INSERT INTO public.ai_usage_events (company_id, channel_type, model_used, total_tokens, measurement_source)
  VALUES
    (v_company_a, 'web_widget', 'gemini-4-hydrogen', 1200, 'api_measured'),
    (v_company_b, 'simulator', 'gemini-4-hydrogen', 800, 'estimated');

  INSERT INTO public.payment_records (company_id, reference_month, amount_brl, status)
  VALUES
    (v_company_a, '2026-11', 497.00, 'paid'),
    (v_company_b, '2026-11', 197.00, 'pending');

  INSERT INTO public.support_requests (company_id, requested_by, subject, category, message)
  VALUES
    (v_company_a, v_user_a, 'Dúvida Widget', 'duvida', 'Como publicar no site?'),
    (v_company_b, v_user_b, 'Ajuste Plano', 'ajuste_comercial', 'Mudar para Pro');

  -- 1. Simular sessão Admin A
  PERFORM set_config('role', 'authenticated', true);
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_user_a::text, 'role', 'authenticated')::text, true);

  SELECT count(*) INTO v_count FROM public.ai_usage_events WHERE company_id = v_company_b;
  IF v_count <> 0 THEN
    RAISE EXCEPTION 'FALHA ISOLAMENTO: Admin A visualizou consumo da Empresa B.';
  END IF;

  SELECT count(*) INTO v_count FROM public.payment_records WHERE company_id = v_company_b;
  IF v_count <> 0 THEN
    RAISE EXCEPTION 'FALHA ISOLAMENTO: Admin A visualizou registros financeiros da Empresa B.';
  END IF;

  SELECT count(*) INTO v_count FROM public.support_requests WHERE company_id = v_company_b;
  IF v_count <> 0 THEN
    RAISE EXCEPTION 'FALHA ISOLAMENTO: Admin A visualizou chamados da Empresa B.';
  END IF;

  -- Admin da empresa NÃO pode alterar planos comerciais globais.
  -- Sob RLS, um UPDATE sem policy permitida não gera erro: afeta 0 linhas.
  UPDATE public.commercial_plans SET monthly_price_brl = 0 WHERE id = 'starter';
  GET DIAGNOSTICS v_count = ROW_COUNT;
  IF v_count <> 0 THEN
    RAISE EXCEPTION 'FALHA RBAC: Admin de empresa alterou plano comercial global.';
  END IF;

  -- 2. Simular sessão Viewer A (não pode ver payment_records nem abrir chamado)
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_viewer_a::text, 'role', 'authenticated')::text, true);

  SELECT count(*) INTO v_count FROM public.payment_records WHERE company_id = v_company_a;
  IF v_count <> 0 THEN
    RAISE EXCEPTION 'FALHA RBAC: Visualizador acessou payment_records.';
  END IF;

  BEGIN
    INSERT INTO public.support_requests (company_id, requested_by, subject, message)
    VALUES (v_company_a, v_viewer_a, 'Teste', 'Viewer tentando abrir chamado');
    RAISE EXCEPTION 'FALHA RBAC: Visualizador inseriu chamado de suporte.';
  EXCEPTION
    WHEN insufficient_privilege THEN NULL;
  END;
END $$;

ROLLBACK;
