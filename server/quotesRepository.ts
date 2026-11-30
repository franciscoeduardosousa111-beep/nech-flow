import { assertCompanyScope } from './tenantRepository';
import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '';
const SUPABASE_ANON = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || '';

// O tipo Actor é definido em outro lugar; usamos any para não depender do export.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Actor = any;

function client(accessToken: string) {
  return createClient(SUPABASE_URL, SUPABASE_ANON, {
    global: { headers: { Authorization: `Bearer ${accessToken}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export type QuoteRow = {
  id: string;
  company_id: string;
  customer_id: string;
  description: string;
  responsible: string | null;
  quote_date: string;
  status: 'open' | 'approved' | 'rejected';
  total_cents: number;
  created_at: string;
  updated_at: string;
};

export async function listQuotesForCustomer(
  actor: Actor,
  accessToken: string,
  companyId: string,
  customerId: string,
): Promise<QuoteRow[]> {
  assertCompanyScope(actor, companyId, ['company_admin', 'company_agent']);
  const db = client(accessToken);
  const { data, error } = await db
    .from('quotes')
    .select('*')
    .eq('company_id', companyId)
    .eq('customer_id', customerId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data ?? []) as QuoteRow[];
}

export async function createQuote(
  actor: Actor,
  accessToken: string,
  companyId: string,
  customerId: string,
  input: { description: string; responsible: string | null; quote_date: string },
): Promise<QuoteRow> {
  assertCompanyScope(actor, companyId, ['company_admin', 'company_agent']);
  const db = client(accessToken);
  const { data, error } = await db
    .from('quotes')
    .insert({ company_id: companyId, customer_id: customerId, ...input, status: 'open' })
    .select('*')
    .single();
  if (error) throw error;
  return data as QuoteRow;
}

export async function updateQuoteStatus(
  actor: Actor,
  accessToken: string,
  companyId: string,
  quoteId: string,
  status: 'open' | 'approved' | 'rejected',
): Promise<QuoteRow> {
  assertCompanyScope(actor, companyId, ['company_admin', 'company_agent']);
  const db = client(accessToken);
  const { data, error } = await db
    .from('quotes')
    .update({ status })
    .eq('company_id', companyId)
    .eq('id', quoteId)
    .select('*')
    .single();
  if (error) throw error;
  return data as QuoteRow;
}

export async function listQuoteItems(
  actor: Actor,
  accessToken: string,
  companyId: string,
  quoteId: string,
) {
  assertCompanyScope(actor, companyId, ['company_admin', 'company_agent']);
  const db = client(accessToken);
  const { data, error } = await db
    .from('quote_items')
    .select('*')
    .eq('company_id', companyId)
    .eq('quote_id', quoteId)
    .order('created_at', { ascending: true });
  if (error) throw error;
  return data ?? [];
}

export async function addQuoteItem(
  actor: Actor,
  accessToken: string,
  companyId: string,
  quoteId: string,
  item: {
    description: string;
    catalog_item_id: string | null;
    quantity: number;
    unit_price_cents: number;
    cost_cents: number;
    regions: string[];
  },
) {
  assertCompanyScope(actor, companyId, ['company_admin', 'company_agent']);
  const db = client(accessToken);
  const { data, error } = await db
    .from('quote_items')
    .insert({ company_id: companyId, quote_id: quoteId, ...item })
    .select('*')
    .single();
  if (error) throw error;
  return data;
}

export async function removeQuoteItem(
  actor: Actor,
  accessToken: string,
  companyId: string,
  quoteId: string,
  itemId: string,
): Promise<void> {
  assertCompanyScope(actor, companyId, ['company_admin', 'company_agent']);
  const db = client(accessToken);
  const { error } = await db
    .from('quote_items')
    .delete()
    .eq('company_id', companyId)
    .eq('quote_id', quoteId)
    .eq('id', itemId);
  if (error) throw error;
}