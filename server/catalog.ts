// Validação pura do Catálogo e das Tabelas de preço (Ajustes).
// Sem acesso a banco e sem imports do servidor: pode ser testada sem rede.
// Não registre nomes de item nem de tabela em logs.

export const CATALOG_LIMITS = {
  itemNameMax: 80,
  tableNameMax: 60,
  itemListMax: 500,
  tableListMax: 200,
  maxCents: 10_000_000_000,
} as const;

export const ITEM_CREATE_FIELDS = ['name', 'base_price_cents', 'cost_cents'] as const;
export const ITEM_PATCH_FIELDS = ['name', 'base_price_cents', 'cost_cents', 'is_active'] as const;
export const TABLE_CREATE_FIELDS = ['name'] as const;
export const TABLE_PATCH_FIELDS = ['name', 'is_active'] as const;
export const PRICE_PUT_FIELDS = ['price_cents'] as const;
export const CUSTOMER_TABLE_FIELDS = ['price_table_id'] as const;

export const ITEM_DUPLICATE_MESSAGE = 'Já existe um item com este nome no catálogo.';
export const TABLE_DUPLICATE_MESSAGE = 'Já existe uma tabela de preço com este nome.';

type Failure = { ok: false; code: string; message: string };
export type CatalogValidation<T> = { ok: true; value: T } | Failure;

const HTML_CHARS_REGEX = /[<>]/;
const CONTROL_CHARS_REGEX = /[\u0000-\u001F\u007F]/;
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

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

/** Nome limpo: sem espaços nas pontas nem repetidos, dentro do limite, sem < > nem controle. */
export function cleanCatalogName(
  raw: unknown,
  max: number,
  label: string
): { ok: true; value: string } | Failure {
  if (typeof raw !== 'string') return fail('INVALID_FIELD', `Informe o nome ${label}.`);
  const value = raw.trim().replace(/\s+/g, ' ');
  if (value.length === 0) return fail('INVALID_FIELD', `Informe o nome ${label}.`);
  if (HTML_CHARS_REGEX.test(value) || CONTROL_CHARS_REGEX.test(value)) {
    return fail('INVALID_FIELD', `O nome ${label} contém caracteres não permitidos.`);
  }
  if (value.length > max) {
    return fail('INVALID_FIELD', `O nome ${label} deve ter no máximo ${max} caracteres.`);
  }
  return { ok: true, value };
}

/** Centavos: só número inteiro (nunca texto nem decimal), de 0 até o limite. */
export function checkCents(raw: unknown, label: string): { ok: true; value: number } | Failure {
  if (typeof raw !== 'number' || !Number.isSafeInteger(raw)) {
    return fail('INVALID_FIELD', `Informe ${label} em centavos, como número inteiro.`);
  }
  if (raw < 0 || raw > CATALOG_LIMITS.maxCents) {
    return fail('INVALID_FIELD', `O valor de ${label} está fora do limite permitido.`);
  }
  return { ok: true, value: raw };
}

export type ItemCreateInput = { name: string; base_price_cents: number; cost_cents: number };
export type ItemPatchInput = {
  name?: string;
  base_price_cents?: number;
  cost_cents?: number;
  is_active?: boolean;
};

/** Cadastro de item: nome e preço base obrigatórios; o custo é opcional (vale 0). */
export function validateItemCreate(body: unknown): CatalogValidation<ItemCreateInput> {
  if (!isPlainObject(body)) return fail('INVALID_BODY', 'Envie um objeto JSON com os dados do item.');
  const unexpected = checkFields(body, ITEM_CREATE_FIELDS);
  if (unexpected) return unexpected;
  const name = cleanCatalogName(body.name, CATALOG_LIMITS.itemNameMax, 'do item');
  if (name.ok === false) return name;
  const price = checkCents(body.base_price_cents, 'o preço');
  if (price.ok === false) return price;
  let cost = 0;
  if (body.cost_cents !== undefined) {
    const c = checkCents(body.cost_cents, 'o custo');
    if (c.ok === false) return c;
    cost = c.value;
  }
  return { ok: true, value: { name: name.value, base_price_cents: price.value, cost_cents: cost } };
}

