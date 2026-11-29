import type { FinancialEntry, FinancialKind, FinancialListResult, FinancialStatus, PaymentMethod } from '../../types';

export type FinancialWritePayload = Partial<{
  kind: FinancialKind;
  description: string;
  amount_cents: number;
  due_date: string;
  status: FinancialStatus;
  paid_at: string | null;
  payment_method: PaymentMethod | null;
  category: string | null;
  contact_id: string | null;
  notes: string | null;
  cash_register_id: string | null;
}>;

async function request<T>(method: string, url: string, token: string, body?: unknown): Promise<T> {
  const res = await fetch(url, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data as any)?.error || 'Não foi possível concluir a operação.');
  }
  return data as T;
}

const base = (companyId: string) => `/api/companies/${encodeURIComponent(companyId)}/financial-entries`;

export function fetchFinancialEntries(
  token: string,
  companyId: string,
  params: { from: string; to: string }
): Promise<FinancialListResult> {
  const qs = new URLSearchParams({ from: params.from, to: params.to });
  return request<FinancialListResult>('GET', `${base(companyId)}?${qs.toString()}`, token);
}

export function createFinancialEntryRequest(
  token: string,
  companyId: string,
  body: FinancialWritePayload
): Promise<FinancialEntry> {
  return request<FinancialEntry>('POST', base(companyId), token, body);
}

export function updateFinancialEntryRequest(
  token: string,
  companyId: string,
  entryId: string,
  body: FinancialWritePayload
): Promise<FinancialEntry> {
  return request<FinancialEntry>('PATCH', `${base(companyId)}/${encodeURIComponent(entryId)}`, token, body);
}
