import React, { useEffect, useMemo, useState } from 'react';
import { Link } from '@tanstack/react-router';
import { CalendarDays, ChevronLeft, ChevronRight, Loader2, MessageCircle, Pencil, Plus, Shield } from 'lucide-react';
import { useSession } from '../../app/SessionProvider';
import { useVertical } from '../../hooks/useVertical';
import { textosVertical } from '../../lib/verticalText';
import { HealthDataNotice } from '../customers/HealthDataNotice';
import { Avatar } from '../ui/Avatar';
import {
  APPOINTMENT_STATUS_META,
  APPOINTMENT_STATUS_ORDER,
  DEFAULT_CONFIRMATION_TEMPLATE,
  buildWhatsAppLink,
  canSendConfirmation,
  confirmationVarsFor,
  fillConfirmationTemplate,
} from '../../lib/appointmentFormat';
import { formatPhone } from '../../lib/customerFormat';
import { MONTH_GRID_DAYS, monthGridStart, monthTitle, shiftMonthFirst } from '../../lib/agendaMonth';
import {
  DEFAULT_TIME_ZONE,
  addDays,
  dateInZone,
  dayRangeUtc,
  formatDateBr,
  formatDayHeading,
  isValidDateString,
  safeTimeZone,
  startOfWeek,
  timeInZone,
  todayInZone,
} from '../../lib/zonedTime';
import type { Appointment, AppointmentRequestItem, AppointmentStatus } from '../../types';
import { AgendaMonthGrid } from './AgendaMonthGrid';
import { AppointmentForm, type AppointmentPrefill } from './AppointmentForm';
import {
  createAppointmentRequest,
  fetchAppointmentRequests,
  fetchAppointments,
  fetchCompanyTimeZone,
  updateAppointmentRequest,
  type AppointmentWritePayload,
} from './appointmentsApi';
import { buildSectorSample } from '../../demo/sampleData';

const inputClass =
  'rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm text-gray-900 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500';

type View = 'day' | 'week' | 'month';

