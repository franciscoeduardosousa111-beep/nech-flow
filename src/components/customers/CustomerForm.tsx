import React, { useEffect, useState } from 'react';
import { Loader2, Save } from 'lucide-react';
import type { Customer } from '../../types';
import { formatCpf, parseTagsInput, todayInputValue } from '../../lib/customerFormat';
import type { CustomerWritePayload } from './customersApi';

type FormState = {
  name: string;
  phone: string;
  email: string;
  birth_date: string;
  document: string;
  notes: string;
  tags: string;
};

const inputClass =
  'w-full rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm text-gray-900 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 disabled:cursor-not-allowed disabled:bg-gray-100 disabled:text-gray-500';
const labelClass = 'block text-xs font-semibold text-gray-700 space-y-1';

function emptyForm(): FormState {
  return { name: '', phone: '', email: '', birth_date: '', document: '', notes: '', tags: '' };
}

function toForm(c: Customer): FormState {
  return {
    name: c.name,
    phone: c.phone ?? '',
    email: c.email ?? '',
    birth_date: c.birth_date ?? '',
    document: formatCpf(c.document),
    notes: c.notes ?? '',
    tags: c.tags.join(', '),
  };
}

function sameTags(a: string[], b: string[]): boolean {
  const norm = (list: string[]) => list.map((t) => t.toLocaleLowerCase('pt-BR')).join('|');
  return norm(a) === norm(b);
}

/**
 * Monta o corpo do envio.
 * - Criar: manda só o que foi preenchido.
 * - Editar: manda só o que mudou (campo esvaziado vira null).
 */
export function buildPayload(form: FormState, original: Customer | null): CustomerWritePayload {
  const payload: CustomerWritePayload = {};
  const base = original ? toForm(original) : emptyForm();

  if (form.name.trim() !== base.name.trim() || !original) payload.name = form.name.trim();

  for (const field of ['phone', 'email', 'birth_date', 'document', 'notes'] as const) {
    const now = form[field].trim();
    const before = base[field].trim();
    if (now === before) continue;
    if (!original && now === '') continue;
    payload[field] = now === '' ? null : now;
  }

  const tagsNow = parseTagsInput(form.tags);
  const tagsBefore = parseTagsInput(base.tags);
  if (original ? !sameTags(tagsNow, tagsBefore) : tagsNow.length > 0) payload.tags = tagsNow;

  return payload;
}

interface CustomerFormProps {
  initial: Customer | null;
  disabled: boolean;
  saving: boolean;
  submitLabel: string;
  onSubmit: (payload: CustomerWritePayload) => void | Promise<void>;
  onCancel?: () => void;
  onValidationError: (message: string) => void;
}

export function CustomerForm({
  initial,
  disabled,
  saving,
  submitLabel,
  onSubmit,
  onCancel,
  onValidationError,
}: CustomerFormProps) {
  const [form, setForm] = useState<FormState>(initial ? toForm(initial) : emptyForm());

  // Quando a ficha é recarregada (depois de salvar), o formulário acompanha.
  useEffect(() => {
    setForm(initial ? toForm(initial) : emptyForm());
  }, [initial]);

  const change = (field: keyof FormState, value: string) => setForm((c) => ({ ...c, [field]: value }));

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (disabled || saving) return;
    if (form.name.trim().length < 2) {
      onValidationError('O nome deve ter pelo menos 2 caracteres.');
      return;
    }
    const payload = buildPayload(form, initial);
    if (initial && Object.keys(payload).length === 0) {
      onValidationError('Nenhuma alteração para salvar.');
      return;
    }
    void onSubmit(payload);
  };

  const off = disabled || saving;

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className={`${labelClass} sm:col-span-2`}>
          Nome
          <input className={inputClass} value={form.name} maxLength={120} disabled={off} onChange={(e) => change('name', e.target.value)} />
        </label>
        <label className={labelClass}>
          Telefone / WhatsApp
          <input className={inputClass} value={form.phone} maxLength={32} placeholder="(88) 99999-9999" inputMode="tel" disabled={off} onChange={(e) => change('phone', e.target.value)} />
        </label>
        <label className={labelClass}>
          E-mail
          <input className={inputClass} type="email" value={form.email} maxLength={254} disabled={off} onChange={(e) => change('email', e.target.value)} />
        </label>
        <label className={labelClass}>
          Data de nascimento
          <input className={inputClass} type="date" value={form.birth_date} min="1900-01-01" max={todayInputValue()} disabled={off} onChange={(e) => change('birth_date', e.target.value)} />
        </label>
        <label className={labelClass}>
          CPF (opcional)
          <input className={inputClass} value={form.document} maxLength={14} placeholder="000.000.000-00" inputMode="numeric" disabled={off} onChange={(e) => change('document', e.target.value)} />
        </label>
        <label className={`${labelClass} sm:col-span-2`}>
          Etiquetas (separe por vírgula, até 10)
          <input className={inputClass} value={form.tags} placeholder="vip, retorno em 6 meses" disabled={off} onChange={(e) => change('tags', e.target.value)} />
        </label>
        <label className={`${labelClass} sm:col-span-2`}>
          Observações
          <textarea className={`${inputClass} min-h-[96px]`} value={form.notes} maxLength={2000} disabled={off} onChange={(e) => change('notes', e.target.value)} />
          <span className="block text-[11px] font-normal text-gray-500">{form.notes.length}/2000</span>
        </label>
      </div>

      {!disabled && (
        <div className="flex items-center justify-end gap-2">
          {onCancel && (
            <button type="button" onClick={onCancel} disabled={saving} className="rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-50">
              Cancelar
            </button>
          )}
          <button type="submit" disabled={saving} className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50">
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            {saving ? 'Salvando…' : submitLabel}
          </button>
        </div>
      )}
    </form>
  );
}
