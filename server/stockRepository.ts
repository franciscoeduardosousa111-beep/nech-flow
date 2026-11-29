// Estoque: produtos e movimentos.
// Leitura e movimentos: administrador e atendente. Cadastro e alteração de produto: só administrador.
// O saldo é calculado no banco (entradas menos saídas); nada de saldo guardado em tabela.
// Movimento não se altera nem se apaga. Produto não se exclui.
// Logs: só ids, tipo e perfil. Nunca nomes de produto.
// Fica fora de tenantRepository.ts para não misturar com o trecho do caixa.

import type { TenantActor } from '../src/types';
import type { StockItem, StockItemListResult, StockMovement, StockMovementListResult } from '../src/lib/stockTypes';
import {
  STOCK_DB_ERRORS,
  STOCK_DUPLICATE_MESSAGE,
  STOCK_LIMITS,
  parseMovementQuery,
  validateItemCreate,
  validateItemPatch,
  validateMovementCreate,
} from './stock';
import { getSupabaseUserClient } from './supabaseClient';
import {
  TenantAccessError,
  assertCompanyScope,
  assertValidUuid,
  writeSystemLogIfConfigured,
} from './tenantRepository';

const ITEM_COLUMNS = 'id, name, unit, is_active, created_at';
const MOVEMENT_COLUMNS = 'id, item_id, kind, quantity, reason, created_at';

function toNumber(value: unknown): number {
  const n = Number(value ?? 0);
  return Number.isSafeInteger(n) ? n : 0;
}

function toStockItem(row: any): StockItem {
  return {
    id: row.item_id ?? row.id,
    name: row.item_name ?? row.name,
    unit: row.item_unit ?? row.unit,
    is_active: (row.item_active ?? row.is_active) === true,
    balance: toNumber(row.balance_qty),
    created_at: row.item_created_at ?? row.created_at,
  };
}

function toStockMovement(row: any): StockMovement {
  return {
    id: row.id,
    item_id: row.item_id,
    kind: row.kind,
    quantity: toNumber(row.quantity),
    reason: typeof row.reason === 'string' ? row.reason : null,
    created_at: row.created_at,
  };
}

function throwStockError(error: any): never {
  if (error?.code === '23505') {
    throw new TenantAccessError(409, 'STOCK_DUPLICATE', STOCK_DUPLICATE_MESSAGE);
  }
  const rule = STOCK_DB_ERRORS[error?.code as string];
  if (rule) throw new TenantAccessError(rule.status, rule.code, rule.message);
  if (error?.code === '23514' || error?.code === '23503') {
    throw new TenantAccessError(400, 'STOCK_INVALID', STOCK_DB_ERRORS.NF007.message);
  }
  throw error;
}

async function readBalances(db: any, companyId: string): Promise<StockItem[]> {
  const { data, error } = await db.rpc('stock_balances', { p_company_id: companyId });
  if (error) throwStockError(error);
  return ((data || []) as any[]).map(toStockItem);
}

export async function listStockItems(
  actor: TenantActor,
  accessToken: string,
  companyId: string
): Promise<StockItemListResult> {
  const scope = assertCompanyScope(actor, companyId, ['company_admin', 'company_agent']);
  const db = getSupabaseUserClient(accessToken);
  return { items: await readBalances(db, scope.companyId) };
}

export async function createStockItem(
  actor: TenantActor,
  accessToken: string,
  companyId: string,
  body: unknown
): Promise<StockItem> {
  const scope = assertCompanyScope(actor, companyId, ['company_admin']);
  const checked = validateItemCreate(body);
  if (checked.ok === false) {
    throw new TenantAccessError(400, checked.code, checked.message);
  }
  const db = getSupabaseUserClient(accessToken);

  const { data, error } = await db
    .from('stock_items')
    .insert({
      company_id: scope.companyId,
      name: checked.value.name,
      unit: checked.value.unit,
      created_by: actor.userId,
    })
    .select(ITEM_COLUMNS)
    .single();
  if (error) throwStockError(error);

  void writeSystemLogIfConfigured({
    company_id: scope.companyId,
    level: 'info',
    source: 'system',
    reason_code: 'STOCK_ITEM_CREATED',
    message: 'Produto de estoque cadastrado.',
    details: { itemId: (data as any).id, actorRole: scope.role },
  });

  return toStockItem({ ...(data as any), balance_qty: 0 });
}

