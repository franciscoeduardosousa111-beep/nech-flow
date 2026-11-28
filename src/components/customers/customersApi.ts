import type { Customer, CustomerListResult, CustomerStatus } from '../../types';

export type CustomerWritePayload = Partial<{
  name: string;
  phone: string | null;
  email: string | null;
  birth_date: string | null;
  document: string | null;
  notes: string | null;
  status: CustomerStatus;
  tags: string[];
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

const base = (companyId: string) => `/api/companies/${encodeURIComponent(companyId)}/customers`;

export function fetchCustomers(
  token: string,
  companyId: string,
  params: { q: string; status: CustomerStatus | 'all'; page: number }
): Promise<CustomerListResult> {
  const qs = new URLSearchParams();
  if (params.q.trim()) qs.set('q', params.q.trim());
  qs.set('status', params.status);
  qs.set('page', String(params.page));
  return request<CustomerListResult>('GET', `${base(companyId)}?${qs.toString()}`, token);
}

export function fetchCustomer(token: string, companyId: string, customerId: string): Promise<Customer> {
  return request<Customer>('GET', `${base(companyId)}/${encodeURIComponent(customerId)}`, token);
}

export function createCustomerRequest(token: string, companyId: string, body: CustomerWritePayload): Promise<Customer> {
  return request<Customer>('POST', base(companyId), token, body);
}

export function updateCustomerRequest(
  token: string,
  companyId: string,
  customerId: string,
  body: CustomerWritePayload
): Promise<Customer> {
  return request<Customer>('PATCH', `${base(companyId)}/${encodeURIComponent(customerId)}`, token, body);
}
