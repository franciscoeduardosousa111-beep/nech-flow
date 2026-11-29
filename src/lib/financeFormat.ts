// Funções puras do financeiro (F6): dinheiro em centavos, totais e rótulos.
// Sem rede: pode ser testada sozinha. Nunca use número decimal para somar dinheiro.
import type { FinancialEntry, FinancialKind, FinancialStatus, PaymentMethod } from '../types';
import { dateInZone, formatDateBr, timeInZone } from './zonedTime';

const BRL = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

/** 123456 -> "R$ 1.234,56". */
export function formatBRL(cents: number): string {
  return BRL.format(cents / 100);
}

/**
 * Texto digitado -> centavos inteiros, ou null se inválido.
 * Aceita "1.234,56", "1234,56", "10", "10,5", "R$ 10,00" e "10.50".
 * Recusa zero, negativo e mais de 2 casas decimais. Não usa ponto flutuante.
 */
export function parseMoneyToCents(raw: string): number | null {
  const text = raw.replace(/R\$/gi, '').replace(/\s+/g, '');
  if (!text || /[^0-9.,]/.test(text)) return null;

  let intPart: string;
  let decPart = '';
  const lastComma = text.lastIndexOf(',');
  if (lastComma >= 0) {
    if (text.indexOf(',') !== lastComma) return null;
    intPart = text.slice(0, lastComma).replace(/\./g, '');
    decPart = text.slice(lastComma + 1);
  } else {
    const lastDot = text.lastIndexOf('.');
    const after = lastDot >= 0 ? text.length - lastDot - 1 : 0;
    if (lastDot >= 0 && after >= 1 && after <= 2 && text.indexOf('.') === lastDot) {
      intPart = text.slice(0, lastDot);
      decPart = text.slice(lastDot + 1);
    } else {
      intPart = text.replace(/\./g, '');
    }
  }
  if (!/^\d+$/.test(intPart || '0') || decPart.length > 2 || (decPart && !/^\d+$/.test(decPart))) return null;
  const cents = Number(intPart || '0') * 100 + Number(decPart.padEnd(2, '0') || '0');
  if (!Number.isSafeInteger(cents) || cents < 1 || cents > 10_000_000_000) return null;
  return cents;
}

/** 1050 -> "10,50" (para preencher o campo de edição). */
export function centsToInput(cents: number): string {
  const reais = Math.floor(cents / 100);
  const rest = String(cents % 100).padStart(2, '0');
  return `${reais},${rest}`;
}

export const KIND_LABEL: Record<FinancialKind, string> = {
  income: 'Receita',
  expense: 'Despesa',
};

export const FINANCIAL_STATUS_META: Record<FinancialStatus, { label: string; badge: string }> = {
  planned: { label: 'Previsto', badge: 'bg-amber-100 text-amber-800' },
  paid: { label: 'Pago', badge: 'bg-emerald-100 text-emerald-800' },
  cancelled: { label: 'Cancelado', badge: 'bg-gray-200 text-gray-600' },
};

export const PAYMENT_METHOD_LABEL: Record<PaymentMethod, string> = {
  cash: 'Dinheiro',
  pix: 'Pix',
  credit_card: 'Cartão de crédito',
  debit_card: 'Cartão de débito',
  bank_slip: 'Boleto',
  transfer: 'Transferência',
  check: 'Cheque',
  other: 'Outro',
};

export const PAYMENT_METHOD_ORDER: PaymentMethod[] = [
  'pix',
  'cash',
  'credit_card',
  'debit_card',
  'bank_slip',
  'transfer',
  'check',
  'other',
];

/** Dia que o lançamento ocupa no fluxo: pago = dia do pagamento; demais = vencimento. */
export function referenceDate(entry: Pick<FinancialEntry, 'status' | 'paid_at' | 'due_date'>): string {
  return entry.status === 'paid' && entry.paid_at ? entry.paid_at : entry.due_date;
}

export type FinanceTotals = {
  incomePaid: number;
  expensePaid: number;
  balancePaid: number;
  incomePlanned: number;
  expensePlanned: number;
};

/** Totais em centavos. Lançamentos cancelados não entram em nenhuma conta. */
export function summarizeEntries(items: readonly FinancialEntry[]): FinanceTotals {
  const t: FinanceTotals = { incomePaid: 0, expensePaid: 0, balancePaid: 0, incomePlanned: 0, expensePlanned: 0 };
  for (const e of items) {
    if (e.status === 'cancelled') continue;
    if (e.status === 'paid') {
      if (e.kind === 'income') t.incomePaid += e.amount_cents;
      else t.expensePaid += e.amount_cents;
    } else if (e.kind === 'income') {
      t.incomePlanned += e.amount_cents;
    } else {
      t.expensePlanned += e.amount_cents;
    }
  }
  t.balancePaid = t.incomePaid - t.expensePaid;
  return t;
}

