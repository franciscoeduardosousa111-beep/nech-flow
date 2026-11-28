-- ============================================================================
-- NECHLABS SMART BUSINESS — FASE 2
-- Migration 003: Multi-Tenant Isolation Verification Script (Dry-Run Rollback)
-- Run inside Supabase SQL Editor / PostgreSQL to assert RLS & FK isolation.
-- Everything is rolled back at the end so no test data remains in production.
-- ============================================================================

BEGIN;

-- Create deterministic test UUIDs
DO $$
DECLARE
  v_superadmin_id UUID := '00000000-0000-0000-0000-000000000001';
  v_admin_a_id    UUID := '00000000-0000-0000-0000-000000000002';
  v_viewer_a_id   UUID := '00000000-0000-0000-0000-000000000003';
  v_admin_b_id    UUID := '00000000-0000-0000-0000-000000000004';
  v_company_a_id  UUID := '11111111-1111-1111-1111-111111111111';
  v_company_b_id  UUID := '22222222-2222-2222-2222-222222222222';
  v_contact_a_id  UUID := '33333333-3333-3333-3333-333333333331';
  v_contact_b_id  UUID := '33333333-3333-3333-3333-333333333332';
  v_conv_b_id     UUID := '44444444-4444-4444-4444-444444444442';
  v_count         INTEGER;
BEGIN
  -- Seed auth users in test transaction
  INSERT INTO auth.users (id, email)
  VALUES
    (v_superadmin_id, 'superadmin.test@nechlabs.local'),
    (v_admin_a_id, 'admin.a.test@nechlabs.local'),
    (v_viewer_a_id, 'viewer.a.test@nechlabs.local'),
    (v_admin_b_id, 'admin.b.test@nechlabs.local')
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.platform_profiles (id, email, full_name, global_role)
  VALUES
    (v_superadmin_id, 'superadmin.test@nechlabs.local', 'SuperAdmin Test', 'superadmin_nech'),
    (v_admin_a_id, 'admin.a.test@nechlabs.local', 'Admin Empresa A', 'standard_user'),
    (v_viewer_a_id, 'viewer.a.test@nechlabs.local', 'Viewer Empresa A', 'standard_user'),
    (v_admin_b_id, 'admin.b.test@nechlabs.local', 'Admin Empresa B', 'standard_user');

  INSERT INTO public.companies (id, slug, name, niche)
  VALUES
    (v_company_a_id, 'empresa-a-teste', 'Empresa A Teste', 'Padaria'),
    (v_company_b_id, 'empresa-b-teste', 'Empresa B Teste', 'Clínica');

  INSERT INTO public.company_members (company_id, user_id, role)
  VALUES
    (v_company_a_id, v_admin_a_id, 'company_admin'),
    (v_company_a_id, v_viewer_a_id, 'company_viewer'),
    (v_company_b_id, v_admin_b_id, 'company_admin');

  INSERT INTO public.contacts (id, company_id, name, phone)
  VALUES
    (v_contact_a_id, v_company_a_id, 'Cliente A', '11999990001'),
    (v_contact_b_id, v_company_b_id, 'Cliente B', '11999990002');

  INSERT INTO public.conversations (id, company_id, contact_id, channel_type)
  VALUES
    (v_conv_b_id, v_company_b_id, v_contact_b_id, 'simulator');

  INSERT INTO public.leads (company_id, contact_id, conversation_id, name, temperature, status)
  VALUES
    (v_company_a_id, v_contact_a_id, NULL, 'Lead Privado A', 'QUENTE', 'em_atendimento'),
    (v_company_b_id, v_contact_b_id, v_conv_b_id, 'Lead Privado B', 'PRONTO', 'ganho_fechado');

  -- TEST 1: Composite FK blocks cross-tenant reference (Lead in A referencing Conversation in B)
  BEGIN
    INSERT INTO public.leads (company_id, conversation_id, name)
    VALUES (v_company_a_id, v_conv_b_id, 'Cross Tenant FK Exploit');
    RAISE EXCEPTION 'FAIL: Cross-tenant FK insertion should have been rejected!';
  EXCEPTION WHEN foreign_key_violation THEN
    RAISE NOTICE 'PASS 1: Composite FK blocked cross-tenant link.';
  END;

  -- Simulate authenticated session as Admin A
  PERFORM set_config('role', 'authenticated', true);
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_admin_a_id, 'role', 'authenticated')::text, true);

  -- TEST 2: Admin A sees ONLY Company A leads (never Company B)
  SELECT COUNT(*) INTO v_count FROM public.leads WHERE company_id = v_company_b_id;
  IF v_count <> 0 THEN
    RAISE EXCEPTION 'FAIL 2: Admin A saw % leads from Company B!', v_count;
  END IF;
  RAISE NOTICE 'PASS 2: Admin A cannot read Company B leads.';

  -- TEST 3: Admin A cannot insert a lead into Company B
  BEGIN
    INSERT INTO public.leads (company_id, name) VALUES (v_company_b_id, 'Injected Lead B');
    RAISE EXCEPTION 'FAIL 3: Admin A inserted lead into Company B!';
  EXCEPTION WHEN insufficient_privilege THEN
    RAISE NOTICE 'PASS 3: RLS blocked Admin A from writing into Company B.';
  END;

  -- Simulate authenticated session as Viewer A
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_viewer_a_id, 'role', 'authenticated')::text, true);

  -- TEST 4: Viewer A cannot insert leads or read webhook_configs
  BEGIN
    INSERT INTO public.leads (company_id, name) VALUES (v_company_a_id, 'Viewer Write Attempt');
    RAISE EXCEPTION 'FAIL 4a: Viewer A inserted lead!';
  EXCEPTION WHEN insufficient_privilege THEN
    RAISE NOTICE 'PASS 4a: Viewer A blocked from inserting leads.';
  END;

  SELECT COUNT(*) INTO v_count FROM public.webhook_configs WHERE company_id = v_company_a_id;
  IF v_count <> 0 THEN
    RAISE EXCEPTION 'FAIL 4b: Viewer A accessed webhook_configs!';
  END IF;
  RAISE NOTICE 'PASS 4b: Viewer A blocked from webhook_configs.';

  -- Simulate authenticated session as SuperAdmin NechLabs
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_superadmin_id, 'role', 'authenticated')::text, true);

  -- TEST 5: SuperAdmin sees both companies
  SELECT COUNT(*) INTO v_count FROM public.companies WHERE id IN (v_company_a_id, v_company_b_id);
  IF v_count <> 2 THEN
    RAISE EXCEPTION 'FAIL 5: SuperAdmin expected 2 companies, saw %', v_count;
  END IF;
  RAISE NOTICE 'PASS 5: SuperAdmin NechLabs can audit across companies.';
END $$;

ROLLBACK;
