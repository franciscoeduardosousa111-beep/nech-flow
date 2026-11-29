import { createClient } from '@supabase/supabase-js';
import { assertCompanyScope } from './tenantRepository';

const SUPABASE_URL = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '';
const SUPABASE_ANON = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || '';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Actor = any;

function client(token: string) {
  return createClient(SUPABASE_URL, SUPABASE_ANON, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export async function listTemplates(actor: Actor, token: string, companyId: string) {
  assertCompanyScope(actor, companyId, ['company_admin', 'company_agent']);
  const db = client(token);
  const { data, error } = await db
    .from('questionnaire_templates')
    .select('*')
    .eq('company_id', companyId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data ?? [];
}

export async function createTemplate(
  actor: Actor,
  token: string,
  companyId: string,
  input: { name: string; is_default: boolean; questions: unknown[] },
) {
  assertCompanyScope(actor, companyId, ['company_admin']);
  const db = client(token);
  if (input.is_default) {
    await db
      .from('questionnaire_templates')
      .update({ is_default: false })
      .eq('company_id', companyId)
      .eq('is_default', true);
  }
  const { data, error } = await db
    .from('questionnaire_templates')
    .insert({ company_id: companyId, ...input })
    .select('*')
    .single();
  if (error) throw error;
  return data;
}

export async function updateTemplate(
  actor: Actor,
  token: string,
  companyId: string,
  templateId: string,
  patch: Partial<{ name: string; is_default: boolean; questions: unknown[] }>,
) {
  assertCompanyScope(actor, companyId, ['company_admin']);
  const db = client(token);
  if (patch.is_default === true) {
    await db
      .from('questionnaire_templates')
      .update({ is_default: false })
      .eq('company_id', companyId)
      .eq('is_default', true)
      .neq('id', templateId);
  }
  const { data, error } = await db
    .from('questionnaire_templates')
    .update(patch)
    .eq('company_id', companyId)
    .eq('id', templateId)
    .select('*')
    .single();
  if (error) throw error;
  return data;
}

export async function deleteTemplate(
  actor: Actor,
  token: string,
  companyId: string,
  templateId: string,
) {
  assertCompanyScope(actor, companyId, ['company_admin']);
  const db = client(token);
  const { error } = await db
    .from('questionnaire_templates')
    .delete()
    .eq('company_id', companyId)
    .eq('id', templateId);
  if (error) throw error;
}

export async function listQuestionnairesForCustomer(
  actor: Actor,
  token: string,
  companyId: string,
  customerId: string,
) {
  assertCompanyScope(actor, companyId, ['company_admin', 'company_agent']);
  const db = client(token);
  const { data, error } = await db
    .from('questionnaires')
    .select('*')
    .eq('company_id', companyId)
    .eq('customer_id', customerId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data ?? [];
}

export async function createQuestionnaire(
  actor: Actor,
  token: string,
  companyId: string,
  customerId: string,
  templateId: string,
  filled_by: 'professional' | 'customer',
  filled_at: string,
) {
  assertCompanyScope(actor, companyId, ['company_admin', 'company_agent']);
  const db = client(token);
  const { data: tpl, error: tplErr } = await db
    .from('questionnaire_templates')
    .select('*')
    .eq('company_id', companyId)
    .eq('id', templateId)
    .single();
  if (tplErr) throw tplErr;
  if (!tpl) throw new Error('modelo nao encontrado');

  const answers: unknown[] = [];
  for (const q of (tpl.questions ?? []) as Array<Record<string, unknown>>) {
    if (q.kind === 'text') {
      answers.push({ question_id: q.id, kind: 'text', value: '' });
    } else if (q.kind === 'yes_no_unknown') {
      answers.push({ question_id: q.id, kind: 'yes_no_unknown', value: 'nao_sei' });
    }
  }

  const { data, error } = await db
    .from('questionnaires')
    .insert({
      company_id: companyId,
      customer_id: customerId,
      template_id: templateId,
      template_name: tpl.name,
      template_questions: tpl.questions ?? [],
      filled_by,
      filled_at,
      answers,
      status: 'draft',
    })
    .select('*')
    .single();
  if (error) throw error;
  return data;
}

export async function updateAnswers(
  actor: Actor,
  token: string,
  companyId: string,
  questionnaireId: string,
  answers: unknown[],
) {
  assertCompanyScope(actor, companyId, ['company_admin', 'company_agent']);
  const db = client(token);
  const { data, error } = await db
    .from('questionnaires')
    .update({ answers })
    .eq('company_id', companyId)
    .eq('id', questionnaireId)
    .select('*')
    .single();
  if (error) throw error;
  return data;
}

export async function finalizeQuestionnaire(
  actor: Actor,
  token: string,
  companyId: string,
  questionnaireId: string,
) {
  assertCompanyScope(actor, companyId, ['company_admin', 'company_agent']);
  const db = client(token);
  const { data, error } = await db
    .from('questionnaires')
    .update({ status: 'finalized' })
    .eq('company_id', companyId)
    .eq('id', questionnaireId)
    .select('*')
    .single();
  if (error) throw error;
  return data;
}