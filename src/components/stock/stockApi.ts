import type {
  StockItem,
  StockItemListResult,
  StockKind,
  StockMovement,
  StockMovementListResult,
  StockUnit,
} from '../../lib/stockTypes';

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

const itemsBase = (companyId: string) => `/api/companies/${encodeURIComponent(companyId)}/stock-items`;
const movementsBase = (companyId: string) => `/api/companies/${encodeURIComponent(companyId)}/stock-movements`;

export function fetchStockItems(token: string, companyId: string): Promise<StockItemListResult> {
  return request<StockItemListResult>('GET', itemsBase(companyId), token);
}

export function createStockItemRequest(
  token: string,
  companyId: string,
  body: { name: string; unit: StockUnit }
): Promise<StockItem> {
  return request<StockItem>('POST', itemsBase(companyId), token, body);
}

export function updateStockItemRequest(
  token: string,
  companyId: string,
  itemId: string,
  body: { name?: string; is_active?: boolean }
): Promise<StockItem> {
  return request<StockItem>('PATCH', `${itemsBase(companyId)}/${encodeURIComponent(itemId)}`, token, body);
}

export function fetchStockMovements(
  token: string,
  companyId: string,
  itemId?: string | null
): Promise<StockMovementListResult> {
  const query = itemId ? `?item_id=${encodeURIComponent(itemId)}` : '';
  return request<StockMovementListResult>('GET', `${movementsBase(companyId)}${query}`, token);
}

export function addStockMovementRequest(
  token: string,
  companyId: string,
  body: { item_id: string; kind: StockKind; quantity: number; reason?: string }
): Promise<StockMovement> {
  return request<StockMovement>('POST', movementsBase(companyId), token, body);
}
