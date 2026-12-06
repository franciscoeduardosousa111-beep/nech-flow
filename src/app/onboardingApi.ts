// Chamadas do tour guiado e da ajuda com o app. Só rede; sem estado.
import type { TourStatus } from '../lib/appTour';
import type { AppAssistantProposal } from '../lib/appAssistantFields';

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
    throw new Error((data as { error?: string })?.error || 'Não foi possível concluir a operação.');
  }
  return data as T;
}

const base = (companyId: string) => `/api/companies/${encodeURIComponent(companyId)}`;

export interface TourStatusResult {
  available: boolean;
  tourStatus: TourStatus;
}

export function fetchTourStatus(token: string, companyId: string): Promise<TourStatusResult> {
  return request<TourStatusResult>('GET', `${base(companyId)}/onboarding`, token);
}

export function saveTourStatusRequest(
  token: string,
  companyId: string,
  status: 'completed' | 'dismissed'
): Promise<{ ok: boolean }> {
  return request<{ ok: boolean }>('POST', `${base(companyId)}/onboarding`, token, { status });
}

export interface AppAssistantTurnInput {
  role: 'user' | 'assistant';
  content: string;
}

export interface AppAssistantReply {
  reply: string;
  proposals: AppAssistantProposal[];
  canConfigure: boolean;
  meta?: { source: 'gemini' | 'local_fallback' };
}

export function askAppAssistant(
  token: string,
  companyId: string,
  body: { message: string; history: AppAssistantTurnInput[] }
): Promise<AppAssistantReply> {
  return request<AppAssistantReply>('POST', `${base(companyId)}/app-assistant/chat`, token, body);
}
