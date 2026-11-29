// Contas da empresa (Ajustes > Contas).
// Leitura: administrador e atendente. Escrita: só administrador.
// O nome da conta nunca muda: só se cria e se ativa/desativa. Conta não se exclui.
// Logs: só ids e perfil. Nunca o nome da conta.
// Fica fora de tenantRepository.ts para não misturar com o trecho do caixa.

import type { FinancialAccount, FinancialAccountListResult, TenantActor } from '../src/types';
import {
  ACCOUNT_DUPLICATE_MESSAGE,
  ACCOUNT_LIMITS,
  validateAccountCreate,
  validateAccountPatch,
} from './financialAccounts';
import { getSupabaseUserClient } from './supabaseClient';
import {
  TenantAccessError,
  assertCompanyScope,
  assertValidUuid,
  writeSystemLogIfConfigured,
} from './tenantRepository';

const ACCOUNT_COLUMNS = 'id, name, is_active, created_at';

function toFinancialAccount(row: any): FinancialAccount {
  return {
    id: row.id,
    name: row.name,
    is_active: row.is_active === true,
    created_at: row.created_at,
  };
}

function throwAccountError(error: any): never {
  if (error?.code === '23505') {
    throw new TenantAccessError(409, 'ACCOUNT_DUPLICATE', ACCOUNT_DUPLICATE_MESSAGE);
  }
  if (error?.code === '23514' || error?.code === 'NF007') {
    throw new TenantAccessError(400, 'INVALID_ACCOUNT', 'Os dados da conta não passaram na validação do banco.');
  }
  throw error;
}

export async function listFinancialAccounts(
  actor: TenantActor,
  accessToken: string,
  companyId: string
): Promise<FinancialAccountListResult> {
  const scope = assertCompanyScope(actor, companyId, ['company_admin', 'company_agent']);
  const db = getSupabaseUserClient(accessToken);
  const { data, error } = await db
    .from('financial_accounts')
    .select(ACCOUNT_COLUMNS)
    .eq('company_id', scope.companyId)
    .order('is_active', { ascending: false })
    .order('name', { ascending: true })
    .limit(ACCOUNT_LIMITS.listMax);
  if (error) throw error;
  return { items: ((data || []) as any[]).map(toFinancialAccount) };
}

export async function createFinancialAccount(
  actor: TenantActor,
  accessToken: string,
  companyId: string,
  body: unknown
): Promise<FinancialAccount> {
  const scope = assertCompanyScope(actor, companyId, ['company_admin']);
  const checked = validateAccountCreate(body);
  if (checked.ok === false) {
    throw new TenantAccessError(400, checked.code, checked.message);
  }
  const db = getSupabaseUserClient(accessToken);

  const { data, error } = await db
    .from('financial_accounts')
    .insert({ company_id: scope.companyId, name: checked.value.name, created_by: actor.userId })
    .select(ACCOUNT_COLUMNS)
    .single();
  if (error) throwAccountError(error);

  void writeSystemLogIfConfigured({
    company_id: scope.companyId,
    level: 'info',
    source: 'system',
    reason_code: 'FINANCIAL_ACCOUNT_CREATED',
    message: 'Conta cadastrada.',
    details: { accountId: (data as any).id, actorRole: scope.role },
  });

  return toFinancialAccount(data);
}

export async function setFinancialAccountActive(
  actor: TenantActor,
  accessToken: string,
  companyId: string,
  accountId: string,
  body: unknown
): Promise<FinancialAccount> {
  const scope = assertCompanyScope(actor, companyId, ['company_admin']);
  const validId = assertValidUuid(accountId, 'account_id');
  const checked = validateAccountPatch(body);
  if (checked.ok === false) {
    throw new TenantAccessError(400, checked.code, checked.message);
  }
  const db = getSupabaseUserClient(accessToken);

  const { data, error } = await db
    .from('financial_accounts')
    .update({ is_active: checked.value.is_active })
    .eq('company_id', scope.companyId)
    .eq('id', validId)
    .select(ACCOUNT_COLUMNS)
    .maybeSingle();
  if (error) throwAccountError(error);
  if (!data) {
    throw new TenantAccessError(404, 'ACCOUNT_NOT_FOUND', 'Conta não encontrada nesta empresa.');
  }

  void writeSystemLogIfConfigured({
    company_id: scope.companyId,
    level: 'info',
    source: 'system',
    reason_code: checked.value.is_active ? 'FINANCIAL_ACCOUNT_ACTIVATED' : 'FINANCIAL_ACCOUNT_DEACTIVATED',
    message: checked.value.is_active ? 'Conta reativada.' : 'Conta desativada.',
    details: { accountId: validId, actorRole: scope.role },
  });

  return toFinancialAccount(data);
}
