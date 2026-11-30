import { createClient } from '@supabase/supabase-js';
import { assertCompanyScope, TenantAccessError } from './tenantRepository';
import { canEditDocument, type DocumentStatus } from './documents';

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

export async function listDocumentsForCustomer(
  actor: Actor,
  token: string,
  companyId: string,
  customerId: string,
) {
  assertCompanyScope(actor, companyId, ['company_admin', 'company_agent']);
  const db = client(token);
  const { data, error } = await db
    .from('documents')
    .select('*')
    .eq('company_id', companyId)
    .eq('customer_id', customerId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data ?? [];
}

export async function createDocument(
  actor: Actor,
  token: string,
  companyId: string,
  customerId: string,
  input: {
    type: 'contract' | 'consent' | 'prescription' | 'certificate';
    title: string;
    content: string;
    issued_by: string | null;
  },
) {
  assertCompanyScope(actor, companyId, ['company_admin', 'company_agent']);
  const db = client(token);
  const { data, error } = await db
    .from('documents')
    .insert({ company_id: companyId, customer_id: customerId, ...input, status: 'draft' })
    .select('*')
    .single();
  if (error) throw error;
  return data;
}

export async function updateDocument(
  actor: Actor,
  token: string,
  companyId: string,
  documentId: string,
  patch: Partial<{
    title: string;
    content: string;
    issued_by: string | null;
    status: 'draft' | 'issued' | 'signed';
  }>,
) {
  assertCompanyScope(actor, companyId, ['company_admin', 'company_agent']);
  const db = client(token);

  // Busque o status atual do documento antes de atualizar
  const { data: existingDoc, error: fetchError } = await db
    .from('documents')
    .select('status')
    .eq('company_id', companyId)
    .eq('id', documentId)
    .maybeSingle();

  if (fetchError) throw fetchError;
  if (!existingDoc) {
    throw new TenantAccessError(404, 'DOCUMENT_NOT_FOUND', 'Documento não encontrado.');
  }

  // Verifique se o documento pode ser editado
  const canEdit = canEditDocument(existingDoc.status as DocumentStatus);
  if (!canEdit) {
    throw new TenantAccessError(409, 'DOCUMENT_SIGNED', 'Documento assinado não pode ser alterado.');
  }

  // Impedindo alteração do status para 'signed' no update via .neq
  const updatedPatch = {
    ...patch,
    status: patch.status as any,
  };
  // Removemos o status patch se for 'signed' para o .neq na query
  const patchToApply = updatedPatch.status === 'signed'
    ? { ...updatedPatch, status: existingDoc.status }
    : updatedPatch;

  const { data, error } = await db
    .from('documents')
    .update(patchToApply)
    .eq('company_id', companyId)
    .eq('id', documentId)
    .select('*')
    .single();
  if (error) throw error;
  return data;
}