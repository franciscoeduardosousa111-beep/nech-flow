// Validação pura dos dados cadastrais da empresa (F1).
// Sem acesso a banco e sem imports do servidor: pode ser testada sem rede.

export const COMPANY_VERTICALS = [
  'odontologia',
  'medicina',
  'veterinaria',
  'fisioterapia',
  'psicologia',
  'estetica',
  'restaurante',
  'padaria',
  'loja',
  'servicos',
] as const;

export type CompanyVerticalKey = (typeof COMPANY_VERTICALS)[number];

export const COMPANY_SETTINGS_EDITABLE_FIELDS = [
  'name',
  'display_name',
  'document',
  'responsible_name',
  'opening_time',
  'closing_time',
  'timezone',
  'vertical',
] as const;

export type CompanySettingsField = (typeof COMPANY_SETTINGS_EDITABLE_FIELDS)[number];

export type CompanySettingsUpdate = Partial<{
  name: string;
  display_name: string | null;
  document: string | null;
  responsible_name: string | null;
  opening_time: string | null;
  closing_time: string | null;
  timezone: string;
  vertical: CompanyVerticalKey;
}>;

export type CompanySettingsValidation =
  | { ok: true; update: CompanySettingsUpdate }
  | { ok: false; code: string; message: string };

const TIME_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;
const HTML_CHARS_REGEX = /[<>]/;
const CONTROL_CHARS_REGEX = /[\u0000-\u001F\u007F]/;
const DOCUMENT_REGEX = /^[0-9A-Za-z./\- ]+$/;

function fail(code: string, message: string): CompanySettingsValidation {
  return { ok: false, code, message };
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Postgres devolve TIME como "HH:MM:SS"; a API usa "HH:MM". */
export function normalizeTimeValue(value: unknown): string | null {
  if (typeof value !== 'string' || value.trim() === '') return null;
  return value.trim().slice(0, 5);
}

export function isValidIanaTimezone(value: string): boolean {
  if (typeof value !== 'string' || value.length === 0 || value.length > 64) return false;
  try {
    new Intl.DateTimeFormat('pt-BR', { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

function cleanText(
  raw: unknown,
  field: string,
  maxLength: number
): { ok: true; value: string } | { ok: false; code: string; message: string } {
  if (typeof raw !== 'string') {
    return { ok: false, code: 'INVALID_FIELD', message: `O campo ${field} deve ser um texto.` };
  }
  const value = raw.trim().replace(/\s+/g, ' ');
  if (HTML_CHARS_REGEX.test(value) || CONTROL_CHARS_REGEX.test(value)) {
    return { ok: false, code: 'INVALID_FIELD', message: `O campo ${field} contém caracteres não permitidos.` };
  }
  if (value.length > maxLength) {
    return {
      ok: false,
      code: 'INVALID_FIELD',
      message: `O campo ${field} deve ter no máximo ${maxLength} caracteres.`,
    };
  }
  return { ok: true, value };
}

/**
 * Valida o corpo de um PATCH de configurações da empresa.
 * `current` traz os horários já gravados, para comparar quando só um deles muda.
 */
export function validateCompanySettingsPatch(
  body: unknown,
  current?: { opening_time?: unknown; closing_time?: unknown }
): CompanySettingsValidation {
  if (!isPlainObject(body)) {
    return fail('INVALID_BODY', 'Envie um objeto JSON com os campos a alterar.');
  }

  const keys = Object.keys(body);
  if (keys.length === 0) {
    return fail('EMPTY_PATCH', 'Nenhum campo para alterar foi enviado.');
  }

  const allowed = new Set<string>(COMPANY_SETTINGS_EDITABLE_FIELDS);
  for (const key of keys) {
    if (key === 'company_id' || key === 'companyId' || key === 'id') {
      return fail('UNKNOWN_FIELD', 'O identificador da empresa não pode ser enviado no corpo da requisição.');
    }
    if (!allowed.has(key)) {
      return fail('UNKNOWN_FIELD', `Campo não permitido: ${key.slice(0, 40)}.`);
    }
  }

  const update: CompanySettingsUpdate = {};

  if ('name' in body) {
    const r = cleanText(body.name, 'name', 120);
    if (r.ok === false) return fail(r.code, r.message);
    if (r.value.length < 2) return fail('INVALID_FIELD', 'O nome da empresa deve ter pelo menos 2 caracteres.');
    update.name = r.value;
  }

  for (const [field, max] of [
    ['display_name', 120],
    ['responsible_name', 120],
  ] as const) {
    if (field in body) {
      const raw = body[field];
      if (raw === null) {
        update[field] = null;
      } else {
        const r = cleanText(raw, field, max);
        if (r.ok === false) return fail(r.code, r.message);
        update[field] = r.value === '' ? null : r.value;
      }
    }
  }

  if ('document' in body) {
    const raw = body.document;
    if (raw === null) {
      update.document = null;
    } else {
      const r = cleanText(raw, 'document', 32);
      if (r.ok === false) return fail(r.code, r.message);
      if (r.value !== '' && !DOCUMENT_REGEX.test(r.value)) {
        return fail('INVALID_FIELD', 'O documento aceita apenas letras, números, ponto, barra, hífen e espaço.');
      }
      update.document = r.value === '' ? null : r.value;
    }
  }

  for (const field of ['opening_time', 'closing_time'] as const) {
    if (field in body) {
      const raw = body[field];
      if (raw === null || raw === '') {
        update[field] = null;
      } else if (typeof raw === 'string' && TIME_REGEX.test(raw.trim())) {
        update[field] = raw.trim();
      } else {
        return fail('INVALID_TIME', `O campo ${field} deve estar no formato HH:MM (00:00 a 23:59).`);
      }
    }
  }

  const effectiveOpening =
    'opening_time' in update ? update.opening_time : normalizeTimeValue(current?.opening_time);
  const effectiveClosing =
    'closing_time' in update ? update.closing_time : normalizeTimeValue(current?.closing_time);
  if (effectiveOpening && effectiveClosing && effectiveOpening >= effectiveClosing) {
    return fail('INVALID_BUSINESS_HOURS', 'O horário de abertura deve ser anterior ao de fechamento.');
  }

  if ('timezone' in body) {
    const raw = body.timezone;
    if (typeof raw !== 'string' || !isValidIanaTimezone(raw.trim())) {
      return fail('INVALID_TIMEZONE', 'Fuso horário inválido. Use um nome como America/Sao_Paulo.');
    }
    update.timezone = raw.trim();
  }

  if ('vertical' in body) {
    const raw = body.vertical;
    if (typeof raw !== 'string' || !(COMPANY_VERTICALS as readonly string[]).includes(raw)) {
      return fail('INVALID_VERTICAL', 'Segmento inválido.');
    }
    update.vertical = raw as CompanyVerticalKey;
  }

  return { ok: true, update };
}
