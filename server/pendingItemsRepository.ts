// Pendências do Painel. SÓ LEITURA: conta o que está parado e devolve números.
// Acesso: administrador e atendente (mesma regra dos Indicadores); visualizador recebe 403.
// Leituras pelo cliente do usuário (getSupabaseUserClient), então a RLS continua valendo,
// e toda consulta filtra por company_id. Nada é gravado, enviado ou agendado aqui.

import { INDICATOR_ROW_CAP } from '../src/lib/businessIndicators';
import { STALE_DAYS, summarizeOverdue, type PendingResult } from '../src/lib/pendingItems';
import type { TenantActor } from '../src/types';
import { DEFAULT_TIME_ZONE, dateInZone, dayRangeUtc, safeTimeZone, todayInZone } from '../src/lib/zonedTime';
import { getSupabaseUserClient } from './supabaseClient';
import { TenantAccessError, assertCompanyScope } from './tenantRepository';

const PAGE_SIZE = 1000;

async function fetchPaged(
  build: (from: number, to: number) => PromiseLike<{ data: any[] | null; error: any }>,
): Promise<{ rows: any[]; truncated: boolean }> {
  const rows: any[] = [];
  for (let from = 0; from < INDICATOR_ROW_CAP; from += PAGE_SIZE) {
    const { data, error } = await build(from, from + PAGE_SIZE - 1);
    if (error) throw error;
    const page = data || [];
    rows.push(...page);
    if (page.length < PAGE_SIZE) return { rows, truncated: false };
  }
  const { data, error } = await build(INDICATOR_ROW_CAP, INDICATOR_ROW_CAP);
  if (error) throw error;
  return { rows, truncated: (data || []).length > 0 };
}

async function countRows(request: PromiseLike<{ count: number | null; error: any }>): Promise<number> {
  const { count, error } = await request;
  if (error) throw error;
  return Number(count ?? 0);
}

function toCents(value: unknown): number {
  const n = Number(value);
  return Number.isSafeInteger(n) ? n : 0;
}

export async function getPendingItems(
  actor: TenantActor,
  accessToken: string,
  companyId: string,
): Promise<PendingResult> {
  const scope = assertCompanyScope(actor, companyId, ['company_admin', 'company_agent']);
  const db: any = getSupabaseUserClient(accessToken);
  const cid = scope.companyId;

  const { data: company, error: companyError } = await db
    .from('companies')
    .select('timezone')
    .eq('id', cid)
    .maybeSingle();
  if (companyError) throw companyError;
  const timezone = safeTimeZone(company?.timezone || DEFAULT_TIME_ZONE);
  const now = new Date();
  const today = todayInZone(timezone, now);
  const todayRange = dayRangeUtc(today, timezone, 1);
  if (!todayRange) throw new TenantAccessError(500, 'PENDING_DATE', 'Não foi possível calcular a data de hoje.');
  const staleBefore = new Date(now.getTime() - STALE_DAYS * 24 * 60 * 60 * 1000).toISOString();

  const overdue = (kind: 'income' | 'expense') =>
    fetchPaged((a, b) =>
      db
        .from('financial_entries')
        .select('amount_cents, due_date')
        .eq('company_id', cid)
        .eq('kind', kind)
        .eq('status', 'planned')
        .lt('due_date', today)
        .order('due_date', { ascending: true })
        .order('id', { ascending: true })
        .range(a, b),
    );

  const [
    incomeRows,
    expenseRows,
    awaitingCount,
    awaitingOldest,
    cashOld,
    quotesStale,
    docsStale,
    qDraftStale,
    stock,
  ] = await Promise.all([
    overdue('income'),
    overdue('expense'),
    // Passaram do horário e continuam agendados ou confirmados.
    countRows(
      db.from('appointments').select('id', { count: 'exact', head: true })
        .eq('company_id', cid).in('status', ['scheduled', 'confirmed']).lt('starts_at', now.toISOString()),
    ),
    db.from('appointments').select('starts_at')
      .eq('company_id', cid).in('status', ['scheduled', 'confirmed']).lt('starts_at', now.toISOString())
      .order('starts_at', { ascending: true }).limit(1),
    // Caixa aberto antes do começo de hoje (no fuso da empresa).
    countRows(
      db.from('cash_registers').select('id', { count: 'exact', head: true })
        .eq('company_id', cid).eq('status', 'open').lt('opened_at', todayRange.from),
    ),
    countRows(
      db.from('quotes').select('id', { count: 'exact', head: true })
        .eq('company_id', cid).eq('status', 'open').lt('created_at', staleBefore),
    ),
    countRows(
      db.from('documents').select('id', { count: 'exact', head: true })
        .eq('company_id', cid).in('status', ['draft', 'issued']).lt('created_at', staleBefore),
    ),
    countRows(
      db.from('questionnaires').select('id', { count: 'exact', head: true })
        .eq('company_id', cid).eq('status', 'draft').lt('created_at', staleBefore),
    ),
    db.rpc('stock_balances', { p_company_id: cid }),
  ]);

  if (awaitingOldest.error) throw awaitingOldest.error;
  if (stock.error) throw stock.error;

  const oldestIso = awaitingOldest.data?.[0]?.starts_at;
  const oldestDay = typeof oldestIso === 'string' ? dateInZone(oldestIso, timezone) || null : null;

  const toRows = (rows: any[]) =>
    rows.map((r) => ({ amount_cents: toCents(r.amount_cents), due_date: String(r.due_date) }));

  const stockEmpty = (stock.data || []).filter(
    (r: any) => (r.item_active ?? r.is_active) === true && toCents(r.balance_qty) <= 0,
  ).length;

  return {
    today,
    timezone,
    counts: {
      overdueIncome: summarizeOverdue(toRows(incomeRows.rows), today),
      overdueExpense: summarizeOverdue(toRows(expenseRows.rows), today),
      appointmentsAwaiting: { count: awaitingCount, oldestDay },
      cashOpenOldDays: cashOld,
      quotesOpenStale: quotesStale,
      documentsUnsignedStale: docsStale,
      questionnairesDraftStale: qDraftStale,
      stockEmpty,
    },
    truncated: incomeRows.truncated || expenseRows.truncated,
  };
}