export async function updateStockItem(
  actor: TenantActor,
  accessToken: string,
  companyId: string,
  itemId: string,
  body: unknown
): Promise<StockItem> {
  const scope = assertCompanyScope(actor, companyId, ['company_admin']);
  const validId = assertValidUuid(itemId, 'item_id');
  const checked = validateItemPatch(body);
  if (checked.ok === false) {
    throw new TenantAccessError(400, checked.code, checked.message);
  }
  const db = getSupabaseUserClient(accessToken);

  const patch: Record<string, unknown> = {};
  if (checked.value.name !== undefined) patch.name = checked.value.name;
  if (checked.value.is_active !== undefined) patch.is_active = checked.value.is_active;

  const { data, error } = await db
    .from('stock_items')
    .update(patch)
    .eq('company_id', scope.companyId)
    .eq('id', validId)
    .select(ITEM_COLUMNS)
    .maybeSingle();
  if (error) throwStockError(error);
  if (!data) {
    throw new TenantAccessError(404, 'STOCK_ITEM_NOT_FOUND', 'Produto não encontrado nesta empresa.');
  }

  void writeSystemLogIfConfigured({
    company_id: scope.companyId,
    level: 'info',
    source: 'system',
    reason_code:
      checked.value.is_active === undefined
        ? 'STOCK_ITEM_RENAMED'
        : checked.value.is_active
          ? 'STOCK_ITEM_ACTIVATED'
          : 'STOCK_ITEM_DEACTIVATED',
    message: 'Produto de estoque alterado.',
    details: { itemId: validId, actorRole: scope.role },
  });

  const balances = await readBalances(db, scope.companyId);
  const found = balances.find((item) => item.id === validId);
  return found ?? toStockItem({ ...(data as any), balance_qty: 0 });
}

export async function listStockMovements(
  actor: TenantActor,
  accessToken: string,
  companyId: string,
  rawQuery?: Record<string, unknown>
): Promise<StockMovementListResult> {
  const scope = assertCompanyScope(actor, companyId, ['company_admin', 'company_agent']);
  const parsed = parseMovementQuery(rawQuery);
  if (parsed.ok === false) {
    throw new TenantAccessError(400, parsed.code, parsed.message);
  }
  const db = getSupabaseUserClient(accessToken);

  let query = db.from('stock_movements').select(MOVEMENT_COLUMNS).eq('company_id', scope.companyId);
  if (parsed.value.item_id) query = query.eq('item_id', parsed.value.item_id);
  const { data, error } = await query
    .order('created_at', { ascending: false })
    .limit(STOCK_LIMITS.movementsMax);
  if (error) throwStockError(error);
  return { items: ((data || []) as any[]).map(toStockMovement) };
}

export async function addStockMovement(
  actor: TenantActor,
  accessToken: string,
  companyId: string,
  body: unknown
): Promise<StockMovement> {
  const scope = assertCompanyScope(actor, companyId, ['company_admin', 'company_agent']);
  const checked = validateMovementCreate(body);
  if (checked.ok === false) {
    throw new TenantAccessError(400, checked.code, checked.message);
  }
  const db = getSupabaseUserClient(accessToken);

  const { data, error } = await db
    .from('stock_movements')
    .insert({
      company_id: scope.companyId,
      item_id: checked.value.item_id,
      kind: checked.value.kind,
      quantity: checked.value.quantity,
      reason: checked.value.reason,
      created_by: actor.userId,
    })
    .select(MOVEMENT_COLUMNS)
    .single();
  if (error) throwStockError(error);

  void writeSystemLogIfConfigured({
    company_id: scope.companyId,
    level: 'info',
    source: 'system',
    reason_code: checked.value.kind === 'in' ? 'STOCK_ENTRY_ADDED' : 'STOCK_EXIT_ADDED',
    message: checked.value.kind === 'in' ? 'Entrada de estoque registrada.' : 'Saída de estoque registrada.',
    details: { movementId: (data as any).id, itemId: checked.value.item_id, actorRole: scope.role },
  });

  return toStockMovement(data);
}
