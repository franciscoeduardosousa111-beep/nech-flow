import { assertCompanyScope } from './tenantRepository';
import { getSupabaseUserClient } from './supabaseClient';
import type { DocumentTemplateInput } from './documentTemplates';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Actor = any;

export async function listDocumentTemplates(actor: Actor, token: string, companyId: string) {
  assertCompanyScope(actor, companyId, ['company_admin', 'company_agent']);
  const db = getSupabaseUserClient(token);
  const { data, error } = await db
    .from('document_templates')
    .select('*')
    .eq('company_id', companyId)
    .order('type', { ascending: true })
    .order('name', { ascending: true });
  if (error) throw error;
  return data ?? [];
}

export async function createDocumentTemplate(
  actor: Actor,
  token: string,
  companyId: string,
  input: DocumentTemplateInput,
) {
  assertCompanyScope(actor, companyId, ['company_admin']);
  const db = getSupabaseUserClient(token);
  const { data, error } = await db
    .from('document_templates')
    .insert({ company_id: companyId, ...input })
    .select('*')
    .single();
  if (error) throw error;
  return data;
}

export async function updateDocumentTemplate(
  actor: Actor,
  token: string,
  companyId: string,
  templateId: string,
  input: DocumentTemplateInput,
) {
  assertCompanyScope(actor, companyId, ['company_admin']);
  const db = getSupabaseUserClient(token);
  const { data, error } = await db
    .from('document_templates')
    .update(input)
    .eq('company_id', companyId)
    .eq('id', templateId)
    .select('*')
    .single();
  if (error) throw error;
  return data;
}

export async function deleteDocumentTemplate(
  actor: Actor,
  token: string,
  companyId: string,
  templateId: string,
) {
  assertCompanyScope(actor, companyId, ['company_admin']);
  const db = getSupabaseUserClient(token);
  const { error } = await db
    .from('document_templates')
    .delete()
    .eq('company_id', companyId)
    .eq('id', templateId);
  if (error) throw error;
}
