import React, { useEffect, useState } from 'react';
import { Loader2, Save, Search } from 'lucide-react';
import type { Appointment, AppointmentStatus, CustomerSummary } from '../../types';
import { useVertical } from '../../hooks/useVertical';
import { textosVertical } from '../../lib/verticalText';
import { APPOINTMENT_STATUS_META, APPOINTMENT_STATUS_ORDER } from '../../lib/appointmentFormat';
import { addDays, dateInZone, timeInZone, zonedToUtc } from '../../lib/zonedTime';
import { fetchCustomers } from '../customers/customersApi';
import type { AppointmentWritePayload } from './appointmentsApi';

type FormState = {
  date: string;
  start: string;
  end: string;
  professional: string;
  service: string;
  status: AppointmentStatus;
  notes: string;
  allDay: boolean;
};

const inputClass =
  'w-full rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm text-gray-900 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 disabled:cursor-not-allowed disabled:bg-gray-100 disabled:text-gray-500';
const labelClass = 'block text-xs font-semibold text-gray-700 space-y-1';

/** "09:00" + 30 -> "09:30" (limitado a 23:59). */
export function addMinutesToTime(time: string, minutes: number): string {
  const m = /^(\d{2}):(\d{2})$/.exec(time);
  if (!m) return time;
  const total = Math.min(23 * 60 + 59, Number(m[1]) * 60 + Number(m[2]) + minutes);
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

function toForm(a: Appointment | null, timeZone: string, defaultDate: string): FormState {
  if (!a) {
    return {
      date: defaultDate,
      start: '09:00',
      end: '09:30',
      professional: '',
      service: '',
      status: 'scheduled',
      notes: '',
      allDay: false,
    };
  }
  return {
    date: dateInZone(a.starts_at, timeZone),
    start: timeInZone(a.starts_at, timeZone),
    end: timeInZone(a.ends_at, timeZone),
    professional: a.professional_name ?? '',
    service: a.service ?? '',
    status: a.status,
    notes: a.notes ?? '',
    allDay: a.all_day,
  };
}

export type AppointmentPrefill = {
  contact: { id: string; name: string };
  service: string;
  notes: string;
};

type Props = {
  initial: Appointment | null;
  prefill?: AppointmentPrefill | null;
  timeZone: string;
  defaultDate: string;
  token: string;
  companyId: string;
  saving: boolean;
  submitLabel: string;
  onCancel: () => void;
  onValidationError: (message: string) => void;
  onSubmit: (payload: AppointmentWritePayload) => void | Promise<void>;
};

export function AppointmentForm({
  initial,
  prefill = null,
  timeZone,
  defaultDate,
  token,
  companyId,
  saving,
  submitLabel,
  onCancel,
  onValidationError,
  onSubmit,
}: Props) {
  const { data: vertical } = useVertical();
  const txt = textosVertical(vertical);
  const [form, setForm] = useState<FormState>(() => {
    const base = toForm(initial, timeZone, defaultDate);
    return !initial && prefill ? { ...base, service: prefill.service, notes: prefill.notes } : base;
  });
  const [picked, setPicked] = useState<{ id: string; name: string } | null>(() =>
    !initial && prefill ? prefill.contact : null,
  );

  const change = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  const changeStart = (start: string) =>
    setForm((f) => ({ ...f, start, end: f.end <= start ? addMinutesToTime(start, 30) : f.end }));

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!initial && !picked) {
      onValidationError(`Escolha o ${txt.clienteMin} ${txt.deArtigo} ${txt.singular}.`);
      return;
    }

    if (!form.allDay && form.start === form.end) {
      onValidationError('O horário de término deve ser diferente do início.');
      return;
    }

    const endDate = form.end > form.start ? form.date : addDays(form.date, 1);
    const starts = zonedToUtc(form.date, form.start, timeZone);
    const ends = form.allDay
      ? starts
      : zonedToUtc(endDate, form.end, timeZone);

    if (!starts || !ends) {
      onValidationError('Data ou horário inválido.');
      return;
    }

    const payload: AppointmentWritePayload = {
      starts_at: starts.toISOString(),
      ends_at: ends.toISOString(),
      professional_name: form.professional.trim() || null,
      service: form.service.trim() || null,
      notes: form.notes.trim() || null,
      status: form.status,
      all_day: form.allDay,
    };
    if (!initial && picked) payload.contact_id = picked.id;
    void onSubmit(payload);
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      {initial ? (
        <div className="text-sm text-gray-700">
          {txt.cliente}: {initial.customer?.name || 'Cadastro indisponível'}
        </div>
      ) : (
        <CustomerPicker token={token} companyId={companyId} picked={picked} onPick={setPicked} disabled={saving} />
      )}

      <div className="grid gap-3 md:grid-cols-2">
        <label className={labelClass}>
          Data
          <input
            type="date"
            className={inputClass}
            value={form.date}
            onChange={(e) => change('date', e.target.value)}
          />
        </label>
        <label className={labelClass}>
          Início
          <input
            type="time"
            className={inputClass}
            value={form.start}
            disabled={form.allDay}
            onChange={(e) => changeStart(e.target.value)}
          />
        </label>
        <label className={labelClass}>
          Término
          <input
            type="time"
            className={inputClass}
            value={form.end}
            disabled={form.allDay}
            onChange={(e) => change('end', e.target.value)}
          />
        </label>
        <label className={labelClass}>
          Dia inteiro
          <input
            type="checkbox"
            checked={form.allDay}
            onChange={(e) => change('allDay', e.target.checked)}
          />
        </label>
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        <label className={labelClass}>
          {txt.profissional}
          <input
            className={inputClass}
            value={form.professional}
            onChange={(e) => change('professional', e.target.value)}
          />
        </label>
        <label className={labelClass}>
          Serviço ou motivo
          <input
            className={inputClass}
            value={form.service}
            onChange={(e) => change('service', e.target.value)}
          />
        </label>
      </div>

      {initial && (
        <label className={labelClass}>
          Situação
          <select
            className={inputClass}
            value={form.status}
            onChange={(e) => change('status', e.target.value as AppointmentStatus)}
          >
            {APPOINTMENT_STATUS_ORDER.map((s) => (
              <option key={s} value={s}>
                {APPOINTMENT_STATUS_META[s].label}
              </option>
            ))}
          </select>
        </label>
      )}

      <label className={labelClass}>
        Observações internas
        <textarea
          className={inputClass}
          rows={3}
          value={form.notes}
          onChange={(e) => change('notes', e.target.value)}
        />
      </label>

      <div className="flex items-center gap-2">
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
        >
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          {submitLabel}
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="rounded-xl border border-gray-200 px-4 py-2.5 text-sm font-semibold"
        >
          Cancelar
        </button>
      </div>
    </form>
  );
}

