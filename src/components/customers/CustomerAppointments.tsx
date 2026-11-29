import React, { useEffect, useMemo, useState } from 'react';
import { Link } from '@tanstack/react-router';
import { CalendarDays, Loader2 } from 'lucide-react';
import { useSession } from '../../app/SessionProvider';
import { useVertical } from '../../hooks/useVertical';
import { textosVertical } from '../../lib/verticalText';
import { APPOINTMENT_STATUS_META } from '../../lib/appointmentFormat';
import {
  DEFAULT_TIME_ZONE,
  addDays,
  dateInZone,
  dayRangeUtc,
  formatDateBr,
  safeTimeZone,
  timeInZone,
  todayInZone,
} from '../../lib/zonedTime';
import type { Appointment } from '../../types';
import { fetchAppointments, fetchCompanyTimeZone } from '../agenda/appointmentsApi';

// A listagem do servidor aceita no máximo 62 dias por pedido (APPOINTMENT_LIMITS.maxRangeDays).
// Por isso a ficha mostra duas janelas: os próximos 60 dias e os 60 dias anteriores.
const WINDOW_DAYS = 60;

export interface CustomerAppointmentsState {
  tz: string;
  upcoming: Appointment[];
  past: Appointment[];
  truncated: boolean;
  /** Primeiro agendamento aberto (agendado ou confirmado) que ainda não começou. */
  next: Appointment | null;
}

/** Busca os agendamentos reais do cliente. Uma falha aqui não derruba a ficha. */
export function useCustomerAppointments(customerId: string) {
  const { authAccessToken, activeCompanyId, isAuthenticatedWorkspace } = useSession();
  const [data, setData] = useState<CustomerAppointmentsState | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isAuthenticatedWorkspace || !authAccessToken || !activeCompanyId) {
      setData(null);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);
    setData(null);

    (async () => {
      let tz = DEFAULT_TIME_ZONE;
      try {
        tz = safeTimeZone(await fetchCompanyTimeZone(authAccessToken, activeCompanyId));
      } catch {
        // Sem o fuso da empresa, usa o horário de Brasília.
      }
      const today = todayInZone(tz);
      const futureRange = dayRangeUtc(today, tz, WINDOW_DAYS);
      const pastRange = dayRangeUtc(addDays(today, -WINDOW_DAYS), tz, WINDOW_DAYS);
      if (!futureRange || !pastRange) throw new Error('Não foi possível calcular o período.');

      const [future, past] = await Promise.all([
        fetchAppointments(authAccessToken, activeCompanyId, { ...futureRange, contactId: customerId }),
        fetchAppointments(authAccessToken, activeCompanyId, { ...pastRange, contactId: customerId }),
      ]);
      const upcoming = [...future.items].sort((a, b) => a.starts_at.localeCompare(b.starts_at));
      const before = [...past.items].sort((a, b) => b.starts_at.localeCompare(a.starts_at));
      const now = Date.now();
      const next =
        upcoming.find(
          (a) => (a.status === 'scheduled' || a.status === 'confirmed') && Date.parse(a.starts_at) >= now
        ) ?? null;
      return { tz, upcoming, past: before, truncated: future.truncated || past.truncated, next };
    })()
      .then((result) => {
        if (!cancelled) setData(result);
      })
      .catch((err: any) => {
        if (!cancelled) setError(err?.message || 'Não foi possível carregar os agendamentos.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isAuthenticatedWorkspace, authAccessToken, activeCompanyId, customerId]);

  return { data, loading, error };
}

/** "28/11/2026 às 14:30" no fuso da empresa. */
export function formatAppointmentWhen(iso: string, tz: string): string {
  return `${formatDateBr(dateInZone(iso, tz))} às ${timeInZone(iso, tz)}`;
}

const Row: React.FC<{ appointment: Appointment; tz: string }> = ({ appointment, tz }) => {
  const meta = APPOINTMENT_STATUS_META[appointment.status];
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5">
      <div className="min-w-0">
        <p className="text-sm font-semibold text-gray-900">{formatAppointmentWhen(appointment.starts_at, tz)}</p>
        <p className="truncate text-xs text-gray-500">
          {[appointment.service, appointment.professional_name].filter(Boolean).join(' · ') || 'Sem detalhes'}
        </p>
      </div>
      <div className="flex items-center gap-3">
        <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${meta.badge}`}>{meta.label}</span>
        <Link to={'/agenda' as never} className="text-xs font-semibold text-indigo-600 hover:underline">
          Ver na agenda
        </Link>
      </div>
    </li>
  );
};

function Group({ title, items, tz, empty }: { title: string; items: Appointment[]; tz: string; empty: string }) {
  return (
    <div className="overflow-hidden rounded-3xl border border-gray-200 bg-white shadow-sm">
      <h3 className="border-b border-gray-100 bg-gray-50 px-5 py-3 text-xs font-semibold uppercase tracking-wide text-gray-500">
        {title}
      </h3>
      {items.length === 0 ? (
        <p className="px-5 py-6 text-center text-xs text-gray-500">{empty}</p>
      ) : (
        <ul className="divide-y divide-gray-100">
          {items.map((a) => (
            <Row key={a.id} appointment={a} tz={tz} />
          ))}
        </ul>
      )}
    </div>
  );
}

export function CustomerAppointmentsTab({
  state,
  loading,
  error,
}: {
  state: CustomerAppointmentsState | null;
  loading: boolean;
  error: string | null;
}) {
  const { data: vertical } = useVertical();
  const txt = textosVertical(vertical);
  const total = useMemo(() => (state ? state.upcoming.length + state.past.length : 0), [state]);

  if (loading) {
    return (
      <div className="flex items-center gap-2 text-xs text-gray-500">
        <Loader2 className="h-4 w-4 animate-spin" /> Carregando {txt.plural}…
      </div>
    );
  }
  if (error) {
    return (
      <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
        {error}
      </div>
    );
  }
  if (!state) return null;

  if (total === 0) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-3xl border border-gray-200 bg-white px-5 py-12 text-center shadow-sm">
        <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
          <CalendarDays className="h-6 w-6" />
        </span>
        <p className="text-sm font-semibold text-gray-800">{txt.nenhum} neste período</p>
        <p className="max-w-sm text-xs text-gray-500">
          Mostramos os próximos {WINDOW_DAYS} dias e os {WINDOW_DAYS} dias anteriores.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <Group title="Próximos" items={state.upcoming} tz={state.tz} empty={`${txt.nenhum} ${txt.futuro}.`} />
      <Group title="Anteriores" items={state.past} tz={state.tz} empty={`${txt.nenhum} anterior.`} />
      <p className="text-[11px] text-gray-500">
        Mostrando os próximos {WINDOW_DAYS} dias e os {WINDOW_DAYS} dias anteriores.
        {state.truncated && ` Há mais ${txt.plural} do que a lista comporta; veja o restante na agenda.`}
      </p>
    </div>
  );
}
