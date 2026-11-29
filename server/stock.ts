// Validação pura do Estoque (produtos e movimentos).
// Sem acesso a banco e sem imports do servidor: pode ser testada sem rede.
// Quantidades são números inteiros. Não registre nomes de produto em logs.

import { STOCK_KINDS, STOCK_UNITS, type StockKind, type StockUnit } from '../src/lib/stockTypes';

export const STOCK_LIMITS = {
  nameMax: 80,
  reasonMax: 120,
  quantityMin: 1,
  quantityMax: 1_000_000_000,
  itemsMax: 500,
  movementsMax: 100,
} as const;

export const STOCK_ITEM_CREATE_FIELDS = ['name', 'unit'] as const;
export const STOCK_ITEM_PATCH_FIELDS = ['name', 'is_active'] as const;
export const STOCK_MOVEMENT_FIELDS = ['item_id', 'kind', 'quantity', 'reason'] as const;
export const STOCK_MOVEMENT_QUERY_FIELDS = ['item_id'] as const;

export type StockItemCreateInput = { name: string; unit: StockUnit };
export type StockItemPatchInput = { name?: string; is_active?: boolean };
export type StockMovementInput = { item_id: string; kind: StockKind; quantity: number; reason: string | null };

type Failure = { ok: false; code: string; message: string };
export type StockValidation<T> = { ok: true; value: T } | Failure;

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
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
    if (key === 'balance' || key === 'created_by') {
      return fail('UNKNOWN_FIELD', 'Este campo é calculado pelo sistema e não pode ser enviado.');
    }
    if (key === 'unit' && !allowed.includes('unit')) {
      return fail('STOCK_UNIT_LOCKED', 'A unidade do produto não pode ser alterada. Desative o produto e cadastre outro.');
    }
    if (!allowed.includes(key)) {
      return fail('UNKNOWN_FIELD', `Campo não permitido: ${key.slice(0, 40)}.`);
    }
  }
  return null;
}

export function isStockUuid(value: unknown): value is string {
  return typeof value === 'string' && UUID_REGEX.test(value);
}

/** Texto curto limpo: sem espaços nas pontas nem repetidos, sem < > nem controle. */
function cleanText(raw: unknown, max: number, label: string): { ok: true; value: string } | Failure {
  if (typeof raw !== 'string') return fail('INVALID_FIELD', `Informe ${label}.`);
  const value = raw.trim().replace(/\s+/g, ' ');
  if (value.length === 0) return fail('INVALID_FIELD', `Informe ${label}.`);
  if (HTML_CHARS_REGEX.test(value) || CONTROL_CHARS_REGEX.test(value)) {
    return fail('INVALID_FIELD', `${label.charAt(0).toUpperCase()}${label.slice(1)} contém caracteres não permitidos.`);
  }
  if (value.length > max) {
    return fail('INVALID_FIELD', `${label.charAt(0).toUpperCase()}${label.slice(1)} deve ter no máximo ${max} caracteres.`);
  }
  return { ok: true, value };
}

export function cleanItemName(raw: unknown): { ok: true; value: string } | Failure {
  return cleanText(raw, STOCK_LIMITS.nameMax, 'o nome do produto');
}

export function parseStockUnit(raw: unknown): StockUnit | null {
  return typeof raw === 'string' && (STOCK_UNITS as readonly string[]).includes(raw) ? (raw as StockUnit) : null;
}

export function parseStockKind(raw: unknown): StockKind | null {
  return typeof raw === 'string' && (STOCK_KINDS as readonly string[]).includes(raw) ? (raw as StockKind) : null;
}

/** Quantidade: inteiro seguro entre 1 e o máximo. Texto, decimal e negativo são recusados. */
export function parseStockQuantity(raw: unknown): number | null {
  if (typeof raw !== 'number' || !Number.isSafeInteger(raw)) return null;
  if (raw < STOCK_LIMITS.quantityMin || raw > STOCK_LIMITS.quantityMax) return null;
  return raw;
}

/** Motivo: opcional. Vazio ou ausente vira null. */
export function cleanReason(raw: unknown): { ok: true; value: string | null } | Failure {
  if (raw === undefined || raw === null) return { ok: true, value: null };
  if (typeof raw !== 'string') return fail('INVALID_FIELD', 'O motivo deve ser um texto.');
  if (raw.trim().length === 0) return { ok: true, value: null };
  const cleaned = cleanText(raw, STOCK_LIMITS.reasonMax, 'o motivo');
  if (cleaned.ok === false) return cleaned;
  return { ok: true, value: cleaned.value };
}

