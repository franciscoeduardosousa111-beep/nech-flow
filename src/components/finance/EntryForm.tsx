import React, { useState } from 'react';
import { Save } from 'lucide-react';
import type { CashRegisterSummary, FinancialEntry, FinancialKind, FinancialStatus, PaymentMethod } from '../../types';
import { CustomerPicker } from '../agenda/AppointmentForm';
import { Button } from '../ui/custom/Button';
import { Input } from '../ui/custom/Input';
import { Select } from '../ui/custom/Select';
import {
  FINANCIAL_STATUS_META,
  KIND_LABEL,
  PAYMENT_METHOD_LABEL,
  PAYMENT_METHOD_ORDER,
  centsToInput,
  parseMoneyToCents,
} from '../../lib/financeFormat';
import type { FinancialWritePayload } from './financeApi';

// Área de texto no mesmo desenho do Input do tema (não existe Textarea em ui/custom).
const textareaClass =
  'w-full min-h-[72px] rounded-[12px] border border-gray-200 bg-gray-50 px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 transition-colors hover:border-gray-300 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:cursor-not-allowed disabled:opacity-50';

const STATUS_OPTIONS = (['planned', 'paid', 'cancelled'] as FinancialStatus[]).map((st) => ({
  value: st,
  label: FINANCIAL_STATUS_META[st].label,
}));

const METHOD_OPTIONS = [
  { value: '', label: 'Não informado' },
  ...PAYMENT_METHOD_ORDER.map((m) => ({ value: m, label: PAYMENT_METHOD_LABEL[m] })),
];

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
  /** Abre o lançamento já como "Pago hoje" (usado pelo botão ✓ quando há mais de um caixa aberto). */
  startPaid?: boolean;
  initialKind: FinancialKind;
  today: string;
  token: string;
  companyId: string;
  /** Caixas abertos, para escolher onde o dinheiro entrou. */
  openRegisters: CashRegisterSummary[];
  saving: boolean;
  onCancel: () => void;
  onValidationError: (message: string) => void;
  onSubmit: (payload: FinancialWritePayload) => void | Promise<void>;
};

export function EntryForm({
  initial,
  startPaid = false,
  initialKind,
  today,
  token,
  companyId,
  openRegisters,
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
          status: startPaid ? 'paid' : initial.status,
          paid_at: startPaid ? today : initial.paid_at ?? today,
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
  const notesId = React.useId();
  const [picked, setPicked] = useState<{ id: string; name: string } | null>(null);
  // null = a pessoa ainda não escolheu o caixa; '' = "Não entrou em nenhum caixa".
  const [cashChoice, setCashChoice] = useState<string | null>(null);

  // Já ligado a um caixa: mantém. Já pago em dinheiro sem caixa: continua sem. Senão, com
  // exatamente um caixa aberto, ele já vem escolhido.
  const defaultCash =
    initial?.cash_register_id ??
    (initial && initial.status === 'paid' && initial.payment_method === 'cash'
      ? ''
      : openRegisters.length === 1
        ? openRegisters[0].id
        : '');
  const cashRegisterId = cashChoice ?? defaultCash;
  const showCash = form.status === 'paid' && form.method === 'cash';
  const wasPaidCash = !!initial && initial.status === 'paid' && initial.payment_method === 'cash';
  // Mais de um caixa aberto e nada escolhido ainda: a pessoa precisa escolher conscientemente.
  const needsChoice = showCash && openRegisters.length > 1 && cashChoice === null && !wasPaidCash && defaultCash === '';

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
    if (needsChoice) {
      onValidationError('Escolha o caixa em que o dinheiro entrou ou marque "Não entrou em nenhum caixa".');
      return;
    }
    if (showCash) {
      payload.cash_register_id = cashRegisterId || null;
    } else if (initial?.cash_register_id) {
      payload.cash_register_id = null;
    }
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
        <div className="sm:col-span-2">
          <Input
            label="Descrição"
            value={form.description}
            maxLength={120}
            disabled={saving}
            onChange={(e) => change('description', e.target.value)}
            placeholder={isIncome ? 'Ex.: Consulta, venda no balcão' : 'Ex.: Aluguel, material de consumo'}
          />
        </div>
        <Input
          label="Valor (R$)"
          inputMode="decimal"
          value={form.amount}
          disabled={saving}
          onChange={(e) => change('amount', e.target.value)}
          placeholder="0,00"
        />
        <Input
          label="Vencimento"
          type="date"
          value={form.due_date}
          disabled={saving}
          onChange={(e) => change('due_date', e.target.value)}
        />
        <Select
          label="Situação"
          className="!appearance-auto !pr-3"
          value={form.status}
          disabled={saving}
          options={STATUS_OPTIONS}
          onChange={(e) => change('status', e.target.value as FinancialStatus)}
        />
        {form.status === 'paid' && (
          <Input
            label="Data do pagamento"
            type="date"
            value={form.paid_at}
            disabled={saving}
            onChange={(e) => change('paid_at', e.target.value)}
          />
        )}
        <Select
          label="Meio de pagamento"
          className="!appearance-auto !pr-3"
          value={form.method}
          disabled={saving}
          options={METHOD_OPTIONS}
          onChange={(e) => change('method', e.target.value as PaymentMethod | '')}
        />
        {showCash && (
          <Select
            label="Caixa"
            className="!appearance-auto !pr-3"
            value={needsChoice ? '__choose' : cashRegisterId}
            disabled={saving}
            hint={
              openRegisters.length === 0
                ? 'Não há caixa aberto. Para o dinheiro entrar em um caixa, abra um na aba Fechamento de caixa.'
                : undefined
            }
            options={[
              ...(needsChoice ? [{ value: '__choose', label: 'Escolha o caixa…' }] : []),
              ...openRegisters.map((r) => ({ value: r.id, label: r.account })),
              { value: '', label: 'Não entrou em nenhum caixa' },
            ]}
            onChange={(e) => {
              // "Escolha o caixa…" é só o lembrete: escolher de novo não grava nada.
              if (e.target.value !== '__choose') setCashChoice(e.target.value);
            }}
          />
        )}
        <Input
          label="Categoria (opcional)"
          value={form.category}
          maxLength={60}
          disabled={saving}
          onChange={(e) => change('category', e.target.value)}
        />
      </div>

      {!initial && (
        <CustomerPicker token={token} companyId={companyId} picked={picked} onPick={setPicked} disabled={saving} />
      )}
      {initial && initial.customer && (
        <p className="text-sm text-gray-700">
          Cliente: <span className="font-semibold text-gray-900">{initial.customer.name}</span>
        </p>
      )}

      <div>
        <label htmlFor={notesId} className="mb-1.5 block text-xs font-medium text-gray-700">
          Observação (opcional)
        </label>
        <textarea
          id={notesId}
          className={textareaClass}
          value={form.notes}
          maxLength={500}
          disabled={saving}
          onChange={(e) => change('notes', e.target.value)}
        />
        <span className="block text-right text-[11px] font-normal text-gray-400">{form.notes.length}/500</span>
      </div>

      <div className="flex flex-wrap justify-end gap-2">
        <Button onClick={onCancel} disabled={saving}>
          Cancelar
        </Button>
        <Button variant="primary" type="submit" disabled={saving} isLoading={saving}>
          {!saving && <Save className="h-4 w-4" />}
          {initial ? 'Salvar alterações' : 'Salvar lançamento'}
        </Button>
      </div>
    </form>
  );
}
