import { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Loader2 } from 'lucide-react';
import { useSession } from '../../app/SessionProvider';
import { useVertical } from '../../hooks/useVertical';
import { textosVertical } from '../../lib/verticalText';
import { HealthDataNotice } from '../customers/HealthDataNotice';
import { APPOINTMENT_STATUS_META, APPOINTMENT_STATUS_ORDER } from '../../lib/appointmentFormat';
import { monthTitle } from '../../lib/agendaMonth';
import {
  groupByStatus,
  kanbanRange,
  parseKanbanStatus,
  shiftKanbanDate,
  type KanbanPeriod,
} from '../../lib/appointmentKanban';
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
import type { Appointment, AppointmentStatus } from '../../types';
import { fetchAppointments, fetchCompanyTimeZone, updateAppointmentRequest } from './appointmentsApi';

const buttonClass =
  'rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50';

export function AppointmentPipeline() {
  const { authAccessToken, activeCompanyId, isAuthenticatedWorkspace, currentWorkspaceRole } = useSession();
  const { key: verticalKey, data: vertical } = useVertical();
  const txt = textosVertical(vertical);

  const canWrite =
    currentWorkspaceRole === 'company_admin' ||
    currentWorkspaceRole === 'company_agent' ||
    currentWorkspaceRole === 'superadmin_nech';

  const [tz, setTz] = useState<string | null>(null);
  const [period, setPeriod] = useState<KanbanPeriod>('week');
  const [date, setDate] = useState<string | null>(null);
  const [items, setItems] = useState<Appointment[]>([]);
  const [truncated, setTruncated] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState<AppointmentStatus | null>(null);

  // 1) Fuso da empresa
  useEffect(() => {
    setTz(null);
    setDate(null);
    setItems([]);
    if (!isAuthenticatedWorkspace || !authAccessToken || !activeCompanyId) return;
    let cancelled = false;
    const apply = (zone: string) => {
      if (cancelled) return;
      setTz(zone);
      setDate(todayInZone(zone));
    };
    fetchCompanyTimeZone(authAccessToken, activeCompanyId)
      .then((zone) => apply(safeTimeZone(zone)))
      .catch(() => apply(DEFAULT_TIME_ZONE));
    return () => {
      cancelled = true;
    };
  }, [isAuthenticatedWorkspace, authAccessToken, activeCompanyId]);

  const range = date ? kanbanRange(period, date) : null;
  const rangeStart = range?.start ?? null;
  const rangeDays = range?.days ?? 0;

  // 2) Agendamentos do período
  useEffect(() => {
    if (!authAccessToken || !activeCompanyId || !tz || !rangeStart) return;
    const window_ = dayRangeUtc(rangeStart, tz, rangeDays);
    if (!window_) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    setItems([]);
    setTruncated(false);
    fetchAppointments(authAccessToken, activeCompanyId, window_)
      .then((data) => {
        if (cancelled) return;
        setItems(data.items);
        setTruncated(data.truncated);
      })
      .catch((err: any) => {
        if (!cancelled) setError(err?.message || 'Falha ao carregar o funil.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [authAccessToken, activeCompanyId, tz, rangeStart, rangeDays]);

  const groups = useMemo(() => groupByStatus(items), [items]);

  // Mudar o status só grava no banco. Nenhuma mensagem é enviada.
  const move = async (id: string, status: AppointmentStatus) => {
    if (!canWrite || busyId || !authAccessToken || !activeCompanyId) return;
    const current = items.find((a) => a.id === id);
    if (!current || current.status === status) return;
    if (status === 'cancelled' && !window.confirm(`Marcar como cancelado? (${txt.singular})`)) return;
    setBusyId(id);
    setError(null);
    try {
      const updated = await updateAppointmentRequest(authAccessToken, activeCompanyId, id, { status });
      setItems((list) => list.map((a) => (a.id === id ? updated : a)));
    } catch (err: any) {
      setError(err?.message || 'Não foi possível mover o card. Tente de novo.');
    } finally {
      setBusyId(null);
    }
  };

  if (!isAuthenticatedWorkspace) {
    return (
      <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800">
        Você está no modo demonstração. Entre com uma conta e abra uma empresa para usar o funil de{' '}
        {txt.plural}.
      </div>
    );
  }

  const heading = !rangeStart
    ? ''
    : period === 'month'
      ? monthTitle(rangeStart)
      : `${formatDateBr(rangeStart)} a ${formatDateBr(addDays(rangeStart, 6))}`;

  return (
    <section className="space-y-5">
      <div>
        <h2 className="font-display text-3xl font-bold text-gray-900">Funil de {txt.plural}</h2>
        <p className="mt-1 text-xs text-gray-500">
          {canWrite
            ? 'Arraste o card ou use o seletor para mudar a situação. Nenhuma mensagem é enviada.'
            : 'Seu acesso é somente leitura.'}
        </p>
      </div>
      <HealthDataNotice vertical={verticalKey} />

      <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-gray-200 bg-white p-3 shadow-sm">
        <button type="button" className={buttonClass} onClick={() => tz && setDate(todayInZone(tz))}>
          Hoje
        </button>
        <button
          type="button"
          className={buttonClass}
          aria-label="Período anterior"
          onClick={() => date && setDate(shiftKanbanDate(period, date, -1))}
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <button
          type="button"
          className={buttonClass}
          aria-label="Próximo período"
          onClick={() => date && setDate(shiftKanbanDate(period, date, 1))}
        >
          <ChevronRight className="h-4 w-4" />
        </button>
        <span className="text-sm font-bold capitalize text-gray-900">{heading}</span>
        <div role="group" aria-label="Período" className="ml-auto inline-flex rounded-xl bg-gray-100 p-1">
          {(
            [
              ['week', 'Semana'],
              ['month', 'Mês'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              aria-pressed={period === key}
              onClick={() => setPeriod(key)}
              className={`rounded-lg px-4 py-1.5 text-sm font-semibold ${
                period === key ? 'bg-white text-indigo-700 shadow-sm' : 'text-gray-500 hover:text-gray-800'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">
          {error}
        </div>
      )}
      {truncated && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800">
          Este período tem mais {txt.plural} do que o funil mostra. Use o modo Semana.
        </div>
      )}
      {loading && (
        <div className="flex items-center gap-2 text-xs text-gray-500">
          <Loader2 className="h-4 w-4 animate-spin" /> Carregando…
        </div>
      )}

      <div className="grid grid-cols-1 items-start gap-4 md:grid-cols-2 xl:grid-cols-3">
        {APPOINTMENT_STATUS_ORDER.map((status) => {
          const meta = APPOINTMENT_STATUS_META[status];
          const list = groups[status];
          return (
            <div
              key={status}
              onDragOver={(e) => {
                if (!canWrite) return;
                e.preventDefault();
                setDragOver(status);
              }}
              onDragLeave={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDragOver(null);
              }}
              onDrop={(e) => {
                e.preventDefault();
                setDragOver(null);
                void move(e.dataTransfer.getData('text/plain'), status);
              }}
              className={`flex min-h-[220px] flex-col overflow-hidden rounded-3xl border bg-white shadow-sm ${
                dragOver === status ? 'border-indigo-500 ring-2 ring-indigo-200' : 'border-gray-200'
              }`}
            >
              <div className="flex items-center justify-between border-b border-gray-100 p-4">
                <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${meta.badge}`}>{meta.label}</span>
                <span className="text-xs font-bold text-gray-700">{list.length}</span>
              </div>
              <div className="max-h-[560px] flex-1 space-y-2.5 overflow-y-auto bg-gray-50/50 p-3">
                {list.length === 0 && !loading && (
                  <p className="py-8 text-center text-xs text-gray-400">{txt.nenhum} nesta coluna.</p>
                )}
                {list.map((a) => {
                  const visible = a.customer && !a.customer.anonymized;
                  return (
                    <div
                      key={a.id}
                      draggable={canWrite && !busyId}
                      onDragStart={(e) => e.dataTransfer.setData('text/plain', a.id)}
                      onDragEnd={() => setDragOver(null)}
                      className={`space-y-1.5 rounded-2xl border border-l-4 border-gray-200 bg-white p-4 ${meta.bar} ${
                        canWrite ? 'cursor-grab' : ''
                      } ${busyId === a.id ? 'opacity-60' : ''}`}
                    >
                      <p className="text-sm font-bold text-gray-900">
                        {visible ? a.customer!.name : 'Cadastro anonimizado ou indisponível'}
                      </p>
                      <p className="text-[11px] text-gray-600">
                        {formatDateBr(dateInZone(a.starts_at, tz ?? DEFAULT_TIME_ZONE))}
                        {' · '}
                        {a.all_day ? 'Dia inteiro' : timeInZone(a.starts_at, tz ?? DEFAULT_TIME_ZONE)}
                      </p>
                      <p className="text-[11px] text-gray-600">
                        {[a.service, a.professional_name ? `com ${a.professional_name}` : null]
                          .filter(Boolean)
                          .join(' · ') || '—'}
                      </p>
                      {canWrite && (
                        <select
                          value={a.status}
                          disabled={busyId !== null}
                          aria-label="Alterar situação"
                          onChange={(e) => {
                            const next = parseKanbanStatus(e.target.value);
                            if (next) void move(a.id, next);
                          }}
                          className="w-full rounded-lg border border-gray-200 bg-white px-2 py-1.5 text-xs text-gray-800 disabled:opacity-60"
                        >
                          {APPOINTMENT_STATUS_ORDER.map((s) => (
                            <option key={s} value={s}>
                              {APPOINTMENT_STATUS_META[s].label}
                            </option>
                          ))}
                        </select>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
