// Validação pura do fechamento de caixa (F6, fatia 2).
// Sem acesso a banco e sem imports do servidor: pode ser testada sem rede.
// Valores são sempre CENTAVOS inteiros (R$ 10,50 = 1050). Nunca registre
// conta, motivo ou valores em logs.

export const CASH_STATUSES = ['open', 'closed'] as const;
export type CashRegisterStatus = (typeof CASH_STATUSES)[number];

export const CASH_MOVEMENT_KINDS = ['contribution', 'withdrawal'] as const;
export type CashMovementKind = (typeof CASH_MOVEMENT_KINDS)[number];

export const CASH_OPEN_FIELDS = ['account', 'initial_cents'] as const;
export const CASH_MOVEMENT_FIELDS = ['kind', 'amount_cents', 'reason'] as const;
export const CASH_CLOSE_FIELDS = ['counted_cents'] as const;

export const CASH_LIMITS = {
  accountMax: 60,
  reasonMax: 150,
  amountMaxCents: 10_000_000_000,
  listMax: 200,
} as const;

export type CashOpenInput = { account: string; initial_cents: number };
export type CashMovementInput = { kind: CashMovementKind; amount_cents: number; reason: string };
export type CashCloseInput = { counted_cents: number };

type Failure = { ok: false; code: string; message: string };
export type CashValidation<T> = { ok: true; value: T } | Failure;

const HTML_CHARS_REGEX = /[<>]/;
const CONTROL_CHARS_REGEX = /[\u0000-\u001F\u007F]/;

