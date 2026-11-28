// Validação pura da ficha de cliente (F2): paciente, tutor ou cliente.
// Sem acesso a banco e sem imports do servidor: pode ser testada sem rede.
// Nunca registre nome, telefone, CPF ou observações em logs.

export const CUSTOMER_STATUSES = ['active', 'archived'] as const;
export type CustomerStatus = (typeof CUSTOMER_STATUSES)[number];

export const CUSTOMER_EDITABLE_FIELDS = [
  'name',
  'phone',
  'email',
  'birth_date',
  'document',
  'notes',
  'status',
  'tags',
] as const;

export type CustomerField = (typeof CUSTOMER_EDITABLE_FIELDS)[number];

export const CUSTOMER_LIMITS = {
  nameMin: 2,
  nameMax: 120,
  emailMax: 254,
  notesMax: 2000,
  tagsMax: 10,
  tagMax: 30,
  searchMax: 80,
  pageSizeMax: 50,
  pageSizeDefault: 20,
} as const;

export type CustomerWrite = Partial<{
  name: string;
  phone: string | null;
  email: string | null;
  birth_date: string | null;
  document: string | null;
  notes: string | null;
  status: CustomerStatus;
  tags: string[];
}>;

export type CustomerValidation =
  | { ok: true; update: CustomerWrite }
  | { ok: false; code: string; message: string };

type FieldResult<T> = { ok: true; value: T } | { ok: false; code: string; message: string };

