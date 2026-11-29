import type { Questionnaire, QuestionnaireAnswer, QuestionnaireTemplate } from './questionnaireTypes';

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

export const questionnairesApi = {
  listTemplates: (t: string, c: string) =>
    request<{ templates: QuestionnaireTemplate[] }>(`/api/companies/${c}/questionnaire-templates`, t).then(r => r.templates),

  createTemplate: (t: string, c: string, input: { name: string; is_default: boolean; questions: unknown[] }) =>
    request<{ template: QuestionnaireTemplate }>(`/api/companies/${c}/questionnaire-templates`, t, {
      method: 'POST', body: JSON.stringify(input),
    }).then(r => r.template),

  updateTemplate: (t: string, c: string, id: string, input: { name: string; is_default: boolean; questions: unknown[] }) =>
    request<{ template: QuestionnaireTemplate }>(`/api/companies/${c}/questionnaire-templates/${id}`, t, {
      method: 'PATCH', body: JSON.stringify(input),
    }).then(r => r.template),

  deleteTemplate: (t: string, c: string, id: string) =>
    request<void>(`/api/companies/${c}/questionnaire-templates/${id}`, t, { method: 'DELETE' }),

  listForCustomer: (t: string, c: string, customerId: string) =>
    request<{ questionnaires: Questionnaire[] }>(`/api/companies/${c}/customers/${customerId}/questionnaires`, t).then(r => r.questionnaires),

  create: (t: string, c: string, customerId: string, input: { template_id: string; filled_by: 'professional'|'customer'; filled_at: string }) =>
    request<{ questionnaire: Questionnaire }>(`/api/companies/${c}/customers/${customerId}/questionnaires`, t, {
      method: 'POST', body: JSON.stringify(input),
    }).then(r => r.questionnaire),

  saveAnswers: (t: string, c: string, id: string, answers: QuestionnaireAnswer[]) =>
    request<{ questionnaire: Questionnaire }>(`/api/companies/${c}/questionnaires/${id}`, t, {
      method: 'PATCH', body: JSON.stringify({ answers }),
    }).then(r => r.questionnaire),

  finalize: (t: string, c: string, id: string) =>
    request<{ questionnaire: Questionnaire }>(`/api/companies/${c}/questionnaires/${id}`, t, {
      method: 'PATCH', body: JSON.stringify({ status: 'finalized' }),
    }).then(r => r.questionnaire),
};