-- Migração 014 (F8 parte 2): a anonimização LGPD também apaga o conteúdo das
-- conversas do contato (mensagens e notas) e limpa textos soltos derivados delas.
--
-- Por que SECURITY DEFINER agora: a política messages_delete só permite DELETE
-- ao superadmin, então a versão SECURITY INVOKER (migrações 004/012/013) não
-- conseguiria apagar mensagens para um company_admin. A função continua segura
-- porque: (1) checa o papel company_admin ANTES de qualquer escrita;
-- (2) todo UPDATE/DELETE é filtrado por p_company_id; (3) search_path fixo;
-- (4) EXECUTE só para authenticated. Nenhuma política nova é criada, então um
-- admin continua sem poder apagar mensagens fora desta função.
--
-- Mantém: a conversa (linha em conversations), o lead e o log de auditoria
-- (lgpd_erasure_logs, que não guarda dados pessoais).
-- ATENÇÃO: apagar mensagens e notas é IRREVERSÍVEL. Faça backup antes.

CREATE OR REPLACE FUNCTION public.anonymize_contact_lgpd(
  p_company_id UUID,
  p_contact_id UUID,
  p_reason TEXT DEFAULT 'Solicitação do titular (LGPD)'
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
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
    birth_date = NULL,
    document = NULL,
    notes = NULL,
    tags = '{}',
    status = 'archived',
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
    product_interest = NULL,
    need = NULL,
    budget = NULL,
    urgency = NULL,
    last_message = '[Conteúdo removido conforme LGPD]'
  WHERE contact_id = p_contact_id
    AND company_id = p_company_id;

  UPDATE public.appointments
  SET notes = NULL
  WHERE contact_id = p_contact_id
    AND company_id = p_company_id;

  -- Conteúdo das conversas do contato (sempre filtrado pela empresa).
  DELETE FROM public.messages m
  USING public.conversations c
  WHERE m.conversation_id = c.id
    AND m.company_id = c.company_id
    AND c.contact_id = p_contact_id
    AND c.company_id = p_company_id;

  DELETE FROM public.conversation_crm_notes n
  USING public.conversations c
  WHERE n.conversation_id = c.id
    AND n.company_id = c.company_id
    AND c.contact_id = p_contact_id
    AND c.company_id = p_company_id;

  UPDATE public.handovers h
  SET reason = '[Conteúdo removido conforme LGPD]',
      summary = '{}'::jsonb
  FROM public.conversations c
  WHERE h.conversation_id = c.id
    AND h.company_id = c.company_id
    AND c.contact_id = p_contact_id
    AND c.company_id = p_company_id;

  UPDATE public.conversations
  SET last_message_preview = '',
      ai_paused_reason = NULL
  WHERE contact_id = p_contact_id
    AND company_id = p_company_id;

  INSERT INTO public.lgpd_erasure_logs (company_id, requested_by, target_type, target_id, reason)
  VALUES (p_company_id, auth.uid(), 'contact', p_contact_id, COALESCE(NULLIF(trim(p_reason), ''), 'Solicitação LGPD'));

  RETURN TRUE;
END;
$$;

REVOKE ALL ON FUNCTION public.anonymize_contact_lgpd(UUID, UUID, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.anonymize_contact_lgpd(UUID, UUID, TEXT) TO authenticated;

-- Conferência (rode depois, separado): deve mostrar prosecdef = true.
-- SELECT proname, prosecdef FROM pg_proc WHERE proname = 'anonymize_contact_lgpd';
