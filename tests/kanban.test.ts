import { describe, it, expect } from 'vitest';
import { LEAD_TEMPERATURES, parseLeadTemperature } from '../server/leadTemperature';
import { groupByStatus, kanbanRange, parseKanbanStatus, shiftKanbanDate } from '../src/lib/appointmentKanban';
import type { Appointment } from '../src/types';

const item = (id: string, status: Appointment['status'], starts_at: string) =>
  ({ id, status, starts_at }) as Appointment;

describe('funil de agendamentos', () => {
  it('semana começa na segunda e tem 7 dias', () => {
    expect(kanbanRange('week', '2026-11-29')).toEqual({ start: '2026-11-23', days: 7 });
  });

  it('mês usa a quantidade certa de dias', () => {
    expect(kanbanRange('month', '2026-11-29')).toEqual({ start: '2026-11-01', days: 30 });
    expect(kanbanRange('month', '2026-12-15')).toEqual({ start: '2026-12-01', days: 31 });
    expect(kanbanRange('month', '2027-02-10')).toEqual({ start: '2027-02-01', days: 28 });
  });

  it('avança e volta o período', () => {
    expect(shiftKanbanDate('week', '2026-11-29', 1)).toBe('2026-12-06');
    expect(shiftKanbanDate('month', '2026-12-15', 1)).toBe('2027-01-01');
    expect(shiftKanbanDate('month', '2026-01-31', -1)).toBe('2025-12-01');
  });

  it('separa por status e ordena por horário', () => {
    const groups = groupByStatus([
      item('b', 'scheduled', '2026-11-25T15:00:00Z'),
      item('a', 'scheduled', '2026-11-24T15:00:00Z'),
      item('c', 'cancelled', '2026-11-24T15:00:00Z'),
    ]);
    expect(groups.scheduled.map((a) => a.id)).toEqual(['a', 'b']);
    expect(groups.cancelled.map((a) => a.id)).toEqual(['c']);
    expect(groups.confirmed).toEqual([]);
  });

  it('só aceita status que existem', () => {
    expect(parseKanbanStatus('confirmed')).toBe('confirmed');
    expect(parseKanbanStatus('')).toBeNull();
    expect(parseKanbanStatus('pago')).toBeNull();
  });
});

describe('parseLeadTemperature', () => {
  it('aceita as 4 temperaturas', () => {
    expect(LEAD_TEMPERATURES).toHaveLength(4);
    for (const t of LEAD_TEMPERATURES) {
      expect(parseLeadTemperature(t)).toBe(t);
    }
  });

  it('recusa valores inválidos', () => {
    for (const raw of ['frio', '', null, undefined, 123]) {
      expect(parseLeadTemperature(raw)).toBeNull();
    }
  });
});
