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
  const { data, error } = await db
    .from('documents')
    .update(patch)
    .eq('company_id', companyId)
    .eq('id', documentId)
    .select('*')
    .single();
  if (error) throw error;
  return data;
}