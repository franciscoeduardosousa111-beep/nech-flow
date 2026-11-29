// Catálogo e Tabelas de preço (Ajustes).
// Leitura: administrador e atendente. Escrita: só administrador.
// A escolha da tabela na ficha do cliente: administrador e atendente (como a ficha).
// "Padrão" não é uma tabela: é o preço base do item. Cliente sem tabela paga o preço base.
// Nada se exclui: item e tabela só se desativam. Só o preço de uma tabela pode ser removido.
// Logs: só ids e perfil. Nunca nomes de item ou de tabela, nem valores.
// Fica fora de tenantRepository.ts para não misturar com o trecho do caixa.

import type { TenantActor } from '../src/types';
import type {
  CatalogItem,
  CatalogItemListResult,
  CustomerPriceTableResult,
  PriceTable,
  PriceTableListResult,
  PriceTablePricesResult,
  PriceTableRow,
} from '../src/lib/catalogTypes';
import {
  CATALOG_LIMITS,
  ITEM_DUPLICATE_MESSAGE,
  TABLE_DUPLICATE_MESSAGE,
  validateCustomerTable,
  validateItemCreate,
  validateItemPatch,
  validatePricePut,
  validateTableCreate,
  validateTablePatch,
} from './catalog';
import { getSupabaseUserClient } from './supabaseClient';
import {
  TenantAccessError,
  assertCompanyScope,
  assertValidUuid,
  writeSystemLogIfConfigured,
} from './tenantRepository';

const ITEM_COLUMNS = 'id, name, base_price_cents, cost_cents, is_active, created_at';
const TABLE_COLUMNS = 'id, name, is_active, created_at';

function toCatalogItem(row: any): CatalogItem {
  return {
    id: row.id,
    name: row.name,
    base_price_cents: Number(row.base_price_cents),
    cost_cents: Number(row.cost_cents),
    is_active: row.is_active === true,
    created_at: row.created_at,
  };
}

function toPriceTable(row: any): PriceTable {
  return {
    id: row.id,
    name: row.name,
    is_active: row.is_active === true,
    created_at: row.created_at,
  };
}

function throwCatalogError(error: any, duplicateMessage: string): never {
  if (error?.code === '23505') {
    throw new TenantAccessError(409, 'CATALOG_DUPLICATE', duplicateMessage);
  }
  if (error?.code === '23503') {
    throw new TenantAccessError(400, 'INVALID_REFERENCE', 'A tabela ou o item informado não existe nesta empresa.');
  }
  if (error?.code === '23514' || error?.code === 'NF007') {
    throw new TenantAccessError(400, 'INVALID_CATALOG', 'Os dados não passaram na validação do banco.');
  }
  throw error;
}

// ---------------------------------------------------------------------------
// Itens do catálogo
// ---------------------------------------------------------------------------

export async function listCatalogItems(
  actor: TenantActor,
  accessToken: string,
  companyId: string
): Promise<CatalogItemListResult> {
  const scope = assertCompanyScope(actor, companyId, ['company_admin', 'company_agent']);
  const db = getSupabaseUserClient(accessToken);
  const { data, error } = await db
    .from('catalog_items')
    .select(ITEM_COLUMNS)
    .eq('company_id', scope.companyId)
    .order('is_active', { ascending: false })
    .order('name', { ascending: true })
    .limit(CATALOG_LIMITS.itemListMax);
  if (error) throw error;
  return { items: ((data || []) as any[]).map(toCatalogItem) };
}

export async function createCatalogItem(
  actor: TenantActor,
  accessToken: string,
  companyId: string,
  body: unknown
): Promise<CatalogItem> {
  const scope = assertCompanyScope(actor, companyId, ['company_admin']);
  const checked = validateItemCreate(body);
  if (checked.ok === false) {
    throw new TenantAccessError(400, checked.code, checked.message);
  }
  const db = getSupabaseUserClient(accessToken);
  const { data, error } = await db
    .from('catalog_items')
    .insert({ company_id: scope.companyId, ...checked.value, created_by: actor.userId })
    .select(ITEM_COLUMNS)
    .single();
  if (error) throwCatalogError(error, ITEM_DUPLICATE_MESSAGE);

  void writeSystemLogIfConfigured({
    company_id: scope.companyId,
    level: 'info',
    source: 'system',
    reason_code: 'CATALOG_ITEM_CREATED',
    message: 'Item do catálogo cadastrado.',
    details: { itemId: (data as any).id, actorRole: scope.role },
  });

  return toCatalogItem(data);
}

