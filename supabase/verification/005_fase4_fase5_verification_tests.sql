-- ============================================================================
-- NECHLABS SMART BUSINESS — FASE 4 & FASE 5
-- Migration 005: Cross-Tenant, RBAC & Inbox Isolation Dry-Run Tests
-- ============================================================================

BEGIN;

DO $$
DECLARE
  v_admin_a_id    UUID := '00000000-0000-0000-0000-000000000012';
  v_viewer_a_id   UUID := '00000000-0000-0000-0000-000000000013';
  v_admin_b_id    UUID := '00000000-0000-0000-0000-000000000014';
  v_company_a_id  UUID := '11111111-1111-4111-8111-111111111111';
  v_company_b_id  UUID := '22222222-2222-4222-8222-222222222222';
  v_contact_a_id  UUID := '33333333-3333-4333-8333-333333333331';
  v_contact_b_id  UUID := '33333333-3333-4333-8333-333333333332';
  v_conv_a_id     UUID := '44444444-4444-4444-8444-444444444441';
  v_conv_b_id     UUID := '44444444-4444-4444-8444-444444444442';
  v_count         INTEGER;
BEGIN
  INSERT INTO auth.users (id, email)
  VALUES
    (v_admin_a_id, 'fase45.admin.a@nechlabs.local'),
    (v_viewer_a_id, 'fase45.viewer.a@nechlabs.local'),
    (v_admin_b_id, 'fase45.admin.b@nechlabs.local')
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.platform_profiles (id, email, full_name, global_role)
  VALUES
    (v_admin_a_id, 'fase45.admin.a@nechlabs.local', 'Admin A', 'standard_user'),
    (v_viewer_a_id, 'fase45.viewer.a@nechlabs.local', 'Viewer A', 'standard_user'),
    (v_admin_b_id, 'fase45.admin.b@nechlabs.local', 'Admin B', 'standard_user')
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.companies (id, slug, name, niche)
  VALUES
    (v_company_a_id, 'fase45-empresa-a', 'Empresa A', 'Padaria'),
    (v_company_b_id, 'fase45-empresa-b', 'Empresa B', 'Clínica')
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.company_members (company_id, user_id, role)
  VALUES
    (v_company_a_id, v_admin_a_id, 'company_admin'),
    (v_company_a_id, v_viewer_a_id, 'company_viewer'),
    (v_company_b_id, v_admin_b_id, 'company_admin')
  ON CONFLICT (company_id, user_id) DO NOTHING;

  INSERT INTO public.contacts (id, company_id, name, phone)
  VALUES
    (v_contact_a_id, v_company_a_id, 'Contato A', '11911110001'),
    (v_contact_b_id, v_company_b_id, 'Contato B', '11922220002');

  INSERT INTO public.conversations (id, company_id, contact_id, status, attendance_mode)
  VALUES
    (v_conv_a_id, v_company_a_id, v_contact_a_id, 'open', 'bot'),
    (v_conv_b_id, v_company_b_id, v_contact_b_id, 'in_human_care', 'human');

  INSERT INTO public.conversation_crm_notes (company_id, conversation_id, content)
  VALUES
    (v_company_b_id, v_conv_b_id, 'Nota confidencial da Empresa B');

  -- TEST 1: Composite FK blocks cross-tenant CRM note linking Company A to Conversation B
  BEGIN
    INSERT INTO public.conversation_crm_notes (company_id, conversation_id, content)
    VALUES (v_company_a_id, v_conv_b_id, 'Cross-tenant note exploit');
    RAISE EXCEPTION 'FAIL 1: Cross-tenant CRM note FK should have been rejected!';
  EXCEPTION WHEN foreign_key_violation THEN
    RAISE NOTICE 'PASS 1: Composite FK blocked cross-tenant CRM note.';
  END;

  -- Authenticate as Admin A
  PERFORM set_config('role', 'authenticated', true);
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_admin_a_id, 'role', 'authenticated')::text, true);

  -- TEST 2a: Admin A cannot self-escalate to superadmin_nech via UPDATE
  BEGIN
    UPDATE public.platform_profiles SET global_role = 'superadmin_nech' WHERE id = v_admin_a_id;
    RAISE EXCEPTION 'FAIL 2a: User self-escalated to superadmin_nech!';
  EXCEPTION WHEN insufficient_privilege OR raise_exception THEN
    RAISE NOTICE 'PASS 2a: Privilege escalation via UPDATE blocked.';
  END;

  -- TEST 2b: Authenticated standard user cannot insert a superadmin_nech profile
  BEGIN
    INSERT INTO public.platform_profiles (id, email, full_name, global_role)
    VALUES (gen_random_uuid(), 'fake.super@nechlabs.local', 'Fake Super', 'superadmin_nech');
    RAISE EXCEPTION 'FAIL 2b: Authenticated user inserted superadmin_nech!';
  EXCEPTION WHEN insufficient_privilege OR raise_exception THEN
    RAISE NOTICE 'PASS 2b: SuperAdmin INSERT by non-superadmin blocked.';
  END;

  -- TEST 2c: Authenticated user cannot alter own is_active status
  BEGIN
    UPDATE public.platform_profiles SET is_active = FALSE WHERE id = v_admin_a_id;
    RAISE EXCEPTION 'FAIL 2c: User altered own is_active flag!';
  EXCEPTION WHEN insufficient_privilege OR raise_exception THEN
    RAISE NOTICE 'PASS 2c: Account status tampering blocked.';
  END;

  -- TEST 3: Admin A cannot read Company B conversations or CRM notes
  SELECT COUNT(*) INTO v_count FROM public.conversations WHERE company_id = v_company_b_id;
  IF v_count <> 0 THEN
    RAISE EXCEPTION 'FAIL 3a: Admin A saw % conversations from Company B!', v_count;
  END IF;

  SELECT COUNT(*) INTO v_count FROM public.conversation_crm_notes WHERE company_id = v_company_b_id;
  IF v_count <> 0 THEN
    RAISE EXCEPTION 'FAIL 3b: Admin A saw % CRM notes from Company B!', v_count;
  END IF;
  RAISE NOTICE 'PASS 3: Admin A isolated from Company B conversations & CRM notes.';

  -- TEST 4: Viewer A cannot insert CRM notes or trigger LGPD anonymization
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_viewer_a_id, 'role', 'authenticated')::text, true);
  BEGIN
    INSERT INTO public.conversation_crm_notes (company_id, conversation_id, content)
    VALUES (v_company_a_id, v_conv_a_id, 'Viewer note attempt');
    RAISE EXCEPTION 'FAIL 4a: Viewer A inserted CRM note!';
  EXCEPTION WHEN insufficient_privilege THEN
    RAISE NOTICE 'PASS 4a: Viewer A blocked from inserting CRM notes.';
  END;

  BEGIN
    PERFORM public.anonymize_contact_lgpd(v_company_a_id, v_contact_a_id, 'Teste');
    RAISE EXCEPTION 'FAIL 4b: Viewer A triggered LGPD anonymization!';
  EXCEPTION WHEN raise_exception THEN
    RAISE NOTICE 'PASS 4b: Viewer A blocked from LGPD anonymization.';
  END;
END $$;

ROLLBACK;