const HTML_CHARS_REGEX = /[<>]/;
const CONTROL_CHARS_REGEX = /[\u0000-\u001F\u007F]/;
// Para observações: permite quebra de linha (\n), retorno (\r) e tabulação (\t).
const NOTES_CONTROL_CHARS_REGEX = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/;
const EMAIL_REGEX = /^[^\s@<>(),;:"]+@[^\s@<>(),;:"]+\.[^\s@<>(),;:"]{2,}$/;
const DATE_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/;

function fail(code: string, message: string): { ok: false; code: string; message: string } {
  return { ok: false, code, message };
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isEmptyValue(raw: unknown): boolean {
  return raw === null || (typeof raw === 'string' && raw.trim() === '');
}

/**
 * Telefone: só dígitos, com DDI 55 quando faltar.
 * Aceita celular (DDD + 9 dígitos) e fixo (DDD + 8 dígitos) do Brasil, e números
 * internacionais de 12 a 15 dígitos. Devolve null se não for válido.
 */
export function normalizePhone(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const explicitInternational = raw.trim().startsWith('+');
  let digits = raw.replace(/\D/g, '');
  if (digits.length === 0) return null;

  // Com "+" na frente o DDI já foi informado: números fora do Brasil têm de 8 a 15 dígitos.
  if (explicitInternational) {
    if (digits.startsWith('55')) {
      return digits.length >= 12 && digits.length <= 13 && isBrazilianNational(digits.slice(2)) ? digits : null;
    }
    return digits.length >= 8 && digits.length <= 15 ? digits : null;
  }
  // Tronco "0" de discagem nacional (ex.: 011 91234-5678).
  digits = digits.replace(/^0+/, '');

  if (digits.length === 10 || digits.length === 11) {
    return isBrazilianNational(digits) ? `55${digits}` : null;
  }
  if (digits.startsWith('55') && (digits.length === 12 || digits.length === 13)) {
    return isBrazilianNational(digits.slice(2)) ? digits : null;
  }
  if (digits.length >= 12 && digits.length <= 15 && !digits.startsWith('55')) {
    return digits;
  }
  return null;
}

function isBrazilianNational(digits: string): boolean {
  if (digits.length !== 10 && digits.length !== 11) return false;
  const ddd = Number(digits.slice(0, 2));
  if (ddd < 11 || ddd > 99) return false;
  // Celular tem 11 dígitos e o terceiro é 9.
  if (digits.length === 11 && digits[2] !== '9') return false;
  // Fixo tem 10 dígitos e o terceiro não é 0 nem 9 (9 é celular antigo sem o nono dígito).
  if (digits.length === 10 && (digits[2] === '0' || digits[2] === '9')) return false;
  return true;
}

/** CPF com dígitos verificadores. Aceita com ou sem pontuação. */
export function isValidCpf(raw: unknown): boolean {
  if (typeof raw !== 'string') return false;
  const digits = raw.replace(/\D/g, '');
  if (digits.length !== 11) return false;
  if (/^(\d)\1{10}$/.test(digits)) return false;
  const calc = (length: number) => {
    let sum = 0;
    for (let i = 0; i < length; i += 1) sum += Number(digits[i]) * (length + 1 - i);
    const rest = (sum * 10) % 11;
    return rest === 10 ? 0 : rest;
  };
  return calc(9) === Number(digits[9]) && calc(10) === Number(digits[10]);
}

/** Data AAAA-MM-DD existente no calendário, de 1900-01-01 até hoje. */
export function isValidBirthDate(raw: unknown, now: Date = new Date()): boolean {
  if (typeof raw !== 'string') return false;
  const m = DATE_REGEX.exec(raw);
  if (!m) return false;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  if (year < 1900 || month < 1 || month > 12 || day < 1) return false;
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  if (day > daysInMonth) return false;
  // Data de hoje em UTC. O Brasil está atrás de UTC, então isto nunca recusa
  // uma data que ainda é "hoje" para o usuário.
  const today = now.toISOString().slice(0, 10);
  return raw <= today;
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

export function normalizeTags(raw: unknown): FieldResult<string[]> {
  if (!Array.isArray(raw)) return fail('INVALID_TAGS', 'As etiquetas devem ser uma lista de textos.');
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of raw) {
    const r = cleanSingleLine(item, 'etiqueta', CUSTOMER_LIMITS.tagMax);
    if (r.ok === false) return fail('INVALID_TAGS', r.message);
    if (r.value === '') continue;
    const key = r.value.toLocaleLowerCase('pt-BR');
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(r.value);
  }
  if (out.length > CUSTOMER_LIMITS.tagsMax) {
    return fail('INVALID_TAGS', `Use no máximo ${CUSTOMER_LIMITS.tagsMax} etiquetas.`);
  }
  return { ok: true, value: out };
}

function validateFields(
  body: Record<string, unknown>,
  mode: 'create' | 'patch',
  now: Date
): CustomerValidation {
  const allowed = new Set<string>(CUSTOMER_EDITABLE_FIELDS);
  for (const key of Object.keys(body)) {
    if (key === 'company_id' || key === 'companyId' || key === 'id') {
      return fail('UNKNOWN_FIELD', 'O identificador não pode ser enviado no corpo da requisição.');
    }
    if (!allowed.has(key)) {
      return fail('UNKNOWN_FIELD', `Campo não permitido: ${key.slice(0, 40)}.`);
    }
  }

  const update: CustomerWrite = {};

  if ('name' in body) {
    const r = cleanSingleLine(body.name, 'nome', CUSTOMER_LIMITS.nameMax);
    if (r.ok === false) return fail(r.code, r.message);
    if (r.value.length < CUSTOMER_LIMITS.nameMin) {
      return fail('INVALID_FIELD', `O nome deve ter pelo menos ${CUSTOMER_LIMITS.nameMin} caracteres.`);
    }
    update.name = r.value;
  } else if (mode === 'create') {
    return fail('INVALID_FIELD', 'O nome é obrigatório.');
  }

  if ('phone' in body) {
    if (isEmptyValue(body.phone)) {
      update.phone = null;
    } else {
      const phone = normalizePhone(body.phone);
      if (!phone) {
        return fail('INVALID_PHONE', 'Telefone inválido. Informe DDD e número, por exemplo (88) 99999-9999.');
      }
      update.phone = phone;
    }
  }

  if ('email' in body) {
    if (isEmptyValue(body.email)) {
      update.email = null;
    } else {
      const r = cleanSingleLine(body.email, 'e-mail', CUSTOMER_LIMITS.emailMax);
      if (r.ok === false) return fail(r.code, r.message);
      const email = r.value.toLowerCase();
      if (!EMAIL_REGEX.test(email)) return fail('INVALID_EMAIL', 'E-mail inválido.');
      update.email = email;
    }
  }

  if ('birth_date' in body) {
    if (isEmptyValue(body.birth_date)) {
      update.birth_date = null;
    } else if (typeof body.birth_date === 'string' && isValidBirthDate(body.birth_date.trim(), now)) {
      update.birth_date = body.birth_date.trim();
    } else {
      return fail(
        'INVALID_BIRTH_DATE',
        'Data de nascimento inválida. Use AAAA-MM-DD, entre 1900 e hoje, sem data futura.'
      );
    }
  }

  if ('document' in body) {
    if (isEmptyValue(body.document)) {
      update.document = null;
    } else if (typeof body.document === 'string' && isValidCpf(body.document)) {
      update.document = body.document.replace(/\D/g, '');
    } else {
      return fail('INVALID_DOCUMENT', 'CPF inválido. Confira os 11 dígitos.');
    }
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
      if (notes.length > CUSTOMER_LIMITS.notesMax) {
        return fail('INVALID_FIELD', `As observações devem ter no máximo ${CUSTOMER_LIMITS.notesMax} caracteres.`);
      }
      update.notes = notes;
    }
  }

  if ('status' in body) {
    if (typeof body.status !== 'string' || !(CUSTOMER_STATUSES as readonly string[]).includes(body.status)) {
      return fail('INVALID_STATUS', 'Status inválido. Use active ou archived.');
    }
    update.status = body.status as CustomerStatus;
  }

  if ('tags' in body) {
    const r = normalizeTags(body.tags);
    if (r.ok === false) return fail(r.code, r.message);
    update.tags = r.value;
  }

  return { ok: true, update };
}

/** Corpo do POST: nome obrigatório; status, se vier, também é validado. */
export function validateCustomerCreate(body: unknown, now: Date = new Date()): CustomerValidation {
  if (!isPlainObject(body)) return fail('INVALID_BODY', 'Envie um objeto JSON com os dados do cadastro.');
  return validateFields(body, 'create', now);
}

/** Corpo do PATCH: ao menos um campo, todos opcionais. */
export function validateCustomerPatch(body: unknown, now: Date = new Date()): CustomerValidation {
  if (!isPlainObject(body)) return fail('INVALID_BODY', 'Envie um objeto JSON com os campos a alterar.');
  if (Object.keys(body).length === 0) return fail('EMPTY_PATCH', 'Nenhum campo para alterar foi enviado.');
  return validateFields(body, 'patch', now);
}

export type CustomerListQuery = {
  q: string;
  status: CustomerStatus | 'all';
  page: number;
  pageSize: number;
};

/** Normaliza os parâmetros da listagem (query string). Nunca lança: usa padrões seguros. */
export function parseCustomerListQuery(raw: Record<string, unknown> | undefined): CustomerListQuery {
  const input = raw || {};
  const first = (v: unknown) => (Array.isArray(v) ? v[0] : v);

  const qRaw = first(input.q);
  const q = typeof qRaw === 'string' ? sanitizeSearchTerm(qRaw) : '';

  const statusRaw = first(input.status);
  const status: CustomerStatus | 'all' =
    statusRaw === 'archived' || statusRaw === 'all' || statusRaw === 'active' ? statusRaw : 'active';

  const pageNum = Number.parseInt(String(first(input.page) ?? ''), 10);
  const page = Number.isFinite(pageNum) && pageNum >= 1 ? Math.min(pageNum, 100000) : 1;

  const sizeNum = Number.parseInt(String(first(input.pageSize) ?? ''), 10);
  const pageSize =
    Number.isFinite(sizeNum) && sizeNum >= 1
      ? Math.min(sizeNum, CUSTOMER_LIMITS.pageSizeMax)
      : CUSTOMER_LIMITS.pageSizeDefault;

  return { q, status, page, pageSize };
}

/**
 * Deixa só letras, números, espaço e @ . + - no termo de busca.
 * Troca por espaço vírgula, parênteses, %, _ e barra invertida, que têm significado
 * especial nos filtros do PostgREST e no LIKE.
 */
export function sanitizeSearchTerm(raw: string): string {
  return raw
    .normalize('NFC')
    .replace(/[^\p{L}\p{N} @.+\-]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, CUSTOMER_LIMITS.searchMax);
}

/**
 * Monta o filtro `or` do PostgREST para a busca por nome, e-mail e telefone.
 * Devolve null se o termo for vazio. Entrada já deve ter passado por sanitizeSearchTerm.
 */
export function buildCustomerSearchFilter(term: string): string | null {
  const safe = sanitizeSearchTerm(term);
  if (!safe) return null;
  const parts = [`name.ilike.%${safe}%`, `email.ilike.%${safe}%`];
  const digits = safe.replace(/\D/g, '');
  if (digits.length >= 3) parts.push(`phone.ilike.%${digits}%`);
  return parts.join(',');
}
