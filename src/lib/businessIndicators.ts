// Indicadores do negócio (financeiro, comparecimento e perfil de idade).
// Funções PURAS, em centavos inteiros e datas de calendário AAAA-MM-DD.
// Usadas pelo servidor (monta a resposta) e pela tela (só mostra). Sem rede e sem banco.

import { monthBounds } from './financeFormat';

/** Quantos meses o gráfico "Receitas x despesas" mostra (o mês escolhido e os 5 anteriores). */
export const INDICATOR_MONTHS = 6;

/** Máximo de linhas lidas por consulta. Passou disso, a resposta avisa que está incompleta. */
export const INDICATOR_ROW_CAP = 5000;

export type PaidRow = {
  kind: 'income' | 'expense';
  amount_cents: number;
  /** Dia do pagamento, AAAA-MM-DD. */
  paid_at: string;
  category: string | null;
};

export type DueRow = {
  status: 'planned' | 'paid' | 'cancelled';
  amount_cents: number;
  due_date: string;
};

export type MonthPoint = {
  /** Primeiro dia do mês, AAAA-MM-01. */
  month: string;
  incomeCents: number;
  expenseCents: number;
  /** Quantidade de recebimentos pagos no mês (base do ticket médio). */
  incomeCount: number;
};

export type DayPoint = { day: number; incomeCents: number; expenseCents: number };
export type CategorySlice = { label: string; cents: number; kind: 'named' | 'others' | 'none' };
export type AgeBand = { label: string; count: number };
export type OpenIncome = { openCents: number; openCount: number; overdueCents: number; overdueCount: number };
export type Attendance = { completed: number; noShow: number; cancelled: number; awaiting: number };

