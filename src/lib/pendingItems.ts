// Lista de pendências do Painel. Funções PURAS: o servidor só conta, a tela monta a lista.
// Tudo é calculado quando a tela abre. Nada é enviado, agendado ou alterado por aqui.

import { formatBRL } from './financeFormat';

/** Depois de quantos dias um orçamento, documento ou questionário parado vira pendência. */
export const STALE_DAYS = 7;

export type PendingCounts = {
  overdueIncome: { count: number; cents: number };
  overdueExpense: { count: number; cents: number };
  appointmentsAwaiting: { count: number; oldestDay: string | null };
  cashOpenOldDays: number;
  quotesOpenStale: number;
  documentsUnsignedStale: number;
  questionnairesDraftStale: number;
  stockEmpty: number;
};

export interface PendingResult {
  /** Hoje no fuso da empresa. */
  today: string;
  timezone: string;
  counts: PendingCounts;
  /** true se alguma lista passou do limite de linhas lidas (valores em R$ podem estar incompletos). */
  truncated: boolean;
}

export type PendingSeverity = 'high' | 'medium' | 'low';

export type PendingItem = {
  id: string;
  severity: PendingSeverity;
  title: string;
  detail: string;
  /** Rota da tela onde a pessoa resolve. */
  to: '/financeiro' | '/agenda' | '/contas' | '/clientes' | '/estoque';
  count: number;
};

const SEVERITY_ORDER: Record<PendingSeverity, number> = { high: 0, medium: 1, low: 2 };

function plural(n: number, one: string, many: string): string {
  return n === 1 ? `1 ${one}` : `${n} ${many}`;
}

function brDay(day: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : day;
}

/** Soma de contas vencidas em aberto (vencimento ANTES de hoje; vence hoje não é vencida). */
export function summarizeOverdue(
  rows: readonly { amount_cents: number; due_date: string }[],
  today: string,
): { count: number; cents: number } {
  let count = 0;
  let cents = 0;
  for (const row of rows) {
    if (row.due_date < today) {
      count += 1;
      cents += row.amount_cents;
    }
  }
  return { count, cents };
}

/** Transforma as contagens em itens, só os que têm pelo menos 1, do mais urgente ao menos. */
export function buildPendingItems(c: PendingCounts): PendingItem[] {
  const items: PendingItem[] = [];

  if (c.overdueIncome.count > 0) {
    items.push({
      id: 'overdue_income',
      severity: 'high',
      title: 'Receitas vencidas',
      detail: `${plural(c.overdueIncome.count, 'conta', 'contas')} a receber, ${formatBRL(c.overdueIncome.cents)} em atraso.`,
      to: '/financeiro',
      count: c.overdueIncome.count,
    });
  }
  if (c.overdueExpense.count > 0) {
    items.push({
      id: 'overdue_expense',
      severity: 'high',
      title: 'Contas a pagar vencidas',
      detail: `${plural(c.overdueExpense.count, 'conta', 'contas')}, ${formatBRL(c.overdueExpense.cents)} em atraso.`,
      to: '/financeiro',
      count: c.overdueExpense.count,
    });
  }
  if (c.appointmentsAwaiting.count > 0) {
    const since = c.appointmentsAwaiting.oldestDay ? ` O mais antigo é de ${brDay(c.appointmentsAwaiting.oldestDay)}.` : '';
    items.push({
      id: 'appointments_awaiting',
      severity: 'medium',
      title: 'Agendamentos sem baixa',
      detail: `${plural(c.appointmentsAwaiting.count, 'atendimento já passou', 'atendimentos já passaram')} e ainda ${c.appointmentsAwaiting.count === 1 ? 'está' : 'estão'} como agendado ou confirmado.${since}`,
      to: '/agenda',
      count: c.appointmentsAwaiting.count,
    });
  }
  if (c.cashOpenOldDays > 0) {
    items.push({
      id: 'cash_open_old',
      severity: 'medium',
      title: 'Caixa aberto de outro dia',
      detail: `${plural(c.cashOpenOldDays, 'caixa foi aberto', 'caixas foram abertos')} antes de hoje e ainda não ${c.cashOpenOldDays === 1 ? 'foi fechado' : 'foram fechados'}.`,
      to: '/contas',
      count: c.cashOpenOldDays,
    });
  }
  if (c.quotesOpenStale > 0) {
    items.push({
      id: 'quotes_open_stale',
      severity: 'low',
      title: 'Orçamentos parados',
      detail: `${plural(c.quotesOpenStale, 'orçamento', 'orçamentos')} em aberto há mais de ${STALE_DAYS} dias, sem aprovar nem recusar.`,
      to: '/clientes',
      count: c.quotesOpenStale,
    });
  }
  if (c.documentsUnsignedStale > 0) {
    items.push({
      id: 'documents_unsigned_stale',
      severity: 'low',
      title: 'Documentos sem assinatura',
      detail: `${plural(c.documentsUnsignedStale, 'documento', 'documentos')} em rascunho ou emitido há mais de ${STALE_DAYS} dias, ainda sem assinar.`,
      to: '/clientes',
      count: c.documentsUnsignedStale,
    });
  }
  if (c.questionnairesDraftStale > 0) {
    items.push({
      id: 'questionnaires_draft_stale',
      severity: 'low',
      title: 'Questionários incompletos',
      detail: `${plural(c.questionnairesDraftStale, 'questionário', 'questionários')} em rascunho há mais de ${STALE_DAYS} dias.`,
      to: '/clientes',
      count: c.questionnairesDraftStale,
    });
  }
  if (c.stockEmpty > 0) {
    items.push({
      id: 'stock_empty',
      severity: 'medium',
      title: 'Estoque zerado',
      detail: `${plural(c.stockEmpty, 'item ativo está', 'itens ativos estão')} sem saldo.`,
      to: '/estoque',
      count: c.stockEmpty,
    });
  }

  // Ordem estável: urgência primeiro; empate mantém a ordem acima.
  return items
    .map((item, index) => ({ item, index }))
    .sort((a, b) => SEVERITY_ORDER[a.item.severity] - SEVERITY_ORDER[b.item.severity] || a.index - b.index)
    .map(({ item }) => item);
}
