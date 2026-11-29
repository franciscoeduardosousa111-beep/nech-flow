// Indicadores do negócio (Painel): financeiro, comparecimento e perfil de idade.
// SÓ LEITURA. Acesso: administrador e atendente (mesma regra do Financeiro); visualizador recebe 403.
// Leituras pelo cliente do usuário (getSupabaseUserClient), então a RLS continua valendo.
// Logs: nada é gravado aqui. Nome, telefone e valores de clientes nunca saem desta função em lista.
// Fica fora de tenantRepository.ts para não crescer o arquivo grande.

import {
  INDICATOR_MONTHS,
  INDICATOR_ROW_CAP,
  ageBandCounts,
  dailySeries,
  expensesByCategory,
  firstOfMonthStr,
  lastMonths,
  summarizeDueInMonth,
  summarizeMonths,
  summarizeOpenIncome,
  type BusinessIndicatorsResult,
  type DueRow,
  type PaidRow,
} from '../src/lib/businessIndicators';
import { monthBounds } from '../src/lib/financeFormat';
import type { TenantActor } from '../src/types';
import { DEFAULT_TIME_ZONE, dayRangeUtc, isValidDateString, safeTimeZone, todayInZone } from '../src/lib/zonedTime';
import { getSupabaseUserClient } from './supabaseClient';
import { TenantAccessError, assertCompanyScope } from './tenantRepository';

const PAGE_SIZE = 1000;

/** Lê todas as páginas de uma consulta (até INDICATOR_ROW_CAP linhas) e diz se havia mais. */
async function fetchPaged(
  build: (from: number, to: number) => PromiseLike<{ data: any[] | null; error: any }>
): Promise<{ rows: any[]; truncated: boolean }> {
  const rows: any[] = [];
  for (let from = 0; from < INDICATOR_ROW_CAP; from += PAGE_SIZE) {
    const { data, error } = await build(from, from + PAGE_SIZE - 1);
    if (error) throw error;
    const page = data || [];
    rows.push(...page);
    if (page.length < PAGE_SIZE) return { rows, truncated: false };
  }
  // Leu o teto inteiro: pergunta se existe pelo menos mais uma linha.
  const { data, error } = await build(INDICATOR_ROW_CAP, INDICATOR_ROW_CAP);
  if (error) throw error;
  return { rows, truncated: (data || []).length > 0 };
}

async function countAppointments(
  db: any,
  companyId: string,
  range: { from: string; to: string },
  statuses: string[],
  before?: string
): Promise<number> {
  const request = db
    .from('appointments')
    .select('id', { count: 'exact', head: true })
    .eq('company_id', companyId)
    .gte('starts_at', range.from)
    .lt('starts_at', before && before < range.to ? before : range.to)
    .in('status', statuses);
  const { count, error } = await request;
  if (error) throw error;
  return Number(count ?? 0);
}

function toCents(value: unknown): number {
  const n = Number(value);
  return Number.isSafeInteger(n) ? n : 0;
}

/** Aceita AAAA-MM ou AAAA-MM-DD; devolve o dia 1 do mês, ou null se inválido. */
function parseMonthParam(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const value = raw.trim();
  const full = /^\d{4}-\d{2}$/.test(value) ? `${value}-01` : value;
  if (!isValidDateString(full)) return null;
  if (Number(full.slice(0, 4)) < 2000) return null;
  return firstOfMonthStr(full);
}

