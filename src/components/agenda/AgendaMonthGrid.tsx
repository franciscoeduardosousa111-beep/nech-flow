import React from 'react';
import { APPOINTMENT_STATUS_META, APPOINTMENT_STATUS_ORDER, firstName } from '../../lib/appointmentFormat';
import { MONTH_CELL_VISIBLE, WEEKDAY_SHORT, inSameMonth, monthGridDays } from '../../lib/agendaMonth';
import { timeInZone } from '../../lib/zonedTime';
import type { Appointment } from '../../types';

type Props = {
  /** Qualquer data do mês exibido. */
  reference: string;
  today: string;
  tz: string;
  /** Agendamentos agrupados por dia (AAAA-MM-DD no fuso da empresa), já em ordem de horário. */
  byDay: Map<string, Appointment[]>;
  onSelectDay: (day: string) => void;
};

/** Grade do mês: só para enxergar. Clicar num dia abre a visão Dia, onde ficam as ações. */
export function AgendaMonthGrid({ reference, today, tz, byDay, onSelectDay }: Props) {
  const days = monthGridDays(reference);
  return (
    <div className="space-y-3">
      <ul aria-label="Legenda das situações" className="flex flex-wrap items-center gap-2">
        {APPOINTMENT_STATUS_ORDER.map((s) => (
          <li key={s} className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${APPOINTMENT_STATUS_META[s].badge}`}>
            {APPOINTMENT_STATUS_META[s].label}
          </li>
        ))}
      </ul>
      <div className="overflow-x-auto rounded-[24px] border border-gray-200 bg-white shadow-sm">
        <div className="min-w-[640px]">
          <div className="grid grid-cols-7 border-b border-gray-100 bg-gray-50">
            {WEEKDAY_SHORT.map((w) => (
              <div key={w} className="px-2 py-2.5 text-center text-[11px] font-semibold uppercase tracking-wide text-gray-500">
                {w}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7">
            {days.map((day) => {
              const list = [...(byDay.get(day) || [])].sort((a, b) => a.starts_at.localeCompare(b.starts_at));
              const visible = list.slice(0, MONTH_CELL_VISIBLE);
              const extra = list.length - visible.length;
              const outside = !inSameMonth(day, reference);
              const isToday = day === today;
              return (
                <button
                  key={day}
                  type="button"
                  onClick={() => onSelectDay(day)}
                  aria-label={`${day.slice(8, 10)}/${day.slice(5, 7)}: ${list.length} no dia. Abrir o dia`}
                  className={`flex min-h-[104px] flex-col items-stretch gap-1 border-b border-r border-gray-100 p-1.5 text-left transition-colors hover:bg-indigo-50/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-indigo-500 ${
                    outside ? 'bg-gray-50/70' : 'bg-white'
                  }`}
                >
                  <span
                    className={`inline-flex h-6 w-6 items-center justify-center self-start rounded-full text-xs font-semibold ${
                      isToday ? 'bg-indigo-700 text-white' : outside ? 'text-gray-400' : 'text-gray-700'
                    }`}
                  >
                    {Number(day.slice(8, 10))}
                  </span>
                  {visible.map((a) => {
                    const meta = APPOINTMENT_STATUS_META[a.status];
                    const who = a.customer && !a.customer.anonymized ? firstName(a.customer.name) : '—';
                    return (
                      <span
                        key={a.id}
                        className={`truncate rounded-md px-1.5 py-0.5 text-[11px] font-medium ${meta.badge} ${
                          a.status === 'cancelled' ? 'line-through opacity-70' : ''
                        }`}
                        title={`${timeInZone(a.starts_at, tz)} ${who} · ${meta.label}`}
                      >
                        {timeInZone(a.starts_at, tz)} {who}
                      </span>
                    );
                  })}
                  {extra > 0 && <span className="px-1 text-[11px] font-semibold text-indigo-700">+{extra}</span>}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