export async function updateCatalogItem(
  actor: TenantActor,
  accessToken: string,
  companyId: string,
  itemId: string,
  body: unknown
): Promise<CatalogItem> {
  const scope = assertCompanyScope(actor, companyId, ['company_admin']);
  const validId = assertValidUuid(itemId, 'item_id');
  const checked = validateItemPatch(body);
  if (checked.ok === false) {
    throw new TenantAccessError(400, checked.code, checked.message);
  }
  const db = getSupabaseUserClient(accessToken);
  const { data, error } = await db
    .from('catalog_items')
    .update(checked.value)
    .eq('company_id', scope.companyId)
    .eq('id', validId)
    .select(ITEM_COLUMNS)
    .maybeSingle();
  if (error) throwCatalogError(error, ITEM_DUPLICATE_MESSAGE);
  if (!data) {
    throw new TenantAccessError(404, 'CATALOG_ITEM_NOT_FOUND', 'Item não encontrado nesta empresa.');
  }

  void writeSystemLogIfConfigured({
    company_id: scope.companyId,
    level: 'info',
    source: 'system',
    reason_code: 'CATALOG_ITEM_UPDATED',
    message: 'Item do catálogo atualizado.',
    details: {
      itemId: validId,
      changedFields: Object.keys(checked.value).join(','),
      actorRole: scope.role,
    },
  });

  return toCatalogItem(data);
}

// ---------------------------------------------------------------------------
// Tabelas de preço
// ---------------------------------------------------------------------------

export async function listPriceTables(
  actor: TenantActor,
  accessToken: string,
  companyId: string
): Promise<PriceTableListResult> {
  const scope = assertCompanyScope(actor, companyId, ['company_admin', 'company_agent']);
  const db = getSupabaseUserClient(accessToken);
  const { data, error } = await db
    .from('price_tables')
    .select(TABLE_COLUMNS)
    .eq('company_id', scope.companyId)
    .order('is_active', { ascending: false })
    .order('name', { ascending: true })
    .limit(CATALOG_LIMITS.tableListMax);
  if (error) throw error;
  return { items: ((data || []) as any[]).map(toPriceTable) };
}

export async function createPriceTable(
  actor: TenantActor,
  accessToken: string,
  companyId: string,
  body: unknown
): Promise<PriceTable> {
  const scope = assertCompanyScope(actor, companyId, ['company_admin']);
  const checked = validateTableCreate(body);
  if (checked.ok === false) {
    throw new TenantAccessError(400, checked.code, checked.message);
  }
  const db = getSupabaseUserClient(accessToken);
  const { data, error } = await db
    .from('price_tables')
    .insert({ company_id: scope.companyId, name: checked.value.name, created_by: actor.userId })
    .select(TABLE_COLUMNS)
    .single();
  if (error) throwCatalogError(error, TABLE_DUPLICATE_MESSAGE);

  void writeSystemLogIfConfigured({
    company_id: scope.companyId,
    level: 'info',
    source: 'system',
    reason_code: 'PRICE_TABLE_CREATED',
    message: 'Tabela de preço cadastrada.',
    details: { tableId: (data as any).id, actorRole: scope.role },
  });

  return toPriceTable(data);
}

export async function updatePriceTable(
  actor: TenantActor,
  accessToken: string,
  companyId: string,
  tableId: string,
  body: unknown
): Promise<PriceTable> {
  const scope = assertCompanyScope(actor, companyId, ['company_admin']);
  const validId = assertValidUuid(tableId, 'table_id');
  const checked = validateTablePatch(body);
  if (checked.ok === false) {
    throw new TenantAccessError(400, checked.code, checked.message);
  }
  const db = getSupabaseUserClient(accessToken);
  const { data, error } = await db
    .from('price_tables')
    .update(checked.value)
    .eq('company_id', scope.companyId)
    .eq('id', validId)
    .select(TABLE_COLUMNS)
    .maybeSingle();
  if (error) throwCatalogError(error, TABLE_DUPLICATE_MESSAGE);
  if (!data) {
    throw new TenantAccessError(404, 'PRICE_TABLE_NOT_FOUND', 'Tabela de preço não encontrada nesta empresa.');
  }

  void writeSystemLogIfConfigured({
    company_id: scope.companyId,
    level: 'info',
    source: 'system',
    reason_code: 'PRICE_TABLE_UPDATED',
    message: 'Tabela de preço atualizada.',
    details: {
      tableId: validId,
      changedFields: Object.keys(checked.value).join(','),
      actorRole: scope.role,
    },
  });

  return toPriceTable(data);
}

