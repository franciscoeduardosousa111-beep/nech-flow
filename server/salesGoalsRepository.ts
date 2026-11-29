// Meta de vendas do mês (Financeiro).
// Leitura: administrador e atendente. Escrita: só administrador.
// O realizado é calculado no banco (receitas PAGAS do mês); nada é guardado em tabela.
// Logs: só ids, mês e perfil. Nunca valores.
// Fica fora de tenantRepository.ts para não misturar com o trecho do caixa.

import type { SalesGoalProgress, TenantActor } from '../src/types';
import { GOAL_DB_ERRORS, parseGoalQuery, validateGoalSet } from './salesGoals';
import { getSupabaseUserClient } from './supabaseClient';
import { TenantAccessError, assertCompanyScope, writeSystemLogIfConfigured } from './tenantRepository';

function throwGoalError(error: any): never {
  const rule = GOAL_DB_ERRORS[error?.code as string];
  if (rule) throw new TenantAccessError(rule.status, rule.code, rule.message);
  if (error?.code === '23514') {
    throw new TenantAccessError(400, 'GOAL_INVALID', GOAL_DB_ERRORS.NF007.message);
  }
  throw error;
}

function toNumber(value: unknown): number {
  const n = Number(value ?? 0);
  return Number.isSafeInteger(n) ? n : 0;
}

async function readProgress(db: any, companyId: string, month: string): Promise<SalesGoalProgress> {
  const { data, error } = await db.rpc('sales_goal_progress', { p_company_id: companyId, p_month: month });
  if (error) throwGoalError(error);
  const row = Array.isArray(data) ? data[0] : data;
  return {
    month,
    target_cents: row && row.goal_cents !== null && row.goal_cents !== undefined ? toNumber(row.goal_cents) : null,
    paid_cents: toNumber(row?.paid_cents),
    planned_cents: toNumber(row?.planned_cents),
  };
}

export async function getSalesGoalProgress(
  actor: TenantActor,
  accessToken: string,
  companyId: string,
  rawQuery?: Record<string, unknown>
): Promise<SalesGoalProgress> {
  const scope = assertCompanyScope(actor, companyId, ['company_admin', 'company_agent']);
  const parsed = parseGoalQuery(rawQuery);
  if (parsed.ok === false) {
    throw new TenantAccessError(400, parsed.code, parsed.message);
  }
  const db = getSupabaseUserClient(accessToken);
  return readProgress(db, scope.companyId, parsed.value.month);
}

export async function setSalesGoal(
  actor: TenantActor,
  accessToken: string,
  companyId: string,
  body: unknown
): Promise<SalesGoalProgress> {
  const scope = assertCompanyScope(actor, companyId, ['company_admin']);
  const checked = validateGoalSet(body);
  if (checked.ok === false) {
    throw new TenantAccessError(400, checked.code, checked.message);
  }
  const db = getSupabaseUserClient(accessToken);

  const { error } = await db.rpc('set_sales_goal', {
    p_company_id: scope.companyId,
    p_month: checked.value.month,
    p_target_cents: checked.value.target_cents,
  });
  if (error) throwGoalError(error);

  void writeSystemLogIfConfigured({
    company_id: scope.companyId,
    level: 'info',
    source: 'system',
    reason_code: 'SALES_GOAL_SET',
    message: 'Meta de vendas definida.',
    details: { month: checked.value.month, actorRole: scope.role },
  });

  return readProgress(db, scope.companyId, checked.value.month);
}
