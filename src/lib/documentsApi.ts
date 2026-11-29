import type { DocumentRow, DocumentStatus, DocumentType } from './documentsTypes';

async function request<T>(url: string, token: string, opts?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...opts,
    headers: {
      ...(opts?.headers || {}),
      Authorization: `Bearer ${token}`,
      ...(opts?.body ? { 'Content-Type': 'application/json' } : {}),
    },
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error((body as any)?.error ?? `HTTP ${res.status}`);
  }
  if (res.status === 204) return undefined as unknown as T;
  return (await res.json()) as T;
}

export const documentsApi = {
  list: (t: string, c: string, customerId: string) =>
    request<{ documents: DocumentRow[] }>(`/api/companies/${c}/customers/${customerId}/documents`, t).then(r => r.documents),

  create: (t: string, c: string, customerId: string, input: { type: DocumentType; title: string; content: string; issued_by: string | null }) =>
    request<{ document: DocumentRow }>(`/api/companies/${c}/customers/${customerId}/documents`, t, {
      method: 'POST', body: JSON.stringify(input),
    }).then(r => r.document),

  update: (t: string, c: string, id: string, patch: Partial<{ title: string; content: string; issued_by: string | null; status: DocumentStatus }>) =>
    request<{ document: DocumentRow }>(`/api/companies/${c}/documents/${id}`, t, {
      method: 'PATCH', body: JSON.stringify(patch),
    }).then(r => r.document),
};