// ---------------------------------------------------------------------------
// Preços de uma tabela
// ---------------------------------------------------------------------------

async function loadTable(db: ReturnType<typeof getSupabaseUserClient>, companyId: string, tableId: string) {
  const { data, error } = await db
    .from('price_tables')
    .select(TABLE_COLUMNS)
    .eq('company_id', companyId)
    .eq('id', tableId)
    .maybeSingle();
  if (error) throw error;
  if (!data) {
    throw new TenantAccessError(404, 'PRICE_TABLE_NOT_FOUND', 'Tabela de preço não encontrada nesta empresa.');
  }
  return toPriceTable(data);
}

/** Todos os itens ativos do catálogo, cada um com o preço base e o preço desta tabela (ou null). */
export async function listPriceTablePrices(
  actor: TenantActor,
  accessToken: string,
  companyId: string,
  tableId: string
): Promise<PriceTablePricesResult> {
  const scope = assertCompanyScope(actor, companyId, ['company_admin', 'company_agent']);
  const validTableId = assertValidUuid(tableId, 'table_id');
  const db = getSupabaseUserClient(accessToken);

  const table = await loadTable(db, scope.companyId, validTableId);

  const { data: items, error: itemsErr } = await db
    .from('catalog_items')
    .select('id, name, base_price_cents')
    .eq('company_id', scope.companyId)
    .eq('is_active', true)
    .order('name', { ascending: true })
    .limit(CATALOG_LIMITS.itemListMax);
  if (itemsErr) throw itemsErr;

  const { data: prices, error: pricesErr } = await db
    .from('catalog_item_prices')
    .select('catalog_item_id, price_cents')
    .eq('company_id', scope.companyId)
    .eq('price_table_id', validTableId)
    .limit(CATALOG_LIMITS.itemListMax);
  if (pricesErr) throw pricesErr;

  const byItem = new Map<string, number>();
  for (const p of (prices || []) as any[]) byItem.set(p.catalog_item_id, Number(p.price_cents));

  const rows: PriceTableRow[] = ((items || []) as any[]).map((it) => ({
    item_id: it.id,
    name: it.name,
    base_price_cents: Number(it.base_price_cents),
    price_cents: byItem.has(it.id) ? (byItem.get(it.id) as number) : null,
  }));

  return { table, rows };
}

/** Define o preço de um item numa tabela (número) ou o remove (null: volta a valer o preço base). */
export async function setPriceTablePrice(
  actor: TenantActor,
  accessToken: string,
  companyId: string,
  tableId: string,
  itemId: string,
  body: unknown
): Promise<PriceTableRow> {
  const scope = assertCompanyScope(actor, companyId, ['company_admin']);
  const validTableId = assertValidUuid(tableId, 'table_id');
  const validItemId = assertValidUuid(itemId, 'item_id');
  const checked = validatePricePut(body);
  if (checked.ok === false) {
    throw new TenantAccessError(400, checked.code, checked.message);
  }
  const db = getSupabaseUserClient(accessToken);

  await loadTable(db, scope.companyId, validTableId);
  const { data: item, error: itemErr } = await db
    .from('catalog_items')
    .select('id, name, base_price_cents')
    .eq('company_id', scope.companyId)
    .eq('id', validItemId)
    .maybeSingle();
  if (itemErr) throw itemErr;
  if (!item) {
    throw new TenantAccessError(404, 'CATALOG_ITEM_NOT_FOUND', 'Item não encontrado nesta empresa.');
  }

  const priceCents = checked.value.price_cents;
  if (priceCents === null) {
    const { error } = await db
      .from('catalog_item_prices')
      .delete()
      .eq('company_id', scope.companyId)
      .eq('price_table_id', validTableId)
      .eq('catalog_item_id', validItemId);
    if (error) throwCatalogError(error, ITEM_DUPLICATE_MESSAGE);
  } else {
    const { error } = await db.from('catalog_item_prices').upsert(
      {
        company_id: scope.companyId,
        price_table_id: validTableId,
        catalog_item_id: validItemId,
        price_cents: priceCents,
      },
      { onConflict: 'price_table_id,catalog_item_id' }
    );
    if (error) throwCatalogError(error, ITEM_DUPLICATE_MESSAGE);
  }

  void writeSystemLogIfConfigured({
    company_id: scope.companyId,
    level: 'info',
    source: 'system',
    reason_code: priceCents === null ? 'PRICE_TABLE_PRICE_REMOVED' : 'PRICE_TABLE_PRICE_SET',
    message: priceCents === null ? 'Preço da tabela removido.' : 'Preço da tabela definido.',
    details: { tableId: validTableId, itemId: validItemId, actorRole: scope.role },
  });

  return {
    item_id: (item as any).id,
    name: (item as any).name,
    base_price_cents: Number((item as any).base_price_cents),
    price_cents: priceCents,
  };
}