export function CustomerPicker({
  token,
  companyId,
  picked,
  onPick,
  disabled,
}: {
  token: string;
  companyId: string;
  picked: { id: string; name: string } | null;
  onPick: (value: { id: string; name: string } | null) => void;
  disabled: boolean;
}) {
  const { data: vertical } = useVertical();
  const txt = textosVertical(vertical);
  const [term, setTerm] = useState('');
  const [results, setResults] = useState<CustomerSummary[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (picked) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      setLoading(true);
      setError(null);
      fetchCustomers(token, companyId, { q: term, status: 'active', page: 1 })
        .then((data) => {
          if (!cancelled) setResults(data.items.slice(0, 8));
        })
        .catch((err: any) => {
          if (!cancelled) {
            setResults([]);
            setError(err?.message || 'Falha ao buscar cadastros.');
          }
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [term, token, companyId, picked]);

  if (picked) {
    return (
      <div className="flex items-center gap-2 text-sm">
        <span className="font-medium">{picked.name}</span>
        <button type="button" className="text-xs text-indigo-600" onClick={() => onPick(null)}>
          trocar
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <label className={labelClass}>
        {txt.cliente}
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <input
            className={`${inputClass} pl-9`}
            placeholder={`Buscar ${txt.clienteMin}...`}
            value={term}
            onChange={(e) => setTerm(e.target.value)}
            disabled={disabled}
          />
        </div>
      </label>
      {loading && <div className="text-xs text-gray-500">Carregando…</div>}
      {error && <div className="text-xs text-red-600">{error}</div>}
      {!loading && !error && results.length > 0 && (
        <ul className="max-h-48 overflow-auto rounded-xl border border-gray-200">
          {results.map((c) => (
            <li key={c.id}>
              <button
                type="button"
                className="w-full px-3 py-2 text-left text-sm hover:bg-gray-50"
                onClick={() => onPick({ id: c.id, name: c.name })}
              >
                {c.name}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}