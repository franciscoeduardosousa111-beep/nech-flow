// Visão Mês da agenda: funções puras sobre datas de calendário (AAAA-MM-DD), sem fuso e sem rede.
// A grade sempre tem 6 semanas (42 dias), começando na segunda-feira. 42 dias cabem na
// consulta do servidor (máximo de 62 dias por pedido).

import { addDays, startOfWeek } from './zonedTime';

export const MONTH_GRID_DAYS = 42;

const MONTH_NAMES = [
  'janeiro',
  'fevereiro',
  'março',
  'abril',
  'maio',
  'junho',
  'julho',
  'agosto',
  'setembro',
  'outubro',
  'novembro',
  'dezembro',
];

export const WEEKDAY_SHORT = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Dia 1º do mês da data informada. */
export function firstOfMonth(dateStr: string): string {
  const m = DATE_RE.exec(dateStr);
  return m ? `${m[1]}-${m[2]}-01` : dateStr;
}

/** Primeiro dia (segunda-feira) da grade do mês. */
export function monthGridStart(dateStr: string): string {
  return startOfWeek(firstOfMonth(dateStr));
}

/** Os 42 dias da grade do mês. */
export function monthGridDays(dateStr: string): string[] {
  const start = monthGridStart(dateStr);
  return Array.from({ length: MONTH_GRID_DAYS }, (_, i) => addDays(start, i));
}

/** Dia 1º do mês anterior (-1) ou seguinte (+1). */
export function shiftMonthFirst(dateStr: string, delta: 1 | -1): string {
  const m = DATE_RE.exec(dateStr);
  if (!m) return dateStr;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1 + delta, 1));
  return d.toISOString().slice(0, 10);
}

/** 2026-11-29 -> "novembro de 2026". */
export function monthTitle(dateStr: string): string {
  const m = DATE_RE.exec(dateStr);
  if (!m) return dateStr;
  return `${MONTH_NAMES[Number(m[2]) - 1]} de ${m[1]}`;
}

/** O dia pertence ao mesmo mês e ano da data de referência? */
export function inSameMonth(day: string, reference: string): boolean {
  return day.slice(0, 7) === reference.slice(0, 7);
}

/** Quantos agendamentos aparecem por dia na grade; o resto vira "+N". */
export const MONTH_CELL_VISIBLE = 3;
