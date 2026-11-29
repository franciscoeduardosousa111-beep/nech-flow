// Validação pura do financeiro (F6, fatia 1): lançamentos de receita e despesa.
// Sem acesso a banco e sem imports do servidor: pode ser testada sem rede.
// Valores são sempre CENTAVOS inteiros (R$ 10,50 = 1050). Nunca registre
// descrição ou observações em logs.

export const FINANCIAL_KINDS = ['income', 'expense'] as const;
export type FinancialKind = (typeof FINANCIAL_KINDS)[number];

export const FINANCIAL_STATUSES = ['planned', 'paid', 'cancelled'] as const;
export type FinancialStatus = (typeof FINANCIAL_STATUSES)[number];

export const PAYMENT_METHODS = [
  'cash',
  'pix',
  'credit_card',
  'debit_card',
  'bank_slip',
  'transfer',
  'check',
  'other',
] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const FINANCIAL_CREATE_FIELDS = [
  'kind',
  'description',
  'amount_cents',
  'due_date',
  'status',
  'paid_at',
  'payment_method',
  'category',
  'contact_id',
  'notes',
  'cash_register_id',
] as const;

// No PATCH o tipo (receita/despesa) e o cliente não mudam: para corrigir,
// cancele o lançamento e crie outro.
export const FINANCIAL_PATCH_FIELDS = [
  'description',
  'amount_cents',
  'due_date',
  'status',
  'paid_at',
  'payment_method',
  'category',
  'notes',
  'cash_register_id',
] as const;

export const FINANCIAL_LIMITS = {
  descriptionMax: 120,
  categoryMax: 60,
  notesMax: 500,
  amountMaxCents: 10_000_000_000,
  minYear: 2000,
  maxYear: 2100,
  maxRangeDays: 366,
  listMax: 1000,
} as const;

export type FinancialWrite = Partial<{
  kind: FinancialKind;
  description: string;
  amount_cents: number;
  due_date: string;
  status: FinancialStatus;
  paid_at: string | null;
  payment_method: PaymentMethod | null;
  category: string | null;
  contact_id: string | null;
  notes: string | null;
  /** Caixa em que o recebimento/despesa em dinheiro entrou. Só vale com status paid e meio cash. */
  cash_register_id: string | null;
}>;

export type FinancialValidation =
  | { ok: true; update: FinancialWrite }
  | { ok: false; code: string; message: string };

type Failure = { ok: false; code: string; message: string };
type FieldResult<T> = { ok: true; value: T } | Failure;

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const HTML_CHARS_REGEX = /[<>]/;
const CONTROL_CHARS_REGEX = /[\u0000-\u001F\u007F]/;
const NOTES_CONTROL_CHARS_REGEX = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/;
const DATE_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/;

