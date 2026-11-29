// Validação pura da agenda (F3): consultas, sessões e agendamentos.
// Sem acesso a banco e sem imports do servidor: pode ser testada sem rede.
// Nunca registre nome, telefone ou observações em logs.

export const APPOINTMENT_STATUSES = [
  'scheduled',
  'confirmed',
  'cancelled',
  'no_show',
  'completed',
  'rescheduled',
] as const;

export type AppointmentStatus = (typeof APPOINTMENT_STATUSES)[number];

export const APPOINTMENT_CREATE_FIELDS = [
  'contact_id',
  'starts_at',
  'ends_at',
  'professional_name',
  'service',
  'status',
  'notes',
  'all_day',
] as const;

export const APPOINTMENT_PATCH_FIELDS = [
  'starts_at',
  'ends_at',
  'professional_name',
  'service',
  'status',
  'notes',
  'confirmation_sent',
  'all_day',
] as const;

export const APPOINTMENT_LIMITS = {
  professionalMax: 80,
  serviceMax: 120,
  notesMax: 1000,
  minDurationMinutes: 5,
  maxDurationMinutes: 12 * 60,
  minYear: 2000,
  maxYear: 2100,
  maxRangeDays: 62,
  listMax: 500,
} as const;

export type AppointmentWrite = Partial<{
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

export type AppointmentValidation =
  | { ok: true; update: AppointmentWrite }
  | { ok: false; code: string; message: string };

type FieldResult<T> = { ok: true; value: T } | { ok: false; code: string; message: string };

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const HTML_CHARS_REGEX = /[<>]/;
const CONTROL_CHARS_REGEX = /[\u0000-\u001F\u007F]/;
const NOTES_CONTROL_CHARS_REGEX = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/;

const ISO_INSTANT_REGEX =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?(Z|[+-]\d{2}:\d{2})$/;

function fail(code: string, message: string): { ok: false; code: string; message: string } {
  return { ok: false, code, message };
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isEmptyValue(raw: unknown): boolean {
  return raw === null || (typeof raw === 'string' && raw.trim() === '');
}

export function parseInstant(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const value = raw.trim();
  if (!ISO_INSTANT_REGEX.test(value)) return null;
  const ms = Date.parse(value);
  if (!Number.isFinite(ms)) return null;
  const date = new Date(ms);
  const year = date.getUTCFullYear();
  if (year < APPOINTMENT_LIMITS.minYear || year > APPOINTMENT_LIMITS.maxYear) return null;
  return date.toISOString();
}

function cleanSingleLine(raw: unknown, field: string, max: number): FieldResult<string> {
  if (typeof raw !== 'string') return fail('INVALID_FIELD', `O campo ${field} deve ser um texto.`);
  const value = raw.trim().replace(/\s+/g, ' ');
  if (HTML_CHARS_REGEX.test(value) || CONTROL_CHARS_REGEX.test(value)) {
    return fail('INVALID_FIELD', `O campo ${field} contém caracteres não permitidos.`);
  }
  if (value.length > max) {
    return fail('INVALID_FIELD', `O campo ${field} deve ter no máximo ${max} caracteres.`);
  }
  return { ok: true, value };
}

/**
 * Fim depois do início e duração entre 5 minutos e 12 horas.
 * Quando allDay é true, só exige ends_at >= starts_at (dia inteiro).
 */
export function checkTimeRange(
  startsAt: string,
  endsAt: string,
  allDay = false,
): { ok: true } | { ok: false; code: string; message: string } {
  const diffMinutes = (Date.parse(endsAt) - Date.parse(startsAt)) / 60000;
  if (allDay) {
    if (!(diffMinutes >= 0)) {
      return fail('INVALID_TIME_RANGE', 'O horário de término não pode ser antes do início.');
    }
    return { ok: true };
  }
  if (!(diffMinutes > 0)) {
    return fail('INVALID_TIME_RANGE', 'O horário de término deve ser depois do início.');
  }
  if (diffMinutes < APPOINTMENT_LIMITS.minDurationMinutes) {
    return fail(
      'INVALID_TIME_RANGE',
      `A duração mínima é de ${APPOINTMENT_LIMITS.minDurationMinutes} minutos.`,
    );
  }
  if (diffMinutes > APPOINTMENT_LIMITS.maxDurationMinutes) {
    return fail('INVALID_TIME_RANGE', 'A duração máxima é de 12 horas.');
  }
  return { ok: true };
}

function validateFields(
  body: Record<string, unknown>,
  mode: 'create' | 'patch',
): AppointmentValidation {
  // ▼▼▼ CORRIGIDO: Set<string> em vez de Set<literal>
  const allowed = new Set<string>(
    mode === 'create' ? APPOINTMENT_CREATE_FIELDS : APPOINTMENT_PATCH_FIELDS,
  );
  // ▲▲▲ FIM CORREÇÃO

  for (const key of Object.keys(body)) {
    if (key === 'company_id' || key === 'companyId' || key === 'id') {
      return fail('UNKNOWN_FIELD', 'O identificador não pode ser enviado no corpo da requisição.');
    }
    if (!allowed.has(key)) {
      return fail('UNKNOWN_FIELD', `Campo não permitido: ${key.slice(0, 40)}.`);
    }
  }

  const update: AppointmentWrite = {};

  // all_day primeiro: influencia a validação de tempo
  if ('all_day' in body) {
    if (typeof body.all_day !== 'boolean') {
      return fail('INVALID_FIELD', 'O campo all_day deve ser verdadeiro ou falso.');
    }
    update.all_day = body.all_day;
  }

  if (mode === 'create') {
    if (typeof body.contact_id !== 'string' || !UUID_REGEX.test(body.contact_id.trim())) {
      return fail('INVALID_FIELD', 'Escolha o cliente do agendamento.');
    }
    update.contact_id = body.contact_id.trim();
  }

  if ('starts_at' in body || mode === 'create') {
    const starts = parseInstant(body.starts_at);
    if (!starts) {
      return fail(
        'INVALID_TIME',
        'Horário de início inválido. Use data e hora com fuso, por exemplo 2026-12-01T14:00:00-03:00.',
      );
    }
    update.starts_at = starts;
  }
  if ('ends_at' in body || mode === 'create') {
    const ends = parseInstant(body.ends_at);
    if (!ends) {
      return fail(
        'INVALID_TIME',
        'Horário de término inválido. Use data e hora com fuso, por exemplo 2026-12-01T14:30:00-03:00.',
      );
    }
    update.ends_at = ends;
  }

  // all_day pode vir como true no create; no patch, pode vir só o all_day
  const effectiveAllDay = update.all_day === true;

  if (update.starts_at && update.ends_at) {
    const range = checkTimeRange(update.starts_at, update.ends_at, effectiveAllDay);
    if (range.ok === false) return fail(range.code, range.message);
  }

  if ('professional_name' in body) {
    if (isEmptyValue(body.professional_name)) {
      update.professional_name = null;
    } else {
      const r = cleanSingleLine(body.professional_name, 'profissional', APPOINTMENT_LIMITS.professionalMax);
      if (r.ok === false) return fail(r.code, r.message);
      update.professional_name = r.value;
    }
  }
  if ('service' in body) {
    if (isEmptyValue(body.service)) {
      update.service = null;
    } else {
      const r = cleanSingleLine(body.service, 'serviço ou motivo', APPOINTMENT_LIMITS.serviceMax);
      if (r.ok === false) return fail(r.code, r.message);
      update.service = r.value;
    }
  }
  if ('status' in body) {
    if (typeof body.status !== 'string' || !(APPOINTMENT_STATUSES as readonly string[]).includes(body.status)) {
      return fail('INVALID_STATUS', `Status inválido. Use: ${APPOINTMENT_STATUSES.join(', ')}.`);
    }
    update.status = body.status as AppointmentStatus;
  }
  if ('notes' in body) {
    if (isEmptyValue(body.notes)) {
      update.notes = null;
    } else if (typeof body.notes !== 'string') {
      return fail('INVALID_FIELD', 'O campo observações deve ser um texto.');
    } else {
      const notes = body.notes.replace(/\r\n/g, '\n').trim();
      if (NOTES_CONTROL_CHARS_REGEX.test(notes)) {
        return fail('INVALID_FIELD', 'O campo observações contém caracteres não permitidos.');
      }
      if (notes.length > APPOINTMENT_LIMITS.notesMax) {
        return fail('INVALID_FIELD', `As observações devem ter no máximo ${APPOINTMENT_LIMITS.notesMax} caracteres.`);
      }
      update.notes = notes;
    }
  }
  if ('confirmation_sent' in body) {
    if (typeof body.confirmation_sent !== 'boolean') {
      return fail('INVALID_FIELD', 'O campo confirmation_sent deve ser verdadeiro ou falso.');
    }
    update.confirmation_sent = body.confirmation_sent;
  }

  return { ok: true, update };
}

export function validateAppointmentCreate(body: unknown): AppointmentValidation {
  if (!isPlainObject(body)) {
    return fail('INVALID_BODY', 'Envie um objeto JSON com os dados do agendamento.');
  }
  return validateFields(body, 'create');
}

export function validateAppointmentPatch(body: unknown): AppointmentValidation {
  if (!isPlainObject(body)) {
    return fail('INVALID_BODY', 'Envie um objeto JSON com os campos a alterar.');
  }
  if (Object.keys(body).length === 0) {
    return fail('EMPTY_PATCH', 'Nenhum campo para alterar foi enviado.');
  }
  return validateFields(body, 'patch');
}

export type AppointmentListQuery = {
  from: string;
  to: string;
  status: AppointmentStatus | 'all';
  contactId: string | null;
};

export type AppointmentListQueryResult =
  | { ok: true; query: AppointmentListQuery }
  | { ok: false; code: string; message: string };

export function parseAppointmentListQuery(raw: Record<string, unknown> | undefined): AppointmentListQueryResult {
  const input = raw || {};
  const first = (v: unknown) => (Array.isArray(v) ? v[0] : v);

  const from = parseInstant(first(input.from));
  const to = parseInstant(first(input.to));
  if (!from || !to) {
    return fail('INVALID_RANGE', 'Informe o período com from e to (data e hora com fuso).');
  }
  const days = (Date.parse(to) - Date.parse(from)) / 86400000;
  if (!(days > 0)) return fail('INVALID_RANGE', 'O fim do período deve ser depois do início.');
  if (days > APPOINTMENT_LIMITS.maxRangeDays) {
    return fail('INVALID_RANGE', `O período pode ter no máximo ${APPOINTMENT_LIMITS.maxRangeDays} dias.`);
  }

  const statusRaw = first(input.status);
  let status: AppointmentStatus | 'all' = 'all';
  if (statusRaw !== undefined && statusRaw !== '' && statusRaw !== 'all') {
    if (typeof statusRaw !== 'string' || !(APPOINTMENT_STATUSES as readonly string[]).includes(statusRaw)) {
      return fail('INVALID_STATUS', 'Status inválido no filtro.');
    }
    status = statusRaw as AppointmentStatus;
  }

  const contactRaw = first(input.contact_id);
  let contactId: string | null = null;
  if (contactRaw !== undefined && contactRaw !== '') {
    if (typeof contactRaw !== 'string' || !UUID_REGEX.test(contactRaw.trim())) {
      return fail('INVALID_FIELD', 'Identificador de cliente inválido no filtro.');
    }
    contactId = contactRaw.trim();
  }

  return { ok: true, query: { from, to, status, contactId } };
}