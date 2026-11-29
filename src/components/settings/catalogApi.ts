import type {
  CatalogItem,
  CatalogItemListResult,
  CustomerPriceTableResult,
  PriceTable,
  PriceTableListResult,
  PriceTablePricesResult,
  PriceTableRow,
} from '../../lib/catalogTypes';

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

const company = (companyId: string) => `/api/companies/${encodeURIComponent(companyId)}`;

// Catálogo
export function fetchCatalogItems(token: string, companyId: string): Promise<CatalogItemListResult> {
  return request<CatalogItemListResult>('GET', `${company(companyId)}/catalog-items`, token);
}

export function createCatalogItemRequest(
  token: string,
  companyId: string,
  body: { name: string; base_price_cents: number; cost_cents: number }
): Promise<CatalogItem> {
  return request<CatalogItem>('POST', `${company(companyId)}/catalog-items`, token, body);
}

export function updateCatalogItemRequest(
  token: string,
  companyId: string,
  itemId: string,
  body: { name?: string; base_price_cents?: number; cost_cents?: number; is_active?: boolean }
): Promise<CatalogItem> {
  return request<CatalogItem>('PATCH', `${company(companyId)}/catalog-items/${encodeURIComponent(itemId)}`, token, body);
}

// Tabelas de preço
export function fetchPriceTables(token: string, companyId: string): Promise<PriceTableListResult> {
  return request<PriceTableListResult>('GET', `${company(companyId)}/price-tables`, token);
}

export function createPriceTableRequest(token: string, companyId: string, body: { name: string }): Promise<PriceTable> {
  return request<PriceTable>('POST', `${company(companyId)}/price-tables`, token, body);
}

export function updatePriceTableRequest(
  token: string,
  companyId: string,
  tableId: string,
  body: { name?: string; is_active?: boolean }
): Promise<PriceTable> {
  return request<PriceTable>('PATCH', `${company(companyId)}/price-tables/${encodeURIComponent(tableId)}`, token, body);
}

export function fetchPriceTablePrices(token: string, companyId: string, tableId: string): Promise<PriceTablePricesResult> {
  return request<PriceTablePricesResult>(
    'GET',
    `${company(companyId)}/price-tables/${encodeURIComponent(tableId)}/prices`,
    token
  );
}

export function setPriceTablePriceRequest(
  token: string,
  companyId: string,
  tableId: string,
  itemId: string,
  priceCents: number | null
): Promise<PriceTableRow> {
  return request<PriceTableRow>(
    'PUT',
    `${company(companyId)}/price-tables/${encodeURIComponent(tableId)}/prices/${encodeURIComponent(itemId)}`,
    token,
    { price_cents: priceCents }
  );
}

// Tabela de preço do cliente (ficha)
export function fetchCustomerPriceTable(
  token: string,
  companyId: string,
  customerId: string
): Promise<CustomerPriceTableResult> {
  return request<CustomerPriceTableResult>(
    'GET',
    `${company(companyId)}/customers/${encodeURIComponent(customerId)}/price-table`,
    token
  );
}

export function setCustomerPriceTableRequest(
  token: string,
  companyId: string,
  customerId: string,
  priceTableId: string | null
): Promise<CustomerPriceTableResult> {
  return request<CustomerPriceTableResult>(
    'PUT',
    `${company(companyId)}/customers/${encodeURIComponent(customerId)}/price-table`,
    token,
    { price_table_id: priceTableId }
  );
}
