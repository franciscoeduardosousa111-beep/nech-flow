// Validação pura da meta de vendas do mês (Financeiro).
// Sem acesso a banco e sem imports do servidor: pode ser testada sem rede.
// Valores são sempre CENTAVOS inteiros. Nunca registre valores em logs.

import { parseDateOnly } from './financialEntries';

export const GOAL_LIMITS = {
  targetMinCents: 1,
  targetMaxCents: 10_000_000_000,
} as const;

export const GOAL_SET_FIELDS = ['month', 'target_cents'] as const;

export type GoalSetInput = { month: string; target_cents: number };

type Failure = { ok: false; code: string; message: string };
export type GoalValidation<T> = { ok: true; value: T } | Failure;

function fail(code: string, message: string): Failure {
  return { ok: false, code, message };
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Mês de referência: data AAAA-MM-DD válida e sempre o dia 1. Devolve null se inválida. */
export function parseGoalMonth(raw: unknown): string | null {
  const date = parseDateOnly(raw);
  if (!date || !date.endsWith('-01')) return null;
  return date;
}

/** Meta em centavos: inteiro seguro entre 1 e o máximo. Texto e decimais são recusados. */
export function parseGoalCents(raw: unknown): number | null {
  if (typeof raw !== 'number' || !Number.isSafeInteger(raw)) return null;
  if (raw < GOAL_LIMITS.targetMinCents || raw > GOAL_LIMITS.targetMaxCents) return null;
  return raw;
}

/** Consulta: só o mês (?month=AAAA-MM-01). */
export function parseGoalQuery(rawQuery: unknown): GoalValidation<{ month: string }> {
  if (!isPlainObject(rawQuery)) return fail('INVALID_MONTH', 'Informe o mês da meta.');
  for (const key of Object.keys(rawQuery)) {
    if (key !== 'month') return fail('UNKNOWN_FIELD', `Parâmetro não permitido: ${key.slice(0, 40)}.`);
  }
  const month = parseGoalMonth(rawQuery.month);
  if (!month) return fail('INVALID_MONTH', 'Informe o mês da meta como AAAA-MM-01.');
  return { ok: true, value: { month } };
}

/** Definir meta: só mês e valor. A empresa vem do login, nunca do corpo. */
export function validateGoalSet(body: unknown): GoalValidation<GoalSetInput> {
  if (!isPlainObject(body)) return fail('INVALID_BODY', 'Envie um objeto JSON com o mês e o valor da meta.');
  for (const key of Object.keys(body)) {
    if (key === 'company_id' || key === 'companyId' || key === 'id') {
      return fail('UNKNOWN_FIELD', 'O identificador não pode ser enviado no corpo da requisição.');
    }
    if (!(GOAL_SET_FIELDS as readonly string[]).includes(key)) {
      return fail('UNKNOWN_FIELD', `Campo não permitido: ${key.slice(0, 40)}.`);
    }
  }
  const month = parseGoalMonth(body.month);
  if (!month) return fail('INVALID_MONTH', 'Informe o mês da meta como AAAA-MM-01.');
  const target = parseGoalCents(body.target_cents);
  if (target === null) {
    return fail('INVALID_FIELD', 'Informe o valor da meta em centavos, como número inteiro maior que zero.');
  }
  return { ok: true, value: { month, target_cents: target } };
}

/** Erros de regra do banco (migração 018) com mensagem em português e status certo. */
export const GOAL_DB_ERRORS: Record<string, { status: number; code: string; message: string }> = {
  NF006: { status: 403, code: 'GOAL_FORBIDDEN', message: 'Seu perfil não pode definir a meta de vendas.' },
  NF007: { status: 400, code: 'GOAL_INVALID', message: 'Os dados da meta não passaram na validação do banco.' },
};
