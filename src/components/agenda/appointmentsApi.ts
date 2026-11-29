import type { Appointment, AppointmentListResult, AppointmentRequestItem, AppointmentStatus, CompanySettings } from '../../types';

export type AppointmentWritePayload = Partial<{
  contact_id: string;
  starts_at: string;
  ends_at: string;
  professional_name: string | null;
  service: string | null;
  status: AppointmentStatus;
  notes: string | null;
  confirmation_sent: boolean;
  all_day: boolean;
}>;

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

const base = (companyId: string) => `/api/companies/${encodeURIComponent(companyId)}/appointments`;

export function fetchAppointments(
  token: string,
  companyId: string,
  params: { from: string; to: string; contactId?: string }
): Promise<AppointmentListResult> {
  const qs = new URLSearchParams({ from: params.from, to: params.to });
  if (params.contactId) qs.set('contact_id', params.contactId);
  return request<AppointmentListResult>('GET', `${base(companyId)}?${qs.toString()}`, token);
}

export function fetchAppointmentRequests(
  token: string,
  companyId: string
): Promise<{ items: AppointmentRequestItem[] }> {
  return request<{ items: AppointmentRequestItem[] }>(
    'GET',
    `/api/companies/${encodeURIComponent(companyId)}/appointment-requests`,
    token
  );
}

export function createAppointmentRequest(
  token: string,
  companyId: string,
  body: AppointmentWritePayload
): Promise<Appointment> {
  return request<Appointment>('POST', base(companyId), token, body);
}

export function updateAppointmentRequest(
  token: string,
  companyId: string,
  appointmentId: string,
  body: AppointmentWritePayload
): Promise<Appointment> {
  return request<Appointment>('PATCH', `${base(companyId)}/${encodeURIComponent(appointmentId)}`, token, body);
}

/** Só o fuso da empresa interessa à agenda. */
export function fetchCompanyTimeZone(token: string, companyId: string): Promise<string> {
  return request<CompanySettings>('GET', `/api/companies/${encodeURIComponent(companyId)}/settings`, token).then(
    (s) => s.timezone
  );
}