export function AgendaPanel() {
  const { authAccessToken, activeCompanyId, isAuthenticatedWorkspace, currentWorkspaceRole, isDemoDiagnostico } = useSession();
  const { key: verticalKey, data: vertical } = useVertical();

  const canWrite =
    currentWorkspaceRole === 'company_admin' ||
    currentWorkspaceRole === 'company_agent' ||
    currentWorkspaceRole === 'superadmin_nech';
  const title = vertical.rotulos.agenda;
  const txt = textosVertical(vertical);

  // Demo data
  const demoData = isDemoDiagnostico ? buildSectorSample(verticalKey) : null;

  const [tz, setTz] = useState<string | null>(null);
  const [tzWarning, setTzWarning] = useState<string | null>(null);
  const [view, setView] = useState<View>('day');
  const [date, setDate] = useState<string | null>(null);
  const [items, setItems] = useState<Appointment[]>([]);
  const [truncated, setTruncated] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const [creating, setCreating] = useState(false);
  const [prefill, setPrefill] = useState<AppointmentPrefill | null>(null);
  const [requests, setRequests] = useState<AppointmentRequestItem[]>([]);
  const [requestsError, setRequestsError] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Modo demo pós-diagnóstico: mostra agenda de exemplo
  if (isDemoDiagnostico) {
    const agenda = demoData?.agenda ?? [];

    return (
      <section className="space-y-5">
        <Header
          title={title}
          action={
            <button
              type="button"
              disabled
              className="inline-flex items-center gap-2 rounded-xl border border-gray-200 bg-gray-50 px-4 py-2.5 text-sm font-semibold text-gray-500 cursor-not-allowed"
              title="Disponível na conta real"
            >
              <Plus className="h-4 w-4" /> {txt.novo}
            </button>
          }
        />
        <HealthDataNotice vertical={verticalKey} />
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800 flex items-center gap-2">
          <Shield className="h-3.5 w-3.5 flex-shrink-0" strokeWidth={2} />
          <span>Exemplo fictício — nada é salvo</span>
        </div>

        <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-gray-200 bg-white p-3 shadow-sm">
          <button type="button" disabled className="rounded-xl border border-gray-200 bg-gray-50 px-3 py-2.5 text-sm font-semibold text-gray-400 cursor-not-allowed">Hoje</button>
          <button type="button" disabled className="rounded-xl border border-gray-200 bg-gray-50 p-2.5 cursor-not-allowed"><ChevronLeft className="h-4 w-4 text-gray-400" /></button>
          <button type="button" disabled className="rounded-xl border border-gray-200 bg-gray-50 p-2.5 cursor-not-allowed"><ChevronRight className="h-4 w-4 text-gray-400" /></button>
          <input type="date" className={inputClass} disabled />
          <div role="group" aria-label="Modo de exibição" className="ml-auto inline-flex rounded-xl bg-gray-100 p-1">
            {(
              [
                ['day', 'Dia'],
                ['week', 'Semana'],
                ['month', 'Mês'],
              ] as const
            ).map(([key, label]) => (
              <button key={key} type="button" disabled className="rounded-lg px-4 py-1.5 text-sm font-semibold text-gray-400 cursor-not-allowed">{label}</button>
            ))}
          </div>
        </div>

        <p className="font-display text-lg font-bold capitalize text-gray-900">Hoje</p>

        {agenda.length === 0 ? (
          <div className="flex flex-col items-center gap-3 rounded-3xl border border-gray-200 bg-white px-5 py-12 text-center shadow-sm">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
              <CalendarDays className="h-6 w-6" />
            </span>
            <p className="text-sm font-semibold text-gray-800">{txt.nenhum} neste período.</p>
          </div>
        ) : (
          <div className="space-y-2">
            {agenda.map((a) => (
              <div key={a.hora + a.cliente} className="rounded-2xl border border-l-4 border-gray-200 bg-white p-5 shadow-sm">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex gap-3">
                    <Avatar name={a.cliente} />
                    <div className="space-y-1">
                      <p className="text-sm font-bold text-gray-900">
                        {a.hora}
                        <span className="ml-2 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                          Agendado
                        </span>
                      </p>
                      <p className="text-sm text-gray-900">{a.cliente}</p>
                      <p className="text-xs text-gray-600">{a.descricao} · {a.profissional}</p>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    );
  }

  // 1) Fuso da empresa: os horários só podem ser exibidos e enviados depois de saber qual é.
  useEffect(() => {
    if (!isAuthenticatedWorkspace || !authAccessToken || !activeCompanyId) {
      setTz(null);
      setDate(null);
      return;
    }
    let cancelled = false;
    setTzWarning(null);
    fetchCompanyTimeZone(authAccessToken, activeCompanyId)
      .then((zone) => {
        if (cancelled) return;
        const safe = safeTimeZone(zone);
        setTz(safe);
        setDate((d) => d ?? todayInZone(safe));
      })
      .catch(() => {
        if (cancelled) return;
        setTz(DEFAULT_TIME_ZONE);
        setDate((d) => d ?? todayInZone(DEFAULT_TIME_ZONE));
        setTzWarning('Não consegui ler o fuso da empresa. Os horários estão em horário de Brasília.');
      });
    return () => {
      cancelled = true;
    };
  }, [isAuthenticatedWorkspace, authAccessToken, activeCompanyId]);

  // Mês: grade de 6 semanas (42 dias), que cabe numa só consulta (o servidor aceita até 62 dias).
  const rangeStart = date
    ? view === 'month'
      ? monthGridStart(date)
      : view === 'week'
        ? startOfWeek(date)
        : date
    : null;
  const rangeDays = view === 'month' ? MONTH_GRID_DAYS : view === 'week' ? 7 : 1;

  // 2) Agendamentos do período, buscados com a janela calculada no fuso da empresa.
  useEffect(() => {
    if (!authAccessToken || !activeCompanyId || !tz || !rangeStart) return;
    const range = dayRangeUtc(rangeStart, tz, rangeDays);
    if (!range) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    fetchAppointments(authAccessToken, activeCompanyId, range)
      .then((data) => {
        if (cancelled) return;
        setItems(data.items);
        setTruncated(data.truncated);
      })
      .catch((err: any) => {
        if (cancelled) return;
        setItems([]);
        setTruncated(false);
        setError(err?.message || 'Falha ao carregar a agenda.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [authAccessToken, activeCompanyId, tz, rangeStart, rangeDays, reloadKey]);

  // 3) Pedidos de horário do robô que ainda esperam a equipe. Uma falha aqui não derruba a agenda.
  useEffect(() => {
    if (!authAccessToken || !activeCompanyId) return;
    let cancelled = false;
    fetchAppointmentRequests(authAccessToken, activeCompanyId)
      .then((data) => {
        if (cancelled) return;
        setRequests(data.items);
        setRequestsError(null);
      })
      .catch((err: any) => {
        if (cancelled) return;
        setRequests([]);
        setRequestsError(err?.message || 'Não foi possível carregar os pedidos de horário.');
      });
    return () => {
      cancelled = true;
    };
  }, [authAccessToken, activeCompanyId, reloadKey]);

  const startFromRequest = (r: AppointmentRequestItem) => {
    setPrefill({
      contact: { id: r.contact_id, name: r.customer.name },
      service: r.service,
      notes: `Pedido pelo site. Preferência do cliente: ${r.preference}.`,
    });
    setCreating(true);
    setEditingId(null);
    setFormError(null);
  };

  const days = useMemo(() => {
    if (!rangeStart) return [];
    return Array.from({ length: rangeDays }, (_, i) => addDays(rangeStart, i));
  }, [rangeStart, rangeDays]);

  const byDay = useMemo(() => {
    const map = new Map<string, Appointment[]>();
    if (!tz) return map;
    for (const a of items) {
      const key = dateInZone(a.starts_at, tz);
      const list = map.get(key);
      if (list) list.push(a);
      else map.set(key, [a]);
    }
    return map;
  }, [items, tz]);

  if (!isAuthenticatedWorkspace) {
    return (
      <section className="space-y-5">
        <Header title={title} />
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800">
          Você está no modo demonstração. Entre com uma conta e abra uma empresa para ver e criar{' '}
          {title.toLowerCase()} reais.
        </div>
      </section>
    );
  }

  const shift = (direction: 1 | -1) => {
    if (!date) return;
    if (view === 'month') {
      setDate(shiftMonthFirst(date, direction));
      return;
    }
    setDate(addDays(date, direction * (view === 'week' ? 7 : 1)));
  };

  const applyUpdate = async (id: string, payload: AppointmentWritePayload): Promise<boolean> => {
    if (!authAccessToken || !activeCompanyId) return false;
    setBusyId(id);
    setError(null);
    try {
      const updated = await updateAppointmentRequest(authAccessToken, activeCompanyId, id, payload);
      setItems((list) => list.map((a) => (a.id === id ? updated : a)));
      return true;
    } catch (err: any) {
      setError(err?.message || `Não foi possível atualizar ${txt.artigo} ${txt.singular}.`);
      return false;
    } finally {
      setBusyId(null);
    }
  };

  const heading =
    view === 'month' && date
      ? monthTitle(date)
      : view === 'day' && date
        ? formatDayHeading(date)
        : rangeStart
        ? `${formatDateBr(rangeStart)} a ${formatDateBr(addDays(rangeStart, 6))}`
        : '';

  return (
    <section className="space-y-5">
      <Header
        title={title}
        action={
          canWrite ? (
            <button
              type="button"
              disabled={!tz || !date}
              onClick={() => {
                setCreating((v) => !v);
                setPrefill(null);
                setEditingId(null);
                setFormError(null);
              }}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              <Plus className="h-4 w-4" /> {txt.novo}
            </button>
          ) : null
        }
      />
      <HealthDataNotice vertical={verticalKey} />

      {tzWarning && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800">{tzWarning}</div>
      )}

      <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-gray-200 bg-white p-3 shadow-sm">
        <button
          type="button"
          onClick={() => tz && setDate(todayInZone(tz))}
          className="rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm font-semibold hover:bg-gray-50"
        >
          Hoje
        </button>
        <button
          type="button"
          onClick={() => shift(-1)}
          aria-label="Período anterior"
          className="rounded-xl border border-gray-200 bg-white p-2.5 hover:bg-gray-50"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => shift(1)}
          aria-label="Próximo período"
          className="rounded-xl border border-gray-200 bg-white p-2.5 hover:bg-gray-50"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
        <input
          type="date"
          className={inputClass}
          value={date ?? ''}
          aria-label="Escolher data"
          onChange={(e) => {
            if (isValidDateString(e.target.value)) setDate(e.target.value);
          }}
        />
        <div role="group" aria-label="Modo de exibição" className="ml-auto inline-flex rounded-xl bg-gray-100 p-1">
          {(
            [
              ['day', 'Dia'],
              ['week', 'Semana'],
              ['month', 'Mês'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              aria-pressed={view === key}
              onClick={() => setView(key)}
              className={`rounded-lg px-4 py-1.5 text-sm font-semibold ${
                view === key ? 'bg-white text-indigo-700 shadow-sm' : 'text-gray-500 hover:text-gray-800'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <p className="font-display text-lg font-bold capitalize text-gray-900">{heading}</p>

      {requestsError && <ErrorBox message={requestsError} />}
      {requests.length > 0 && (
        <div className="rounded-3xl border border-amber-200 bg-amber-50 p-5">
          <h3 className="text-sm font-bold text-amber-900">Pedidos de horário ({requests.length})</h3>
          <p className="mb-3 text-xs text-amber-800">
            Pedidos feitos pelo robô do site. Nada foi marcado: confira a disponibilidade antes de agendar.
          </p>
          <ul className="space-y-2">
            {requests.map((r) => (
              <li
                key={r.id}
                className="flex flex-wrap items-center gap-3 rounded-2xl border border-amber-200 bg-white px-4 py-3"
              >
                <Avatar name={r.customer.name} />
                <div className="min-w-0 flex-1 text-xs text-gray-700">
                  <p className="font-semibold text-gray-900">{r.customer.name}</p>
                  <p>
                    {r.service} · preferência: {r.preference}
                  </p>
                  {r.customer.phone && <p className="text-gray-500">{r.customer.phone}</p>}
                </div>
                {canWrite && (
                  <button
                    type="button"
                    disabled={!tz || !date}
                    onClick={() => startFromRequest(r)}
                    className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                  >
                    Agendar
                  </button>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      {creating && canWrite && tz && date && authAccessToken && activeCompanyId && (
        <div className="rounded-3xl border border-gray-200 bg-white p-6 shadow-sm">
          <h3 className="mb-3 text-sm font-bold text-gray-900">{txt.novo}</h3>
          {formError && <ErrorBox message={formError} />}
          <React.Fragment key={prefill ? `pedido-${prefill.contact.id}-${prefill.service}` : 'novo'}>
            <AppointmentForm
              initial={null}
              prefill={prefill}
              timeZone={tz}
              defaultDate={date}
              token={authAccessToken}
              companyId={activeCompanyId}
              saving={saving}
              submitLabel="Agendar"
              onCancel={() => {
                setCreating(false);
                setPrefill(null);
              }}
              onValidationError={setFormError}
              onSubmit={async (payload) => {
                setSaving(true);
                setFormError(null);
                try {
                  const created = await createAppointmentRequest(authAccessToken, activeCompanyId, payload);
                  setCreating(false);
                  setPrefill(null);
                  setDate(dateInZone(created.starts_at, tz));
                  setReloadKey((k) => k + 1);
                } catch (err: any) {
                  setFormError(err?.message || 'Não foi possível agendar.');
                } finally {
                  setSaving(false);
                }
              }}
            />
          </React.Fragment>
        </div>
      )}

      {error && <ErrorBox message={error} />}
      {truncated && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800">
          Este período tem mais {txt.plural} do que a lista mostra. Use o modo Dia para ver tudo.
        </div>
      )}

      {loading && (
        <div className="flex items-center gap-2 text-xs text-gray-500">
          <Loader2 className="h-4 w-4 animate-spin" /> Carregando…
        </div>
      )}

      {tz && !loading && !error && items.length === 0 && view !== 'month' && (
        <div className="flex flex-col items-center gap-3 rounded-3xl border border-gray-200 bg-white px-5 py-12 text-center shadow-sm">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
            <CalendarDays className="h-6 w-6" />
          </span>
          <p className="text-sm font-semibold text-gray-800">{txt.nenhum} neste período.</p>
          {canWrite && <p className="max-w-sm text-xs text-gray-500">Use "{txt.novo}" para começar.</p>}
        </div>
      )}

      {tz && date && view === 'month' && !loading && !error && (
        <AgendaMonthGrid
          reference={date}
          today={todayInZone(tz)}
          tz={tz}
          byDay={byDay}
          onSelectDay={(day) => {
            setDate(day);
            setView('day');
          }}
        />
      )}

      {tz &&
        view !== 'month' &&
        days.map((day) => {
          const list = byDay.get(day) || [];
          if (view === 'week' && list.length === 0) return null;

          const allDayItems = list.filter((a) => a.all_day);
          const timedItems = list.filter((a) => !a.all_day);

          return (
            <div key={day} className="space-y-2">
              {view === 'week' && (
                <h3 className="text-xs font-bold uppercase tracking-wide text-indigo-700">
                  {formatDayHeading(day)}
                </h3>
              )}

              {allDayItems.length > 0 && (
                <div className="rounded-2xl border border-amber-200 bg-amber-50 p-3">
                  <div className="mb-2 text-[11px] font-bold uppercase tracking-wide text-amber-800">
                    Dia inteiro
                  </div>
                  <div className="space-y-2">
                    {allDayItems.map((a) => (
                      <AppointmentRow
                        key={a.id}
                        appointment={a}
                        timeZone={tz}
                        canWrite={canWrite}
                        busy={busyId === a.id}
                        editing={editingId === a.id}
                        onEdit={() => {
                          setEditingId(a.id);
                          setCreating(false);
                          setFormError(null);
                        }}
                        onCancelEdit={() => setEditingId(null)}
                        formError={editingId === a.id ? formError : null}
                        onValidationError={setFormError}
                        token={authAccessToken}
                        companyId={activeCompanyId}
                        saving={saving}
                        onChangeStatus={(status) => void applyUpdate(a.id, { status })}
                        onMarkConfirmationSent={() => void applyUpdate(a.id, { confirmation_sent: true })}
                        onSaveEdit={async (payload) => {
                          setSaving(true);
                          setFormError(null);
                          try {
                            if (!authAccessToken || !activeCompanyId) return;
                            await updateAppointmentRequest(authAccessToken, activeCompanyId, a.id, payload);
                            setEditingId(null);
                            setReloadKey((k) => k + 1);
                          } catch (err: any) {
                            setFormError(err?.message || 'Não foi possível salvar.');
                          } finally {
                            setSaving(false);
                          }
                        }}
                      />
                    ))}
                  </div>
                </div>
              )}

              {timedItems.map((a) => (
                <AppointmentRow
                  key={a.id}
                  appointment={a}
                  timeZone={tz}
                  canWrite={canWrite}
                  busy={busyId === a.id}
                  editing={editingId === a.id}
                  onEdit={() => {
                    setEditingId(a.id);
                    setCreating(false);
                    setFormError(null);
                  }}
                  onCancelEdit={() => setEditingId(null)}
                  formError={editingId === a.id ? formError : null}
                  onValidationError={setFormError}
                  token={authAccessToken}
                  companyId={activeCompanyId}
                  saving={saving}
                  onChangeStatus={(status) => void applyUpdate(a.id, { status })}
                  onMarkConfirmationSent={() => void applyUpdate(a.id, { confirmation_sent: true })}
                  onSaveEdit={async (payload) => {
                    setSaving(true);
                    setFormError(null);
                    try {
                      if (!authAccessToken || !activeCompanyId) return;
                      await updateAppointmentRequest(authAccessToken, activeCompanyId, a.id, payload);
                      setEditingId(null);
                      setReloadKey((k) => k + 1);
                    } catch (err: any) {
                      setFormError(err?.message || 'Não foi possível salvar.');
                    } finally {
                      setSaving(false);
                    }
                  }}
                />
              ))}
            </div>
          );
        })}
    </section>
  );
}

type RowProps = {
  key?: React.Key;
  appointment: Appointment;
  timeZone: string;
  canWrite: boolean;
  busy: boolean;
  editing: boolean;
  onEdit: () => void;
  onCancelEdit: () => void;
  formError: string | null;
  onValidationError: (message: string) => void;
  token: string | null;
  companyId: string | null;
  saving: boolean;
  onChangeStatus: (status: AppointmentStatus) => void;
  onMarkConfirmationSent: () => void;
  onSaveEdit: (payload: AppointmentWritePayload) => void | Promise<void>;
};

function AppointmentRow(props: RowProps) {
  const { appointment: a, timeZone, canWrite, busy, editing } = props;
  const { data: vertical } = useVertical();
  const txt = textosVertical(vertical);
  const meta = APPOINTMENT_STATUS_META[a.status];
  const [showConfirm, setShowConfirm] = useState(false);
  const sendable = canSendConfirmation(a);

  if (editing && props.token && props.companyId) {
    return (
      <div className="rounded-3xl border border-gray-200 bg-white p-6 shadow-sm">
        <h3 className="mb-3 text-sm font-bold text-gray-900">Editar {txt.singular}</h3>
        {props.formError && <ErrorBox message={props.formError} />}
        <AppointmentForm
          initial={a}
          timeZone={timeZone}
          defaultDate={dateInZone(a.starts_at, timeZone)}
          token={props.token}
          companyId={props.companyId}
          saving={props.saving}
          submitLabel="Salvar"
          onCancel={props.onCancelEdit}
          onValidationError={props.onValidationError}
          onSubmit={props.onSaveEdit}
        />
      </div>
    );
  }

  return (
    <div
      className={`rounded-2xl border border-l-4 border-gray-200 bg-white p-5 shadow-sm hover:border-indigo-200 ${meta.bar}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex gap-3">
          <Avatar name={a.customer && !a.customer.anonymized ? a.customer.name : null} />
          <div className="space-y-1">
            <p className="text-sm font-bold text-gray-900">
              {a.all_day ? (
                <span className="rounded bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800">
                  Dia inteiro
                </span>
              ) : (
                <>
                  {timeInZone(a.starts_at, timeZone)}–{timeInZone(a.ends_at, timeZone)}
                </>
              )}
              <span className={`ml-2 rounded-full px-2 py-0.5 text-[10px] font-semibold ${meta.badge}`}>
                {meta.label}
              </span>
            </p>
            <p className="text-sm text-gray-900">
              {a.customer && !a.customer.anonymized ? (
                <Link
                  to={`/clientes/${a.contact_id}` as never}
                  className="font-medium hover:text-indigo-600 hover:underline"
                >
                  {a.customer.name}
                </Link>
              ) : (
                <span className="font-medium text-gray-500">Cadastro anonimizado ou indisponível</span>
              )}
              {a.customer?.phone && !a.customer.anonymized && (
                <span className="ml-2 text-xs text-gray-500">{formatPhone(a.customer.phone)}</span>
              )}
            </p>
            <p className="text-xs text-gray-600">
              {[a.service, a.professional_name ? `com ${a.professional_name}` : null]
                .filter(Boolean)
                .join(' · ') || '—'}
            </p>
            {a.notes && <p className="whitespace-pre-line text-xs text-gray-500">{a.notes}</p>}
            {a.confirmation_sent_at && (
              <p className="text-[11px] text-gray-500">
                Confirmação aberta no WhatsApp em {formatDateBr(dateInZone(a.confirmation_sent_at, timeZone))} às{' '}
                {timeInZone(a.confirmation_sent_at, timeZone)}
              </p>
            )}
          </div>
        </div>

        {canWrite && (
          <div className="flex flex-wrap items-center gap-2">
            <select
              className={`${inputClass} py-2 text-xs`}
              value={a.status}
              disabled={busy}
              aria-label="Alterar situação"
              onChange={(e) => props.onChangeStatus(e.target.value as AppointmentStatus)}
            >
              {APPOINTMENT_STATUS_ORDER.map((s) => (
                <option key={s} value={s}>
                  {APPOINTMENT_STATUS_META[s].label}
                </option>
              ))}
            </select>
            {sendable && (
              <button
                type="button"
                onClick={() => setShowConfirm((v) => !v)}
                className="inline-flex items-center gap-1 rounded-xl border border-green-300 bg-green-50 px-3 py-2 text-xs font-semibold text-green-800 hover:bg-green-100"
              >
                <MessageCircle className="h-4 w-4" /> Confirmar pelo WhatsApp
              </button>
            )}
            <button
              type="button"
              onClick={props.onEdit}
              className="inline-flex items-center gap-1 rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-50"
            >
              <Pencil className="h-4 w-4" /> Editar
            </button>
            {busy && <Loader2 className="h-4 w-4 animate-spin text-gray-400" />}
          </div>
        )}
      </div>

      {showConfirm && sendable && (
        <ConfirmationBox
          appointment={a}
          timeZone={timeZone}
          onOpened={() => {
            props.onMarkConfirmationSent();
            setShowConfirm(false);
          }}
        />
      )}
    </div>
  );
}

function ConfirmationBox({
  appointment,
  timeZone,
  onOpened,
}: {
  appointment: Appointment;
  timeZone: string;
  onOpened: () => void;
}) {
  const { data: vertical } = useVertical();
  const txt = textosVertical(vertical);
  const [message, setMessage] = useState(() =>
    fillConfirmationTemplate(DEFAULT_CONFIRMATION_TEMPLATE, confirmationVarsFor(appointment, timeZone)),
  );
  const link = buildWhatsAppLink(appointment.customer?.phone, message);

  return (
    <div className="mt-3 space-y-2 rounded-xl border border-green-200 bg-green-50/60 p-3">
      <p className="text-xs text-gray-700">
        O texto abaixo vai pronto no WhatsApp. Nada é enviado sozinho: você revisa e envia por lá.
      </p>
      <textarea
        className={`${inputClass} w-full`}
        rows={4}
        maxLength={1000}
        value={message}
        onChange={(e) => setMessage(e.target.value)}
        aria-label="Mensagem de confirmação"
      />
      {link ? (
        <a
          href={link}
          target="_blank"
          rel="noopener noreferrer"
          onClick={onOpened}
          className="inline-flex items-center gap-2 rounded-xl bg-green-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-green-700"
        >
          <MessageCircle className="h-4 w-4" /> Abrir WhatsApp e registrar o envio
        </a>
      ) : (
        <p className="text-xs font-medium text-red-700">O telefone deste cadastro não é válido para o WhatsApp.</p>
      )}
      <p className="text-[11px] text-gray-500">
        Quando o {txt.clienteMin} responder, altere a situação {txt.deArtigo} {txt.singular} para Confirmado ou
        Cancelado.
      </p>
    </div>
  );
}

function ErrorBox({ message }: { message: string }) {
  return (
    <div
      role="alert"
      className="mb-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700"
    >
      {message}
    </div>
  );
}

function Header({ title, action }: { title: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <p className="text-xs font-medium text-gray-500">Organize seu dia, cuide de cada detalhe</p>
        <h2 className="font-display text-3xl font-bold text-gray-900">{title}</h2>
        <p className="mt-1 text-xs text-gray-500">Horários no fuso da empresa</p>
      </div>
      {action}
    </div>
  );
}