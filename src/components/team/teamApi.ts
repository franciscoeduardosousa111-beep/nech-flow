import type { CompanyRole, TeamListResult, TeamMember } from '../../types';

export type TeamPatchPayload = Partial<{ role: CompanyRole; is_active: boolean }>;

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

const base = (companyId: string) => `/api/companies/${encodeURIComponent(companyId)}/team`;

export function fetchTeam(token: string, companyId: string): Promise<TeamListResult> {
  return request<TeamListResult>('GET', base(companyId), token);
}

export function updateTeamMember(
  token: string,
  companyId: string,
  memberId: string,
  patch: TeamPatchPayload
): Promise<TeamMember> {
  return request<TeamMember>('PATCH', `${base(companyId)}/${encodeURIComponent(memberId)}`, token, patch);
}
