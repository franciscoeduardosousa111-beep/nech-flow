import type { SalesGoalProgress } from '../../types';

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

const base = (companyId: string) => `/api/companies/${encodeURIComponent(companyId)}/sales-goal`;

/** Meta e realizado do mês. `month` é o dia 1 (AAAA-MM-01). */
export function fetchSalesGoal(token: string, companyId: string, month: string): Promise<SalesGoalProgress> {
  const qs = new URLSearchParams({ month });
  return request<SalesGoalProgress>('GET', `${base(companyId)}?${qs.toString()}`, token);
}

/** Define ou altera a meta do mês. O realizado nunca é enviado: o banco calcula. */
export function saveSalesGoalRequest(
  token: string,
  companyId: string,
  body: { month: string; target_cents: number }
): Promise<SalesGoalProgress> {
  return request<SalesGoalProgress>('PUT', base(companyId), token, body);
}