function fail(code: string, message: string): Failure {
  return { ok: false, code, message };
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isEmptyValue(raw: unknown): boolean {
  return raw === null || (typeof raw === 'string' && raw.trim() === '');
}

/** Data de calendário AAAA-MM-DD válida (sem hora, sem fuso). Devolve null se inválida. */
export function parseDateOnly(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const value = raw.trim();
  const m = DATE_REGEX.exec(value);
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  if (year < FINANCIAL_LIMITS.minYear || year > FINANCIAL_LIMITS.maxYear) return null;
  const d = new Date(Date.UTC(year, month - 1, day));
  if (d.getUTCFullYear() !== year || d.getUTCMonth() !== month - 1 || d.getUTCDate() !== day) return null;
  return value;
}

/** Valor em centavos: número inteiro seguro entre 1 e o máximo. Texto e decimais são recusados. */
export function parseAmountCents(raw: unknown): number | null {
  if (typeof raw !== 'number' || !Number.isSafeInteger(raw)) return null;
  if (raw < 1 || raw > FINANCIAL_LIMITS.amountMaxCents) return null;
  return raw;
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

function validateFields(body: Record<string, unknown>, mode: 'create' | 'patch'): FinancialValidation {
  const allowed = new Set<string>(mode === 'create' ? FINANCIAL_CREATE_FIELDS : FINANCIAL_PATCH_FIELDS);
  for (const key of Object.keys(body)) {
    if (key === 'company_id' || key === 'companyId' || key === 'id') {
      return fail('UNKNOWN_FIELD', 'O identificador não pode ser enviado no corpo da requisição.');
    }
    if (!allowed.has(key)) {
      return fail('UNKNOWN_FIELD', `Campo não permitido: ${key.slice(0, 40)}.`);
    }
  }

  const update: FinancialWrite = {};

  if (mode === 'create') {
    if (typeof body.kind !== 'string' || !(FINANCIAL_KINDS as readonly string[]).includes(body.kind)) {
      return fail('INVALID_KIND', 'Informe se é receita (income) ou despesa (expense).');
    }
    update.kind = body.kind as FinancialKind;
  }

  if (mode === 'create' || 'description' in body) {
    if (typeof body.description !== 'string' || body.description.trim() === '') {
      return fail('INVALID_FIELD', 'Descreva o lançamento.');
    }
    const r = cleanSingleLine(body.description, 'descrição', FINANCIAL_LIMITS.descriptionMax);
    if (r.ok === false) return fail(r.code, r.message);
    update.description = r.value;
  }

  if (mode === 'create' || 'amount_cents' in body) {
    const cents = parseAmountCents(body.amount_cents);
    if (cents === null) {
      return fail('INVALID_AMOUNT', 'Valor inválido. Informe o valor em centavos, inteiro e maior que zero.');
    }
    update.amount_cents = cents;
  }

  if (mode === 'create' || 'due_date' in body) {
    const due = parseDateOnly(body.due_date);
    if (!due) return fail('INVALID_DATE', 'Vencimento inválido. Use a data no formato AAAA-MM-DD.');
    update.due_date = due;
  }

  if ('status' in body) {
    if (typeof body.status !== 'string' || !(FINANCIAL_STATUSES as readonly string[]).includes(body.status)) {
      return fail('INVALID_STATUS', `Status inválido. Use: ${FINANCIAL_STATUSES.join(', ')}.`);
    }
    update.status = body.status as FinancialStatus;
  }

  if ('paid_at' in body) {
    if (isEmptyValue(body.paid_at)) {
      update.paid_at = null;
    } else {
      const paid = parseDateOnly(body.paid_at);
      if (!paid) return fail('INVALID_DATE', 'Data de pagamento inválida. Use AAAA-MM-DD.');
      update.paid_at = paid;
    }
  }

  // Regra do pagamento: "pago" exige a data; qualquer outro status não tem data de pagamento.
  if (update.status === 'paid') {
    if (!update.paid_at) {
      return fail('PAID_AT_REQUIRED', 'Informe a data do pagamento para marcar como pago.');
    }
  } else if (update.status !== undefined) {
    if (update.paid_at) {
      return fail('PAID_AT_NOT_ALLOWED', 'Só lançamentos pagos têm data de pagamento.');
    }
    update.paid_at = null;
  }

  if ('payment_method' in body) {
    if (isEmptyValue(body.payment_method)) {
      update.payment_method = null;
    } else if (
      typeof body.payment_method !== 'string' ||
      !(PAYMENT_METHODS as readonly string[]).includes(body.payment_method)
    ) {
      return fail('INVALID_METHOD', `Meio de pagamento inválido. Use: ${PAYMENT_METHODS.join(', ')}.`);
    } else {
      update.payment_method = body.payment_method as PaymentMethod;
    }
  }

  if ('category' in body) {
    if (isEmptyValue(body.category)) {
      update.category = null;
    } else {
      const r = cleanSingleLine(body.category, 'categoria', FINANCIAL_LIMITS.categoryMax);
      if (r.ok === false) return fail(r.code, r.message);
      update.category = r.value;
    }
  }

  if (mode === 'create' && 'contact_id' in body) {
    if (isEmptyValue(body.contact_id)) {
      update.contact_id = null;
    } else if (typeof body.contact_id !== 'string' || !UUID_REGEX.test(body.contact_id.trim())) {
      return fail('INVALID_FIELD', 'Identificador de cliente inválido.');
    } else {
      update.contact_id = body.contact_id.trim();
    }
  }

  if ('cash_register_id' in body) {
    if (isEmptyValue(body.cash_register_id)) {
      update.cash_register_id = null;
    } else if (typeof body.cash_register_id !== 'string' || !UUID_REGEX.test(body.cash_register_id.trim())) {
      return fail('INVALID_FIELD', 'Identificador de caixa inválido.');
    } else {
      update.cash_register_id = body.cash_register_id.trim();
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
      if (notes.length > FINANCIAL_LIMITS.notesMax) {
        return fail('INVALID_FIELD', `As observações devem ter no máximo ${FINANCIAL_LIMITS.notesMax} caracteres.`);
      }
      update.notes = notes;
    }
  }

  // Criação sem status: previsto (ou pago, se já veio com data de pagamento? não: exige status explícito).
  if (mode === 'create') {
    if (update.status === undefined) {
      if (update.paid_at) {
        return fail('PAID_AT_NOT_ALLOWED', 'Só lançamentos pagos têm data de pagamento. Envie também status = paid.');
      }
      update.status = 'planned';
      update.paid_at = null;
    }
  }

  // Ligação ao caixa: só para lançamento pago em dinheiro. No PATCH, o que não foi enviado
  // é conferido pelo repositório contra o lançamento salvo.
  if (update.cash_register_id) {
    if (update.status !== undefined && update.status !== 'paid') {
      return fail('CASH_REQUIRES_PAID_CASH', 'Só um lançamento pago em dinheiro pode entrar em um caixa.');
    }
    if (update.payment_method !== undefined && update.payment_method !== 'cash') {
      return fail('CASH_REQUIRES_PAID_CASH', 'Só um lançamento pago em dinheiro pode entrar em um caixa.');
    }
    if (mode === 'create' && (update.status !== 'paid' || update.payment_method !== 'cash')) {
      return fail('CASH_REQUIRES_PAID_CASH', 'Só um lançamento pago em dinheiro pode entrar em um caixa.');
    }
  }

  return { ok: true, update };
}

/** Corpo do POST: tipo, descrição, valor e vencimento são obrigatórios; status padrão é "planned". */
export function validateFinancialCreate(body: unknown): FinancialValidation {
  if (!isPlainObject(body)) return fail('INVALID_BODY', 'Envie um objeto JSON com os dados do lançamento.');
  return validateFields(body, 'create');
}

/** Corpo do PATCH: ao menos um campo, todos opcionais. */
export function validateFinancialPatch(body: unknown): FinancialValidation {
  if (!isPlainObject(body)) return fail('INVALID_BODY', 'Envie um objeto JSON com os campos a alterar.');
  if (Object.keys(body).length === 0) return fail('EMPTY_PATCH', 'Nenhum campo para alterar foi enviado.');
  return validateFields(body, 'patch');
}

export type FinancialListQuery = {
  from: string;
  to: string;
  kind: FinancialKind | 'all';
  status: FinancialStatus | 'all';
};

export type FinancialListQueryResult =
  | { ok: true; query: FinancialListQuery }
  | { ok: false; code: string; message: string };

/**
 * Parâmetros da listagem: período obrigatório em datas (from e to, ambos inclusivos),
 * de no máximo 366 dias, mais filtros opcionais de tipo e status.
 * Lançamento pago entra pelo dia do pagamento; os demais, pelo vencimento.
 */
export function parseFinancialListQuery(raw: Record<string, unknown> | undefined): FinancialListQueryResult {
  const input = raw || {};
  const first = (v: unknown) => (Array.isArray(v) ? v[0] : v);

  const from = parseDateOnly(first(input.from));
  const to = parseDateOnly(first(input.to));
  if (!from || !to) return fail('INVALID_RANGE', 'Informe o período com from e to (AAAA-MM-DD).');
  const days = (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86400000;
  if (days < 0) return fail('INVALID_RANGE', 'O fim do período não pode ser antes do início.');
  if (days + 1 > FINANCIAL_LIMITS.maxRangeDays) {
    return fail('INVALID_RANGE', `O período pode ter no máximo ${FINANCIAL_LIMITS.maxRangeDays} dias.`);
  }

  const kindRaw = first(input.kind);
  let kind: FinancialKind | 'all' = 'all';
  if (kindRaw !== undefined && kindRaw !== '' && kindRaw !== 'all') {
    if (typeof kindRaw !== 'string' || !(FINANCIAL_KINDS as readonly string[]).includes(kindRaw)) {
      return fail('INVALID_KIND', 'Tipo inválido no filtro.');
    }
    kind = kindRaw as FinancialKind;
  }

  const statusRaw = first(input.status);
  let status: FinancialStatus | 'all' = 'all';
  if (statusRaw !== undefined && statusRaw !== '' && statusRaw !== 'all') {
    if (typeof statusRaw !== 'string' || !(FINANCIAL_STATUSES as readonly string[]).includes(statusRaw)) {
      return fail('INVALID_STATUS', 'Status inválido no filtro.');
    }
    status = statusRaw as FinancialStatus;
  }

  return { ok: true, query: { from, to, kind, status } };
}