/** Alteração de item: qualquer parte dos campos, mas pelo menos um. */
export function validateItemPatch(body: unknown): CatalogValidation<ItemPatchInput> {
  if (!isPlainObject(body)) return fail('INVALID_BODY', 'Envie um objeto JSON com os campos a alterar.');
  const unexpected = checkFields(body, ITEM_PATCH_FIELDS);
  if (unexpected) return unexpected;
  const out: ItemPatchInput = {};
  if (body.name !== undefined) {
    const name = cleanCatalogName(body.name, CATALOG_LIMITS.itemNameMax, 'do item');
    if (name.ok === false) return name;
    out.name = name.value;
  }
  if (body.base_price_cents !== undefined) {
    const price = checkCents(body.base_price_cents, 'o preço');
    if (price.ok === false) return price;
    out.base_price_cents = price.value;
  }
  if (body.cost_cents !== undefined) {
    const cost = checkCents(body.cost_cents, 'o custo');
    if (cost.ok === false) return cost;
    out.cost_cents = cost.value;
  }
  if (body.is_active !== undefined) {
    if (typeof body.is_active !== 'boolean') {
      return fail('INVALID_FIELD', 'Informe is_active como verdadeiro ou falso.');
    }
    out.is_active = body.is_active;
  }
  if (Object.keys(out).length === 0) return fail('EMPTY_PATCH', 'Informe pelo menos um campo para alterar.');
  return { ok: true, value: out };
}

export type TableCreateInput = { name: string };
export type TablePatchInput = { name?: string; is_active?: boolean };

export function validateTableCreate(body: unknown): CatalogValidation<TableCreateInput> {
  if (!isPlainObject(body)) return fail('INVALID_BODY', 'Envie um objeto JSON com o nome da tabela.');
  const unexpected = checkFields(body, TABLE_CREATE_FIELDS);
  if (unexpected) return unexpected;
  const name = cleanCatalogName(body.name, CATALOG_LIMITS.tableNameMax, 'da tabela');
  if (name.ok === false) return name;
  return { ok: true, value: { name: name.value } };
}

export function validateTablePatch(body: unknown): CatalogValidation<TablePatchInput> {
  if (!isPlainObject(body)) return fail('INVALID_BODY', 'Envie um objeto JSON com os campos a alterar.');
  const unexpected = checkFields(body, TABLE_PATCH_FIELDS);
  if (unexpected) return unexpected;
  const out: TablePatchInput = {};
  if (body.name !== undefined) {
    const name = cleanCatalogName(body.name, CATALOG_LIMITS.tableNameMax, 'da tabela');
    if (name.ok === false) return name;
    out.name = name.value;
  }
  if (body.is_active !== undefined) {
    if (typeof body.is_active !== 'boolean') {
      return fail('INVALID_FIELD', 'Informe is_active como verdadeiro ou falso.');
    }
    out.is_active = body.is_active;
  }
  if (Object.keys(out).length === 0) return fail('EMPTY_PATCH', 'Informe pelo menos um campo para alterar.');
  return { ok: true, value: out };
}

/** Preço de um item numa tabela: centavos inteiros, ou null para remover (volta a valer o preço base). */
export function validatePricePut(body: unknown): CatalogValidation<{ price_cents: number | null }> {
  if (!isPlainObject(body)) return fail('INVALID_BODY', 'Envie um objeto JSON com price_cents.');
  const unexpected = checkFields(body, PRICE_PUT_FIELDS);
  if (unexpected) return unexpected;
  if (!('price_cents' in body)) return fail('INVALID_FIELD', 'Informe price_cents (um número ou null).');
  if (body.price_cents === null) return { ok: true, value: { price_cents: null } };
  const price = checkCents(body.price_cents, 'o preço');
  if (price.ok === false) return price;
  return { ok: true, value: { price_cents: price.value } };
}

/** Tabela do cliente: o id de uma tabela, ou null para tirar a tabela (volta ao preço base). */
export function validateCustomerTable(body: unknown): CatalogValidation<{ price_table_id: string | null }> {
  if (!isPlainObject(body)) return fail('INVALID_BODY', 'Envie um objeto JSON com price_table_id.');
  const unexpected = checkFields(body, CUSTOMER_TABLE_FIELDS);
  if (unexpected) return unexpected;
  if (!('price_table_id' in body)) return fail('INVALID_FIELD', 'Informe price_table_id (um id ou null).');
  if (body.price_table_id === null) return { ok: true, value: { price_table_id: null } };
  if (typeof body.price_table_id !== 'string' || !UUID_REGEX.test(body.price_table_id.trim())) {
    return fail('INVALID_FIELD', 'Identificador de tabela inválido.');
  }
  return { ok: true, value: { price_table_id: body.price_table_id.trim() } };
}

/** Compara nomes sem diferenciar maiúsculas nem espaços repetidos (mesma regra do banco). */
export function sameCatalogName(a: string, b: string): boolean {
  const norm = (s: string) => s.trim().replace(/\s+/g, ' ').toLowerCase();
  return norm(a) === norm(b);
}
