import type { CashMovementKind, CashRegisterDetail, CashRegisterListResult, CashRegisterStatus } from '../../types';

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

const base = (companyId: string) => `/api/companies/${encodeURIComponent(companyId)}/cash-registers`;

export function fetchCashRegisters(
  token: string,
  companyId: string,
  status: CashRegisterStatus | 'all'
): Promise<CashRegisterListResult> {
  return request<CashRegisterListResult>('GET', `${base(companyId)}?status=${status}`, token);
}

export function fetchCashRegister(token: string, companyId: string, registerId: string): Promise<CashRegisterDetail> {
  return request<CashRegisterDetail>('GET', `${base(companyId)}/${encodeURIComponent(registerId)}`, token);
}

export function openCashRegisterRequest(
  token: string,
  companyId: string,
  body: { account: string; initial_cents: number }
): Promise<CashRegisterDetail> {
  return request<CashRegisterDetail>('POST', base(companyId), token, body);
}

export function addCashMovementRequest(
  token: string,
  companyId: string,
  registerId: string,
  body: { kind: CashMovementKind; amount_cents: number; reason: string }
): Promise<CashRegisterDetail> {
  return request<CashRegisterDetail>(
    'POST',
    `${base(companyId)}/${encodeURIComponent(registerId)}/movements`,
    token,
    body
  );
}

export function closeCashRegisterRequest(
  token: string,
  companyId: string,
  registerId: string,
  body: { counted_cents: number }
): Promise<CashRegisterDetail> {
  return request<CashRegisterDetail>('POST', `${base(companyId)}/${encodeURIComponent(registerId)}/close`, token, body);
}
