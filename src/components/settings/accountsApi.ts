import type { FinancialAccount, FinancialAccountListResult } from '../../types';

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

const base = (companyId: string) => `/api/companies/${encodeURIComponent(companyId)}/financial-accounts`;

export function fetchFinancialAccounts(token: string, companyId: string): Promise<FinancialAccountListResult> {
  return request<FinancialAccountListResult>('GET', base(companyId), token);
}

export function createFinancialAccountRequest(
  token: string,
  companyId: string,
  body: { name: string }
): Promise<FinancialAccount> {
  return request<FinancialAccount>('POST', base(companyId), token, body);
}

export function setFinancialAccountActiveRequest(
  token: string,
  companyId: string,
  accountId: string,
  body: { is_active: boolean }
): Promise<FinancialAccount> {
  return request<FinancialAccount>('PATCH', `${base(companyId)}/${encodeURIComponent(accountId)}`, token, body);
}
