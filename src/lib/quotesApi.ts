import type { Quote, QuoteItem, QuoteStatus } from './quoteTypes';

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

export const quotesApi = {
  list: (token: string, companyId: string, customerId: string) =>
    request<{ quotes: Quote[] }>(
      `/api/companies/${companyId}/customers/${customerId}/quotes`,
      token,
    ).then((r) => r.quotes),

  create: (
    token: string,
    companyId: string,
    customerId: string,
    input: { description: string; responsible: string | null; quote_date: string },
  ) =>
    request<{ quote: Quote }>(`/api/companies/${companyId}/customers/${customerId}/quotes`, token, {
      method: 'POST',
      body: JSON.stringify(input),
    }).then((r) => r.quote),

  updateStatus: (token: string, companyId: string, quoteId: string, status: QuoteStatus) =>
    request<{ quote: Quote }>(`/api/companies/${companyId}/quotes/${quoteId}`, token, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }).then((r) => r.quote),

  listItems: (token: string, companyId: string, quoteId: string) =>
    request<{ items: QuoteItem[] }>(
      `/api/companies/${companyId}/quotes/${quoteId}/items`,
      token,
    ).then((r) => r.items),

  addItem: (
    token: string,
    companyId: string,
    quoteId: string,
    input: {
      description: string;
      catalog_item_id: string | null;
      quantity: number;
      unit_price_cents: number;
      cost_cents: number;
      regions: string[];
    },
  ) =>
    request<{ item: QuoteItem }>(`/api/companies/${companyId}/quotes/${quoteId}/items`, token, {
      method: 'POST',
      body: JSON.stringify(input),
    }).then((r) => r.item),

  removeItem: (token: string, companyId: string, quoteId: string, itemId: string) =>
    request<void>(`/api/companies/${companyId}/quotes/${quoteId}/items/${itemId}`, token, {
      method: 'DELETE',
    }),
};