function fail(code: string, message: string): Failure {
  return { ok: false, code, message };
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function checkFields(body: Record<string, unknown>, allowed: readonly string[]): Failure | null {
  for (const key of Object.keys(body)) {
    if (key === 'company_id' || key === 'companyId' || key === 'id') {
      return fail('UNKNOWN_FIELD', 'O identificador não pode ser enviado no corpo da requisição.');
    }
    if (!allowed.includes(key)) {
      return fail('UNKNOWN_FIELD', `Campo não permitido: ${key.slice(0, 40)}.`);
    }
  }
  return null;
}

/** Centavos inteiros seguros entre min e o máximo. Texto e decimais são recusados. */
export function parseCents(raw: unknown, min: number): number | null {
  if (typeof raw !== 'number' || !Number.isSafeInteger(raw)) return null;
  if (raw < min || raw > CASH_LIMITS.amountMaxCents) return null;
  return raw;
}

function cleanText(raw: unknown, label: string, max: number): { ok: true; value: string } | Failure {
  if (typeof raw !== 'string') return fail('INVALID_FIELD', `Informe ${label}.`);
  const value = raw.trim().replace(/\s+/g, ' ');
  if (value.length === 0) return fail('INVALID_FIELD', `Informe ${label}.`);
  if (HTML_CHARS_REGEX.test(value) || CONTROL_CHARS_REGEX.test(value)) {
    return fail('INVALID_FIELD', `O campo ${label} contém caracteres não permitidos.`);
  }
  if (value.length > max) {
    return fail('INVALID_FIELD', `O campo ${label} deve ter no máximo ${max} caracteres.`);
  }
  return { ok: true, value };
}

/** Abertura: conta (1 a 60) e saldo inicial em centavos (zero é permitido). */
export function validateCashOpen(body: unknown): CashValidation<CashOpenInput> {
  if (!isPlainObject(body)) return fail('INVALID_BODY', 'Envie um objeto JSON com a conta e o saldo inicial.');
  const unexpected = checkFields(body, CASH_OPEN_FIELDS);
  if (unexpected) return unexpected;

  const account = cleanText(body.account, 'a conta', CASH_LIMITS.accountMax);
  if (account.ok === false) return account;

  const initial = parseCents(body.initial_cents, 0);
  if (initial === null) {
    return fail('INVALID_AMOUNT', 'Saldo inicial inválido. Informe o valor em centavos, inteiro e zero ou maior.');
  }
  return { ok: true, value: { account: account.value, initial_cents: initial } };
}

/** Aporte ou retirada: tipo, valor em centavos (maior que zero) e motivo (1 a 150). */
export function validateCashMovement(body: unknown): CashValidation<CashMovementInput> {
  if (!isPlainObject(body)) return fail('INVALID_BODY', 'Envie um objeto JSON com o tipo, o valor e o motivo.');
  const unexpected = checkFields(body, CASH_MOVEMENT_FIELDS);
  if (unexpected) return unexpected;

  if (typeof body.kind !== 'string' || !(CASH_MOVEMENT_KINDS as readonly string[]).includes(body.kind)) {
    return fail('INVALID_KIND', 'Informe se é aporte (contribution) ou retirada (withdrawal).');
  }
  const amount = parseCents(body.amount_cents, 1);
  if (amount === null) {
    return fail('INVALID_AMOUNT', 'Valor inválido. Informe o valor em centavos, inteiro e maior que zero.');
  }
  const reason = cleanText(body.reason, 'o motivo', CASH_LIMITS.reasonMax);
  if (reason.ok === false) return reason;

  return { ok: true, value: { kind: body.kind as CashMovementKind, amount_cents: amount, reason: reason.value } };
}

/** Fechamento: só o valor contado (zero é permitido). O valor do sistema é calculado no banco. */
export function validateCashClose(body: unknown): CashValidation<CashCloseInput> {
  if (!isPlainObject(body)) return fail('INVALID_BODY', 'Envie um objeto JSON com o valor contado.');
  const unexpected = checkFields(body, CASH_CLOSE_FIELDS);
  if (unexpected) return unexpected;

  const counted = parseCents(body.counted_cents, 0);
  if (counted === null) {
    return fail('INVALID_AMOUNT', 'Valor contado inválido. Informe o valor em centavos, inteiro e zero ou maior.');
  }
  return { ok: true, value: { counted_cents: counted } };
}

export type CashListQuery = { status: CashRegisterStatus | 'all' };

export function parseCashListQuery(
  raw: Record<string, unknown> | undefined
): { ok: true; query: CashListQuery } | Failure {
  const input = raw || {};
  const first = (v: unknown) => (Array.isArray(v) ? v[0] : v);
  const statusRaw = first(input.status);
  if (statusRaw === undefined || statusRaw === '' || statusRaw === 'all') {
    return { ok: true, query: { status: 'all' } };
  }
  if (typeof statusRaw !== 'string' || !(CASH_STATUSES as readonly string[]).includes(statusRaw)) {
    return fail('INVALID_STATUS', 'Situação inválida no filtro. Use open, closed ou all.');
  }
  return { ok: true, query: { status: statusRaw as CashRegisterStatus } };
}

/** Códigos de erro de regra do banco (SQLSTATE próprio, ver migração 016) -> status e mensagem. */
export const CASH_DB_ERRORS: Record<string, { status: number; code: string; message: string }> = {
  NF001: { status: 409, code: 'CASH_ALREADY_OPEN', message: 'Já existe um caixa aberto para esta conta.' },
  NF002: { status: 409, code: 'CASH_CLOSED', message: 'Este caixa está fechado.' },
  NF003: { status: 409, code: 'CASH_INSUFFICIENT_BALANCE', message: 'Saldo insuficiente no caixa para esta retirada.' },
  NF004: {
    status: 409,
    code: 'ENTRY_FROZEN',
    message: 'Este lançamento faz parte de um caixa fechado. Para corrigir, registre um novo lançamento.',
  },
  NF005: { status: 404, code: 'CASH_NOT_FOUND', message: 'Caixa não encontrado nesta empresa.' },
  NF006: { status: 403, code: 'CASH_FORBIDDEN', message: 'Seu perfil não pode operar o caixa.' },
  NF007: { status: 400, code: 'CASH_INVALID', message: 'Os dados do caixa não passaram na validação do banco.' },
};