export async function getBusinessIndicators(
  actor: TenantActor,
  accessToken: string,
  companyId: string,
  rawQuery?: Record<string, unknown>
): Promise<BusinessIndicatorsResult> {
  const scope = assertCompanyScope(actor, companyId, ['company_admin', 'company_agent']);
  const db = getSupabaseUserClient(accessToken);

  const { data: company, error: companyError } = await db
    .from('companies')
    .select('timezone')
    .eq('id', scope.companyId)
    .maybeSingle();
  if (companyError) throw companyError;
  const timezone = safeTimeZone(company?.timezone || DEFAULT_TIME_ZONE);
  const now = new Date();
  const today = todayInZone(timezone, now);

  let month = firstOfMonthStr(today);
  if (rawQuery && rawQuery.month !== undefined && rawQuery.month !== '') {
    const parsed = parseMonthParam(rawQuery.month);
    if (!parsed) {
      throw new TenantAccessError(400, 'INVALID_MONTH', 'Mês inválido. Use o formato AAAA-MM.');
    }
    month = parsed;
  }

  const months = lastMonths(month, INDICATOR_MONTHS);
  const windowFrom = months[0];
  const bounds = monthBounds(month);
  const daysInMonth = Number(bounds.to.slice(8, 10));
  const apptRange = dayRangeUtc(month, timezone, daysInMonth);
  if (!apptRange) {
    throw new TenantAccessError(400, 'INVALID_MONTH', 'Mês inválido. Use o formato AAAA-MM.');
  }

  const [paid, due, open, completed, noShow, cancelled, awaiting, customers] = await Promise.all([
    // Pagos nos 6 meses (por dia do pagamento).
    fetchPaged((a, b) =>
      db
        .from('financial_entries')
        .select('kind, amount_cents, paid_at, category')
        .eq('company_id', scope.companyId)
        .eq('status', 'paid')
        .gte('paid_at', windowFrom)
        .lte('paid_at', bounds.to)
        .order('paid_at', { ascending: true })
        .order('id', { ascending: true })
        .range(a, b)
    ),
    // Receitas com vencimento no mês, exceto canceladas.
    fetchPaged((a, b) =>
      db
        .from('financial_entries')
        .select('status, amount_cents, due_date')
        .eq('company_id', scope.companyId)
        .eq('kind', 'income')
        .neq('status', 'cancelled')
        .gte('due_date', bounds.from)
        .lte('due_date', bounds.to)
        .order('due_date', { ascending: true })
        .order('id', { ascending: true })
        .range(a, b)
    ),
    // Receitas previstas em aberto, de qualquer data.
    fetchPaged((a, b) =>
      db
        .from('financial_entries')
        .select('amount_cents, due_date')
        .eq('company_id', scope.companyId)
        .eq('kind', 'income')
        .eq('status', 'planned')
        .order('due_date', { ascending: true })
        .order('id', { ascending: true })
        .range(a, b)
    ),
    countAppointments(db, scope.companyId, apptRange, ['completed']),
    countAppointments(db, scope.companyId, apptRange, ['no_show']),
    countAppointments(db, scope.companyId, apptRange, ['cancelled']),
    // Aguardando baixa: já passaram do horário e continuam agendados ou confirmados.
    countAppointments(db, scope.companyId, apptRange, ['scheduled', 'confirmed'], now.toISOString()),
    // Clientes ativos (anonimizados ficam arquivados e não entram).
    fetchPaged((a, b) =>
      db
        .from('contacts')
        .select('birth_date')
        .eq('company_id', scope.companyId)
        .eq('status', 'active')
        .order('id', { ascending: true })
        .range(a, b)
    ),
  ]);

  const paidRows: PaidRow[] = paid.rows.map((r: any) => ({
    kind: r.kind === 'expense' ? 'expense' : 'income',
    amount_cents: toCents(r.amount_cents),
    paid_at: String(r.paid_at),
    category: typeof r.category === 'string' ? r.category : null,
  }));
  const dueRows: DueRow[] = due.rows.map((r: any) => ({
    status: r.status === 'paid' ? 'paid' : 'planned',
    amount_cents: toCents(r.amount_cents),
    due_date: String(r.due_date),
  }));
  const openRows = open.rows.map((r: any) => ({
    amount_cents: toCents(r.amount_cents),
    due_date: String(r.due_date),
  }));
  const birthDates = customers.rows.map((r: any) => (typeof r.birth_date === 'string' ? r.birth_date : null));

  return {
    month,
    today,
    timezone,
    months: summarizeMonths(paidRows, months),
    daily: dailySeries(paidRows, month),
    expenseCategories: expensesByCategory(paidRows, month),
    dueInMonth: summarizeDueInMonth(dueRows, month, today),
    openIncome: summarizeOpenIncome(openRows, today),
    attendance: { completed, noShow, cancelled, awaiting },
    ageBands: ageBandCounts(birthDates, today),
    customersTotal: birthDates.length,
    truncated: {
      finance: paid.truncated || due.truncated || open.truncated,
      customers: customers.truncated,
    },
  };
}
