import type { DocumentType } from './documentsTypes';

export type DocumentTemplate = {
  id: string;
  company_id: string;
  type: DocumentType;
  name: string;
  title: string;
  content: string;
  created_at: string;
  updated_at: string;
};

export type DocumentTemplateInput = {
  type: DocumentType;
  name: string;
  title: string;
  content: string;
};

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

export const documentTemplatesApi = {
  list: (t: string, c: string) =>
    request<{ templates: DocumentTemplate[] }>(`/api/companies/${c}/document-templates`, t).then(r => r.templates),

  create: (t: string, c: string, input: DocumentTemplateInput) =>
    request<{ template: DocumentTemplate }>(`/api/companies/${c}/document-templates`, t, {
      method: 'POST', body: JSON.stringify(input),
    }).then(r => r.template),

  update: (t: string, c: string, id: string, input: DocumentTemplateInput) =>
    request<{ template: DocumentTemplate }>(`/api/companies/${c}/document-templates/${id}`, t, {
      method: 'PATCH', body: JSON.stringify(input),
    }).then(r => r.template),

  remove: (t: string, c: string, id: string) =>
    request<void>(`/api/companies/${c}/document-templates/${id}`, t, { method: 'DELETE' }),
};