/** Cadastro de produto: nome e unidade. */
export function validateItemCreate(body: unknown): StockValidation<StockItemCreateInput> {
  if (!isPlainObject(body)) return fail('INVALID_BODY', 'Envie um objeto JSON com o nome e a unidade do produto.');
  const unexpected = checkFields(body, STOCK_ITEM_CREATE_FIELDS);
  if (unexpected) return unexpected;
  const name = cleanItemName(body.name);
  if (name.ok === false) return name;
  const unit = parseStockUnit(body.unit);
  if (!unit) return fail('INVALID_FIELD', `Escolha uma unidade válida: ${STOCK_UNITS.join(', ')}.`);
  return { ok: true, value: { name: name.value, unit } };
}

/** Alteração de produto: nome e/ou is_active. A unidade nunca muda. */
export function validateItemPatch(body: unknown): StockValidation<StockItemPatchInput> {
  if (!isPlainObject(body)) return fail('INVALID_BODY', 'Envie um objeto JSON com o que deseja alterar.');
  const unexpected = checkFields(body, STOCK_ITEM_PATCH_FIELDS);
  if (unexpected) return unexpected;
  const value: StockItemPatchInput = {};
  if ('name' in body) {
    const name = cleanItemName(body.name);
    if (name.ok === false) return name;
    value.name = name.value;
  }
  if ('is_active' in body) {
    if (typeof body.is_active !== 'boolean') {
      return fail('INVALID_FIELD', 'Informe is_active como verdadeiro ou falso.');
    }
    value.is_active = body.is_active;
  }
  if (value.name === undefined && value.is_active === undefined) {
    return fail('INVALID_BODY', 'Informe o novo nome ou is_active.');
  }
  return { ok: true, value };
}

/** Movimento: produto, tipo, quantidade inteira e motivo opcional. A empresa vem do login. */
export function validateMovementCreate(body: unknown): StockValidation<StockMovementInput> {
  if (!isPlainObject(body)) return fail('INVALID_BODY', 'Envie um objeto JSON com o movimento.');
  const unexpected = checkFields(body, STOCK_MOVEMENT_FIELDS);
  if (unexpected) return unexpected;
  if (!isStockUuid(body.item_id)) return fail('INVALID_FIELD', 'Informe o produto do movimento.');
  const kind = parseStockKind(body.kind);
  if (!kind) return fail('INVALID_FIELD', 'Informe o tipo do movimento: in (entrada) ou out (saída).');
  const quantity = parseStockQuantity(body.quantity);
  if (quantity === null) {
    return fail(
      'INVALID_FIELD',
      `Informe a quantidade como número inteiro de ${STOCK_LIMITS.quantityMin} até ${STOCK_LIMITS.quantityMax}.`
    );
  }
  const reason = cleanReason(body.reason);
  if (reason.ok === false) return reason;
  return { ok: true, value: { item_id: body.item_id, kind, quantity, reason: reason.value } };
}

/** Consulta do histórico: só o filtro opcional ?item_id=. */
export function parseMovementQuery(rawQuery: unknown): StockValidation<{ item_id: string | null }> {
  if (rawQuery === undefined || rawQuery === null) return { ok: true, value: { item_id: null } };
  if (!isPlainObject(rawQuery)) return fail('INVALID_BODY', 'Parâmetros de consulta inválidos.');
  for (const key of Object.keys(rawQuery)) {
    if (!(STOCK_MOVEMENT_QUERY_FIELDS as readonly string[]).includes(key)) {
      return fail('UNKNOWN_FIELD', `Parâmetro não permitido: ${key.slice(0, 40)}.`);
    }
  }
  const raw = rawQuery.item_id;
  if (raw === undefined || raw === '') return { ok: true, value: { item_id: null } };
  if (!isStockUuid(raw)) return fail('INVALID_FIELD', 'Produto inválido.');
  return { ok: true, value: { item_id: raw } };
}

export const STOCK_DUPLICATE_MESSAGE = 'Já existe um produto com este nome.';

/** Erros de regra do banco (migração 019) com mensagem em português e status certo. */
export const STOCK_DB_ERRORS: Record<string, { status: number; code: string; message: string }> = {
  NF006: { status: 403, code: 'STOCK_FORBIDDEN', message: 'Seu perfil não pode fazer esta operação no estoque.' },
  NF007: { status: 400, code: 'STOCK_INVALID', message: 'Os dados não passaram na validação do banco.' },
  NF008: { status: 409, code: 'STOCK_INSUFFICIENT', message: 'Saldo insuficiente para esta saída.' },
};