export type DebitTotals = { openCents: number; overdueCents: number; openCount: number; overdueCount: number };

/** Débito vencido: ainda previsto e com vencimento ANTES de hoje (datas AAAA-MM-DD). Vence hoje = não vencido. */
export function isDebtOverdue(entry: Pick<FinancialEntry, 'status' | 'due_date'>, today: string): boolean {
  return entry.status === 'planned' && entry.due_date < today;
}

/** Totais em centavos dos débitos em aberto. Só conta receita prevista; pago e cancelado ficam de fora. */
export function summarizeDebits(items: readonly FinancialEntry[], today: string): DebitTotals {
  const t: DebitTotals = { openCents: 0, overdueCents: 0, openCount: 0, overdueCount: 0 };
  for (const e of items) {
    if (e.kind !== 'income' || e.status !== 'planned') continue;
    t.openCents += e.amount_cents;
    t.openCount += 1;
    if (isDebtOverdue(e, today)) {
      t.overdueCents += e.amount_cents;
      t.overdueCount += 1;
    }
  }
  return t;
}

export type MethodRow = { method: PaymentMethod | null; income: number; expense: number; balance: number };

/** Conferência por meio de pagamento: só lançamentos pagos. "Sem meio informado" fica por último. */
export function summarizeByMethod(items: readonly FinancialEntry[]): { rows: MethodRow[]; total: MethodRow } {
  const map = new Map<PaymentMethod | null, MethodRow>();
  for (const e of items) {
    if (e.status !== 'paid') continue;
    const key = e.payment_method;
    const row = map.get(key) ?? { method: key, income: 0, expense: 0, balance: 0 };
    if (e.kind === 'income') row.income += e.amount_cents;
    else row.expense += e.amount_cents;
    row.balance = row.income - row.expense;
    map.set(key, row);
  }
  const rows = [...map.values()].sort((a, b) => {
    if (a.method === null) return 1;
    if (b.method === null) return -1;
    return PAYMENT_METHOD_ORDER.indexOf(a.method) - PAYMENT_METHOD_ORDER.indexOf(b.method);
  });
  const total: MethodRow = { method: null, income: 0, expense: 0, balance: 0 };
  for (const r of rows) {
    total.income += r.income;
    total.expense += r.expense;
  }
  total.balance = total.income - total.expense;
  return { rows, total };
}

/** Primeiro e último dia do mês de uma data AAAA-MM-DD. */
export function monthBounds(date: string): { from: string; to: string } {
  const [y, m] = date.split('-').map(Number);
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const mm = String(m).padStart(2, '0');
  return { from: `${y}-${mm}-01`, to: `${y}-${mm}-${String(last).padStart(2, '0')}` };
}

/** Move uma data AAAA-MM-DD para o dia 1 do mês seguinte (+1) ou anterior (-1). */
export function shiftMonth(date: string, delta: 1 | -1): string {
  const [y, m] = date.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-01`;
}

const MONTH_FORMAT = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric', timeZone: 'UTC' });

/** "2026-11-15" -> "novembro de 2026". */
export function formatMonthLabel(date: string): string {
  const [y, m] = date.split('-').map(Number);
  return MONTH_FORMAT.format(new Date(Date.UTC(y, m - 1, 1)));
}

/**
 * Como parseMoneyToCents, mas aceita zero (saldo inicial e valor contado do caixa).
 * Continua recusando negativo, mais de 2 casas decimais e texto. Sem ponto flutuante.
 */
export function parseMoneyAllowZero(raw: string): number | null {
  const text = raw.replace(/R\$/gi, '').replace(/\s+/g, '');
  if (/^0+([.,]0{1,2})?$/.test(text)) return 0;
  return parseMoneyToCents(raw);
}

export type CashDifference = { tone: 'ok' | 'short' | 'over'; label: string };

/** Diferença do fechamento (contado − sistema): 0 conferido, negativo falta, positivo sobra. */
export function describeCashDifference(differenceCents: number): CashDifference {
  if (differenceCents === 0) return { tone: 'ok', label: 'Conferido' };
  if (differenceCents < 0) return { tone: 'short', label: `Falta · ${formatBRL(-differenceCents)}` };
  return { tone: 'over', label: `Sobra · ${formatBRL(differenceCents)}` };
}

export const CASH_DIFFERENCE_BADGE: Record<CashDifference['tone'], string> = {
  ok: 'bg-emerald-100 text-emerald-800',
  short: 'bg-red-100 text-red-800',
  over: 'bg-amber-100 text-amber-800',
};

/** Data e hora de um instante (ISO) no fuso da empresa: "29/11/2026 às 16:18". */
export function formatDateTimeBr(iso: string, zone: string): string {
  return `${formatDateBr(dateInZone(iso, zone))} às ${timeInZone(iso, zone)}`;
}
