// Validação pura das contas da empresa (Ajustes > Contas).
// Sem acesso a banco e sem imports do servidor: pode ser testada sem rede.
// Não registre nomes de conta em logs.

export const ACCOUNT_LIMITS = {
  nameMax: 60,
  listMax: 200,
} as const;

export const ACCOUNT_CREATE_FIELDS = ['name'] as const;
export const ACCOUNT_PATCH_FIELDS = ['is_active'] as const;

export type AccountCreateInput = { name: string };
export type AccountPatchInput = { is_active: boolean };

type Failure = { ok: false; code: string; message: string };
export type AccountValidation<T> = { ok: true; value: T } | Failure;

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
    if (key === 'name' && allowed.includes('is_active') && !allowed.includes('name')) {
      return fail('ACCOUNT_RENAME_FORBIDDEN', 'O nome da conta não pode ser alterado. Desative a conta e cadastre outra.');
    }
    if (!allowed.includes(key)) {
      return fail('UNKNOWN_FIELD', `Campo não permitido: ${key.slice(0, 40)}.`);
    }
  }
  return null;
}

/** Nome de conta limpo: sem espaços nas pontas nem repetidos, 1 a 60 caracteres, sem < > nem controle. */
export function cleanAccountName(raw: unknown): { ok: true; value: string } | Failure {
  if (typeof raw !== 'string') return fail('INVALID_FIELD', 'Informe o nome da conta.');
  const value = raw.trim().replace(/\s+/g, ' ');
  if (value.length === 0) return fail('INVALID_FIELD', 'Informe o nome da conta.');
  if (HTML_CHARS_REGEX.test(value) || CONTROL_CHARS_REGEX.test(value)) {
    return fail('INVALID_FIELD', 'O nome da conta contém caracteres não permitidos.');
  }
  if (value.length > ACCOUNT_LIMITS.nameMax) {
    return fail('INVALID_FIELD', `O nome da conta deve ter no máximo ${ACCOUNT_LIMITS.nameMax} caracteres.`);
  }
  return { ok: true, value };
}

/** Cadastro: só o nome. */
export function validateAccountCreate(body: unknown): AccountValidation<AccountCreateInput> {
  if (!isPlainObject(body)) return fail('INVALID_BODY', 'Envie um objeto JSON com o nome da conta.');
  const unexpected = checkFields(body, ACCOUNT_CREATE_FIELDS);
  if (unexpected) return unexpected;
  const name = cleanAccountName(body.name);
  if (name.ok === false) return name;
  return { ok: true, value: { name: name.value } };
}

/** Alteração: só ativar ou desativar. O nome nunca muda. */
export function validateAccountPatch(body: unknown): AccountValidation<AccountPatchInput> {
  if (!isPlainObject(body)) return fail('INVALID_BODY', 'Envie um objeto JSON com is_active.');
  const unexpected = checkFields(body, ACCOUNT_PATCH_FIELDS);
  if (unexpected) return unexpected;
  if (typeof body.is_active !== 'boolean') {
    return fail('INVALID_FIELD', 'Informe is_active como verdadeiro ou falso.');
  }
  return { ok: true, value: { is_active: body.is_active } };
}

/** Compara nomes de conta sem diferenciar maiúsculas nem espaços repetidos (mesma regra do banco). */
export function sameAccountName(a: string, b: string): boolean {
  const norm = (s: string) => s.trim().replace(/\s+/g, ' ').toLowerCase();
  return norm(a) === norm(b);
}

export const ACCOUNT_NOT_REGISTERED_MESSAGE = 'Conta não cadastrada ou inativa. Cadastre em Ajustes > Contas.';
export const ACCOUNT_DUPLICATE_MESSAGE = 'Já existe uma conta com este nome.';
