import React, { useState } from 'react';
import { Loader2, Save } from 'lucide-react';
import type { FinancialEntry, FinancialKind, FinancialStatus, PaymentMethod } from '../../types';
import { CustomerPicker } from '../agenda/AppointmentForm';
import {
  FINANCIAL_STATUS_META,
  KIND_LABEL,
  PAYMENT_METHOD_LABEL,
  PAYMENT_METHOD_ORDER,
  centsToInput,
  parseMoneyToCents,
} from '../../lib/financeFormat';
import type { FinancialWritePayload } from './financeApi';

const inputClass =
  'w-full rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm text-gray-900 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 disabled:cursor-not-allowed disabled:bg-gray-100 disabled:text-gray-500';
const labelClass = 'block space-y-1 text-xs font-semibold text-gray-700';

type FormState = {
  kind: FinancialKind;
  description: string;
  amount: string;
  due_date: string;
  status: FinancialStatus;
  paid_at: string;
  method: PaymentMethod | '';
  category: string;
  notes: string;
};

type Props = {
  key?: React.Key;
  initial: FinancialEntry | null;
  initialKind: FinancialKind;
  today: string;
  token: string;
  companyId: string;
  saving: boolean;
  onCancel: () => void;
  onValidationError: (message: string) => void;
  onSubmit: (payload: FinancialWritePayload) => void | Promise<void>;
};

export function EntryForm({
  initial,
  initialKind,
  today,
  token,
  companyId,
  saving,
  onCancel,
  onValidationError,
  onSubmit,
}: Props) {
  const [form, setForm] = useState<FormState>(() =>
    initial
      ? {
          kind: initial.kind,
          description: initial.description,
          amount: centsToInput(initial.amount_cents),
          due_date: initial.due_date,
          status: initial.status,
          paid_at: initial.paid_at ?? today,
          method: initial.payment_method ?? '',
          category: initial.category ?? '',
          notes: initial.notes ?? '',
        }
      : {
          kind: initialKind,
          description: '',
          amount: '',
          due_date: today,
          status: 'planned',
          paid_at: today,
          method: '',
          category: '',
          notes: '',
        }
  );
  const [picked, setPicked] = useState<{ id: string; name: string } | null>(null);

  const change = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.description.trim()) {
      onValidationError('Descreva o lançamento.');
      return;
    }
    const cents = parseMoneyToCents(form.amount);
    if (cents === null) {
      onValidationError('Valor inválido. Digite um valor maior que zero, por exemplo 150,00.');
      return;
    }
    if (!form.due_date) {
      onValidationError('Informe o vencimento.');
      return;
    }
    if (form.status === 'paid' && !form.paid_at) {
      onValidationError('Informe a data do pagamento.');
      return;
    }
    const payload: FinancialWritePayload = {
      description: form.description.trim(),
      amount_cents: cents,
      due_date: form.due_date,
      status: form.status,
      paid_at: form.status === 'paid' ? form.paid_at : null,
      payment_method: form.method || null,
      category: form.category.trim() || null,
      notes: form.notes.trim() || null,
    };
    if (!initial) {
      payload.kind = form.kind;
      if (picked) payload.contact_id = picked.id;
    }
    void onSubmit(payload);
  };

  const isIncome = form.kind === 'income';

  return (
    <form onSubmit={submit} className="space-y-4">
      <p className="text-sm text-gray-700">
        {initial ? 'Tipo: ' : 'Novo lançamento: '}
        <span className={`font-semibold ${isIncome ? 'text-emerald-700' : 'text-red-700'}`}>
          {KIND_LABEL[form.kind]}
        </span>
      </p>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className={`${labelClass} sm:col-span-2`}>
          Descrição
          <input
            className={inputClass}
            value={form.description}
            maxLength={120}
            disabled={saving}
            onChange={(e) => change('description', e.target.value)}
            placeholder={isIncome ? 'Ex.: Consulta, venda no balcão' : 'Ex.: Aluguel, material de consumo'}
          />
        </label>
        <label className={labelClass}>
          Valor (R$)
          <input
            className={inputClass}
            inputMode="decimal"
            value={form.amount}
            disabled={saving}
            onChange={(e) => change('amount', e.target.value)}
            placeholder="0,00"
          />
        </label>
        <label className={labelClass}>
          Vencimento
          <input
            type="date"
            className={inputClass}
            value={form.due_date}
            disabled={saving}
            onChange={(e) => change('due_date', e.target.value)}
          />
        </label>
        <label className={labelClass}>
          Situação
          <select
            className={inputClass}
            value={form.status}
            disabled={saving}
            onChange={(e) => change('status', e.target.value as FinancialStatus)}
          >
            {(['planned', 'paid', 'cancelled'] as FinancialStatus[]).map((s) => (
              <option key={s} value={s}>
                {FINANCIAL_STATUS_META[s].label}
              </option>
            ))}
          </select>
        </label>
        {form.status === 'paid' && (
          <label className={labelClass}>
            Data do pagamento
            <input
              type="date"
              className={inputClass}
              value={form.paid_at}
              disabled={saving}
              onChange={(e) => change('paid_at', e.target.value)}
            />
          </label>
        )}
        <label className={labelClass}>
          Meio de pagamento
          <select
            className={inputClass}
            value={form.method}
            disabled={saving}
            onChange={(e) => change('method', e.target.value as PaymentMethod | '')}
          >
            <option value="">Não informado</option>
            {PAYMENT_METHOD_ORDER.map((m) => (
              <option key={m} value={m}>
                {PAYMENT_METHOD_LABEL[m]}
              </option>
            ))}
          </select>
        </label>
        <label className={labelClass}>
          Categoria (opcional)
          <input
            className={inputClass}
            value={form.category}
            maxLength={60}
            disabled={saving}
            onChange={(e) => change('category', e.target.value)}
          />
        </label>
      </div>

      {!initial && (
        <CustomerPicker token={token} companyId={companyId} picked={picked} onPick={setPicked} disabled={saving} />
      )}
      {initial && initial.customer && (
        <p className="text-sm text-gray-700">
          Cliente: <span className="font-semibold text-gray-900">{initial.customer.name}</span>
        </p>
      )}

      <label className={labelClass}>
        Observação (opcional)
        <textarea
          className={`${inputClass} min-h-[72px]`}
          value={form.notes}
          maxLength={500}
          disabled={saving}
          onChange={(e) => change('notes', e.target.value)}
        />
        <span className="block text-right text-[11px] font-normal text-gray-400">{form.notes.length}/500</span>
      </label>

      <div className="flex flex-wrap justify-end gap-2">
        <button
          type="button"
          onClick={onCancel}
          disabled={saving}
          className="rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-60"
        >
          Cancelar
        </button>
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
        >
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          {initial ? 'Salvar alterações' : 'Salvar lançamento'}
        </button>
      </div>
    </form>
  );
}
