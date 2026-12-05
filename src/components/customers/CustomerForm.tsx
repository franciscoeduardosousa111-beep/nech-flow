import React, { useEffect, useState } from 'react';
import { Save } from 'lucide-react';
import type { Customer } from '../../types';
import { Button } from '../ui/custom/Button';
import { Input } from '../ui/custom/Input';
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

// Campo bloqueado (visualizador) continua legível: o tema apagaria o texto pela metade.
const readableWhenOff = 'disabled:!opacity-100 disabled:!bg-gray-100 disabled:!text-gray-500';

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
  const notesId = React.useId();

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <Input label="Nome" className={readableWhenOff} value={form.name} maxLength={120} disabled={off} onChange={(e) => change('name', e.target.value)} />
        </div>
        <Input label="Telefone / WhatsApp" className={readableWhenOff} value={form.phone} maxLength={32} placeholder="(88) 99999-9999" inputMode="tel" disabled={off} onChange={(e) => change('phone', e.target.value)} />
        <Input label="E-mail" type="email" className={readableWhenOff} value={form.email} maxLength={254} disabled={off} onChange={(e) => change('email', e.target.value)} />
        <Input label="Data de nascimento" type="date" className={readableWhenOff} value={form.birth_date} min="1900-01-01" max={todayInputValue()} disabled={off} onChange={(e) => change('birth_date', e.target.value)} />
        <Input label="CPF (opcional)" className={readableWhenOff} value={form.document} maxLength={14} placeholder="000.000.000-00" inputMode="numeric" disabled={off} onChange={(e) => change('document', e.target.value)} />
        <div className="sm:col-span-2">
          <Input label="Etiquetas (separe por vírgula, até 10)" className={readableWhenOff} value={form.tags} placeholder="vip, retorno em 6 meses" disabled={off} onChange={(e) => change('tags', e.target.value)} />
        </div>
        <div className="sm:col-span-2">
          <label htmlFor={notesId} className="mb-1.5 block text-xs font-medium text-gray-700">
            Observações
          </label>
          <textarea
            id={notesId}
            className={`w-full min-h-[96px] rounded-[12px] border border-gray-200 bg-gray-50 px-3 py-2 text-sm text-gray-900 transition-colors hover:border-gray-300 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:cursor-not-allowed ${readableWhenOff}`}
            value={form.notes}
            maxLength={2000}
            disabled={off}
            onChange={(e) => change('notes', e.target.value)}
          />
          <p className="mt-1 text-[11px] text-gray-500">{form.notes.length}/2000</p>
        </div>
      </div>

      {!disabled && (
        <div className="flex flex-wrap items-center justify-end gap-2">
          {onCancel && (
            <Button onClick={onCancel} disabled={saving}>
              Cancelar
            </Button>
          )}
          <Button type="submit" variant="primary" isLoading={saving}>
            {!saving && <Save className="h-4 w-4" />}
            {saving ? 'Salvando…' : submitLabel}
          </Button>
        </div>
      )}
    </form>
  );
}