export interface BusinessIndicatorsResult {
  /** Mês escolhido (primeiro dia). */
  month: string;
  /** Hoje no fuso da empresa. */
  today: string;
  timezone: string;
  /** Do mais antigo ao mais novo; o último é o mês escolhido. */
  months: MonthPoint[];
  daily: DayPoint[];
  expenseCategories: CategorySlice[];
  /** Receitas com vencimento no mês (sem as canceladas). */
  dueInMonth: { totalCents: number; overdueCents: number };
  /** Receitas previstas em aberto, de qualquer data. */
  openIncome: OpenIncome;
  attendance: Attendance;
  /** Clientes ativos por faixa de idade (inclui "Não informado"). */
  ageBands: AgeBand[];
  customersTotal: number;
  truncated: { finance: boolean; customers: boolean };
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

/** Primeiro dia do mês de uma data AAAA-MM-DD (ou AAAA-MM). */
export function firstOfMonthStr(date: string): string {
  return `${date.slice(0, 7)}-01`;
}

/** Os `count` meses terminando em `anchor`, do mais antigo ao mais novo (todos no dia 1). */
export function lastMonths(anchor: string, count: number = INDICATOR_MONTHS): string[] {
  const [y, m] = anchor.split('-').map(Number);
  const out: string[] = [];
  for (let i = count - 1; i >= 0; i -= 1) {
    const d = new Date(Date.UTC(y, m - 1 - i, 1));
    out.push(`${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-01`);
  }
  return out;
}

/** Receitas, despesas e nº de recebimentos PAGOS por mês. Meses sem lançamento ficam com zero. */
export function summarizeMonths(rows: readonly PaidRow[], months: readonly string[]): MonthPoint[] {
  const points = new Map<string, MonthPoint>();
  for (const month of months) {
    points.set(month.slice(0, 7), { month, incomeCents: 0, expenseCents: 0, incomeCount: 0 });
  }
  for (const row of rows) {
    const point = points.get(row.paid_at.slice(0, 7));
    if (!point) continue;
    if (row.kind === 'income') {
      point.incomeCents += row.amount_cents;
      point.incomeCount += 1;
    } else {
      point.expenseCents += row.amount_cents;
    }
  }
  return months.map((m) => points.get(m.slice(0, 7))!);
}

/** Ticket médio do mês em centavos (arredondado), ou null se não houve recebimento. */
export function averageTicketCents(point: Pick<MonthPoint, 'incomeCents' | 'incomeCount'>): number | null {
  if (point.incomeCount <= 0) return null;
  return Math.round(point.incomeCents / point.incomeCount);
}

/** Variação percentual inteira entre dois valores; null quando o anterior é zero (não existe base). */
export function percentChange(current: number, previous: number): number | null {
  if (previous <= 0) return null;
  return Math.round(((current - previous) * 100) / previous);
}

/** Movimentação por dia do mês (pagos). Sempre devolve todos os dias do mês. */
export function dailySeries(rows: readonly PaidRow[], monthFirst: string): DayPoint[] {
  const prefix = monthFirst.slice(0, 7);
  const lastDay = Number(monthBounds(monthFirst).to.slice(8, 10));
  const days: DayPoint[] = Array.from({ length: lastDay }, (_, i) => ({
    day: i + 1,
    incomeCents: 0,
    expenseCents: 0,
  }));
  for (const row of rows) {
    if (row.paid_at.slice(0, 7) !== prefix) continue;
    const day = Number(row.paid_at.slice(8, 10));
    const point = days[day - 1];
    if (!point) continue;
    if (row.kind === 'income') point.incomeCents += row.amount_cents;
    else point.expenseCents += row.amount_cents;
  }
  return days;
}

/** Chave para juntar "Alimentação", "alimentacao " e "ALIMENTAÇÃO" na mesma categoria. */
export function categoryKey(raw: string | null | undefined): string {
  return (raw ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

/**
 * Despesas pagas do mês por categoria. Até `maxNamed` categorias com nome, o resto vira "Outras",
 * e o que não tem categoria aparece à parte como "Sem categoria". Ordem: maiores primeiro.
 */
export function expensesByCategory(rows: readonly PaidRow[], monthFirst: string, maxNamed = 5): CategorySlice[] {
  const prefix = monthFirst.slice(0, 7);
  const groups = new Map<string, { label: string; cents: number }>();
  let noneCents = 0;
  for (const row of rows) {
    if (row.kind !== 'expense' || row.paid_at.slice(0, 7) !== prefix) continue;
    const key = categoryKey(row.category);
    if (key === '') {
      noneCents += row.amount_cents;
      continue;
    }
    const current = groups.get(key);
    if (current) current.cents += row.amount_cents;
    else groups.set(key, { label: (row.category ?? '').replace(/\s+/g, ' ').trim(), cents: row.amount_cents });
  }
  const sorted = [...groups.values()].sort((a, b) => b.cents - a.cents || a.label.localeCompare(b.label, 'pt-BR'));
  const slices: CategorySlice[] = sorted.slice(0, maxNamed).map((g) => ({ label: g.label, cents: g.cents, kind: 'named' }));
  const othersCents = sorted.slice(maxNamed).reduce((sum, g) => sum + g.cents, 0);
  if (othersCents > 0) slices.push({ label: 'Outras', cents: othersCents, kind: 'others' });
  if (noneCents > 0) slices.push({ label: 'Sem categoria', cents: noneCents, kind: 'none' });
  return slices;
}

/** Receitas previstas em aberto. Vencida = vencimento ANTES de hoje (vence hoje não é vencida). */
export function summarizeOpenIncome(rows: readonly Pick<DueRow, 'amount_cents' | 'due_date'>[], today: string): OpenIncome {
  const total: OpenIncome = { openCents: 0, openCount: 0, overdueCents: 0, overdueCount: 0 };
  for (const row of rows) {
    total.openCents += row.amount_cents;
    total.openCount += 1;
    if (row.due_date < today) {
      total.overdueCents += row.amount_cents;
      total.overdueCount += 1;
    }
  }
  return total;
}

/** Receitas com vencimento no mês (sem as canceladas) e quanto delas está vencido e não pago. */
export function summarizeDueInMonth(
  rows: readonly DueRow[],
  monthFirst: string,
  today: string
): { totalCents: number; overdueCents: number } {
  const prefix = monthFirst.slice(0, 7);
  let totalCents = 0;
  let overdueCents = 0;
  for (const row of rows) {
    if (row.status === 'cancelled' || row.due_date.slice(0, 7) !== prefix) continue;
    totalCents += row.amount_cents;
    if (row.status === 'planned' && row.due_date < today) overdueCents += row.amount_cents;
  }
  return { totalCents, overdueCents };
}

/** Percentual inteiro de inadimplência; null quando não há receita vencendo no mês. */
export function overduePercent(totalCents: number, overdueCents: number): number | null {
  if (totalCents <= 0) return null;
  return Math.round((overdueCents * 100) / totalCents);
}

/** Comparecimento: realizados ÷ (realizados + faltas + cancelados). Null sem nenhum atendimento encerrado. */
export function attendancePercent(a: Attendance): number | null {
  const closed = a.completed + a.noShow + a.cancelled;
  if (closed <= 0) return null;
  return Math.round((a.completed * 100) / closed);
}

export const AGE_BAND_LABELS = ['Até 17', '18–24', '25–34', '35–44', '45–54', '55+', 'Não informado'] as const;

/** Idade completa em anos numa data; null se alguma data for inválida ou o nascimento for no futuro. */
export function ageOn(birthDate: string, today: string): number | null {
  const b = /^(\d{4})-(\d{2})-(\d{2})$/.exec(birthDate);
  const t = /^(\d{4})-(\d{2})-(\d{2})$/.exec(today);
  if (!b || !t) return null;
  let age = Number(t[1]) - Number(b[1]);
  if (Number(t[2]) * 100 + Number(t[3]) < Number(b[2]) * 100 + Number(b[3])) age -= 1;
  return age < 0 ? null : age;
}

/** Conta clientes por faixa de idade. Sem data (ou data impossível) cai em "Não informado". */
export function ageBandCounts(birthDates: readonly (string | null)[], today: string): AgeBand[] {
  const counts = new Array<number>(AGE_BAND_LABELS.length).fill(0);
  for (const raw of birthDates) {
    const age = raw ? ageOn(raw, today) : null;
    let index = 6;
    if (age !== null) {
      if (age <= 17) index = 0;
      else if (age <= 24) index = 1;
      else if (age <= 34) index = 2;
      else if (age <= 44) index = 3;
      else if (age <= 54) index = 4;
      else index = 5;
    }
    counts[index] += 1;
  }
  return AGE_BAND_LABELS.map((label, i) => ({ label, count: counts[i] }));
}
