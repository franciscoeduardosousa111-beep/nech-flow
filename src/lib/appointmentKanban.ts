// Funil de agendamentos: funções puras (sem rede e sem tela).

import type { Appointment, AppointmentStatus } from '../types';
import { firstOfMonth, shiftMonthFirst } from './agendaMonth';
import { APPOINTMENT_STATUS_ORDER } from './appointmentFormat';
import { addDays, startOfWeek } from './zonedTime';

export type KanbanPeriod = 'week' | 'month';

/** Primeiro dia e quantidade de dias do período que contém a data (AAAA-MM-DD). */
export function kanbanRange(period: KanbanPeriod, date: string): { start: string; days: number } {
  if (period === 'week') return { start: startOfWeek(date), days: 7 };
  const start = firstOfMonth(date);
  const next = shiftMonthFirst(start, 1);
  const days = Math.round((Date.parse(next) - Date.parse(start)) / 86400000);
  return { start, days };
}

/** Data de referência do período anterior (-1) ou seguinte (+1). */
export function shiftKanbanDate(period: KanbanPeriod, date: string, delta: 1 | -1): string {
  return period === 'week' ? addDays(date, delta * 7) : shiftMonthFirst(date, delta);
}

/** Separa os agendamentos por status, cada coluna em ordem de horário. */
export function groupByStatus(items: Appointment[]): Record<AppointmentStatus, Appointment[]> {
  const groups = Object.fromEntries(
    APPOINTMENT_STATUS_ORDER.map((status) => [status, [] as Appointment[]]),
  ) as Record<AppointmentStatus, Appointment[]>;
  for (const item of items) {
    groups[item.status]?.push(item);
  }
  for (const status of APPOINTMENT_STATUS_ORDER) {
    groups[status].sort((a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at));
  }
  return groups;
}

/** Converte o texto recebido ao soltar o card em um status válido, ou null. */
export function parseKanbanStatus(raw: unknown): AppointmentStatus | null {
  return APPOINTMENT_STATUS_ORDER.find((status) => status === raw) ?? null;
}