// ---------------------------------------------------------------------------
// Tabela de preço do cliente (ficha)
// ---------------------------------------------------------------------------

function isAnonymized(metadata: unknown): boolean {
  return (
    typeof metadata === 'object' &&
    metadata !== null &&
    (metadata as Record<string, unknown>).anonymized === true
  );
}

export async function getCustomerPriceTable(
  actor: TenantActor,
  accessToken: string,
  companyId: string,
  customerId: string
): Promise<CustomerPriceTableResult> {
  const scope = assertCompanyScope(actor, companyId, ['company_admin', 'company_agent']);
  const validCustomerId = assertValidUuid(customerId, 'customer_id');
  const db = getSupabaseUserClient(accessToken);
  const { data, error } = await db
    .from('contacts')
    .select('id, price_table_id')
    .eq('company_id', scope.companyId)
    .eq('id', validCustomerId)
    .maybeSingle();
  if (error) throw error;
  if (!data) {
    throw new TenantAccessError(404, 'CUSTOMER_NOT_FOUND', 'Cadastro não encontrado ou acesso negado.');
  }
  return { price_table_id: (data as any).price_table_id ?? null };
}

export async function setCustomerPriceTable(
  actor: TenantActor,
  accessToken: string,
  companyId: string,
  customerId: string,
  body: unknown
): Promise<CustomerPriceTableResult> {
  const scope = assertCompanyScope(actor, companyId, ['company_admin', 'company_agent']);
  const validCustomerId = assertValidUuid(customerId, 'customer_id');
  const checked = validateCustomerTable(body);
  if (checked.ok === false) {
    throw new TenantAccessError(400, checked.code, checked.message);
  }
  const db = getSupabaseUserClient(accessToken);

  const { data: current, error: currentErr } = await db
    .from('contacts')
    .select('id, price_table_id, metadata')
    .eq('company_id', scope.companyId)
    .eq('id', validCustomerId)
    .maybeSingle();
  if (currentErr) throw currentErr;
  if (!current) {
    throw new TenantAccessError(404, 'CUSTOMER_NOT_FOUND', 'Cadastro não encontrado ou acesso negado.');
  }
  if (isAnonymized((current as any).metadata)) {
    throw new TenantAccessError(
      409,
      'CUSTOMER_ANONYMIZED',
      'Este cadastro foi anonimizado por pedido LGPD e não pode mais ser alterado.'
    );
  }

  const nextTableId = checked.value.price_table_id;
  if (nextTableId !== null && nextTableId !== (current as any).price_table_id) {
    const table = await loadTable(db, scope.companyId, nextTableId);
    if (!table.is_active) {
      throw new TenantAccessError(409, 'PRICE_TABLE_INACTIVE', 'Esta tabela de preço está desativada.');
    }
  }

  const { data, error } = await db
    .from('contacts')
    .update({ price_table_id: nextTableId })
    .eq('company_id', scope.companyId)
    .eq('id', validCustomerId)
    .select('id, price_table_id')
    .single();
  if (error) throwCatalogError(error, TABLE_DUPLICATE_MESSAGE);

  void writeSystemLogIfConfigured({
    company_id: scope.companyId,
    level: 'info',
    source: 'system',
    reason_code: 'CUSTOMER_PRICE_TABLE_CHANGED',
    message: 'Tabela de preço do cliente alterada.',
    details: { customerId: validCustomerId, tableId: nextTableId, actorRole: scope.role },
  });

  return { price_table_id: (data as any).price_table_id ?? null };
}
