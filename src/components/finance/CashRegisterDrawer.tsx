import React, { useEffect, useState } from 'react';
import { ArrowDownCircle, ArrowUpCircle, Loader2, Lock, X } from 'lucide-react';
import type { CashMovementKind, CashRegisterDetail } from '../../types';
import { formatDateBr } from '../../lib/zonedTime';
import {
  CASH_DIFFERENCE_BADGE,
  describeCashDifference,
  formatBRL,
  formatDateTimeBr,
  parseMoneyAllowZero,
  parseMoneyToCents,
} from '../../lib/financeFormat';
import {
  addCashMovementRequest,
  closeCashRegisterRequest,
  fetchCashRegister,
} from './cashApi';

const inputClass =
  'w-full rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm text-gray-900 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 disabled:cursor-not-allowed disabled:bg-gray-100';
const labelClass = 'block space-y-1 text-xs font-semibold text-gray-700';

type Mode = 'view' | 'contribution' | 'withdrawal' | 'close';

type Props = {
  key?: React.Key;
  token: string;
  companyId: string;
  registerId: string;
  canWrite: boolean;
  zone: string;
  onClose: () => void;
  /** Avisa a tela que algo mudou (movimento ou fechamento) para recarregar listas e lançamentos. */
  onChanged: () => void;
};

export function CashRegisterDrawer({ token, companyId, registerId, canWrite, zone, onClose, onChanged }: Props) {
  const [detail, setDetail] = useState<CashRegisterDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [mode, setMode] = useState<Mode>('view');
  const [saving, setSaving] = useState(false);
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('');
  const [counted, setCounted] = useState('');

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    setMode('view');
    fetchCashRegister(token, companyId, registerId)
      .then((d) => !cancelled && setDetail(d))
      .catch((err: any) => !cancelled && setError(err?.message || 'Não foi possível carregar o caixa.'))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [token, companyId, registerId]);

  const open = detail?.status === 'open';
  const startMode = (next: Mode) => {
    setError(null);
    setAmount('');
    setReason('');
    setCounted('');
    setMode(next);
  };

  const submitMovement = async (kind: CashMovementKind) => {
    if (!detail) return;
    const cents = parseMoneyToCents(amount);
    if (cents === null) {
      setError('Valor inválido. Digite um valor maior que zero, por exemplo 50,00.');
      return;
    }
    if (kind === 'withdrawal' && cents > detail.balance_cents) {
      setError(`A retirada não pode passar do saldo atual (${formatBRL(detail.balance_cents)}).`);
      return;
    }
    if (!reason.trim()) {
      setError('Informe o motivo.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const next = await addCashMovementRequest(token, companyId, detail.id, {
        kind,
        amount_cents: cents,
        reason: reason.trim(),
      });
      setDetail(next);
      setMode('view');
      onChanged();
    } catch (err: any) {
      setError(err?.message || 'Não foi possível registrar o movimento.');
    } finally {
      setSaving(false);
    }
  };

  const submitClose = async () => {
    if (!detail) return;
    const cents = parseMoneyAllowZero(counted);
    if (cents === null) {
      setError('Valor contado inválido. Digite o valor contado, por exemplo 250,00 (ou 0).');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const next = await closeCashRegisterRequest(token, companyId, detail.id, { counted_cents: cents });
      setDetail(next);
      setMode('view');
      onChanged();
    } catch (err: any) {
      setError(err?.message || 'Não foi possível fechar o caixa.');
    } finally {
      setSaving(false);
    }
  };

  const countedCents = parseMoneyAllowZero(counted);
  const liveDifference =
    detail && countedCents !== null ? describeCashDifference(countedCents - detail.balance_cents) : null;

  return (
    <div className="fixed inset-0 z-40 flex justify-end">
      <button
        type="button"
        aria-label="Fechar painel"
        className="absolute inset-0 bg-gray-900/30"
        onClick={onClose}
      />
      <aside
        role="dialog"
        aria-label="Detalhes do caixa"
        className="relative flex h-full w-full max-w-md flex-col overflow-y-auto border-l border-gray-200 bg-white p-6 shadow-xl"
      >
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-gray-500">Caixa</p>
            <h3 className="font-display text-lg font-bold text-gray-900">{detail?.account ?? 'Carregando…'}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-gray-500 hover:bg-gray-100"
            title="Fechar"
          >
            <X className="h-4 w-4" />
            <span className="sr-only">Fechar</span>
          </button>
        </div>

        {error && (
          <div role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800">
            {error}
          </div>
        )}

        {loading && !detail ? (
          <div className="flex items-center justify-center gap-2 py-14 text-sm text-gray-500">
            <Loader2 className="h-4 w-4 animate-spin" /> Carregando…
          </div>
        ) : detail ? (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                  open ? 'bg-emerald-100 text-emerald-800' : 'bg-gray-200 text-gray-600'
                }`}
              >
                {open ? 'Aberto' : 'Fechado'}
              </span>
              <span className="text-xs text-gray-500">
                Aberto em {formatDateTimeBr(detail.opened_at, zone)}
                {detail.opened_by_name ? ` por ${detail.opened_by_name}` : ''}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-2xl border border-gray-200 p-4">
                <p className="text-xs font-semibold text-gray-500">Saldo inicial</p>
                <p className="mt-1 text-lg font-bold tabular-nums text-gray-900">{formatBRL(detail.initial_cents)}</p>
              </div>
              <div className="rounded-2xl border border-gray-200 p-4">
                <p className="text-xs font-semibold text-gray-500">{open ? 'Saldo atual' : 'Valor do sistema'}</p>
                <p
                  className={`mt-1 text-lg font-bold tabular-nums ${
                    detail.balance_cents < 0 ? 'text-red-700' : 'text-gray-900'
                  }`}
                >
                  {formatBRL(detail.balance_cents)}
                </p>
              </div>
            </div>

            {!open && detail.counted_cents !== null && detail.difference_cents !== null && detail.closed_at && (
              <div className="space-y-2 rounded-2xl border border-gray-200 bg-gray-50 p-4">
                <p className="flex items-center gap-2 text-sm font-semibold text-gray-900">
                  <Lock className="h-4 w-4 text-gray-500" /> Fechado em {formatDateTimeBr(detail.closed_at, zone)}
                  {detail.closed_by_name ? ` por ${detail.closed_by_name}` : ''}
                </p>
                <p className="text-sm text-gray-700">
                  Valor contado: <span className="font-semibold tabular-nums">{formatBRL(detail.counted_cents)}</span>
                </p>
                <p className="text-sm text-gray-700">
                  Diferença:{' '}
                  <span
                    className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                      CASH_DIFFERENCE_BADGE[describeCashDifference(detail.difference_cents).tone]
                    }`}
                  >
                    {describeCashDifference(detail.difference_cents).label}
                  </span>
                </p>
              </div>
            )}

            {open && canWrite && mode === 'view' && (
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => startMode('contribution')}
                  className="inline-flex items-center gap-2 rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50"
                >
                  <ArrowUpCircle className="h-4 w-4 text-emerald-600" /> Aporte
                </button>
                <button
                  type="button"
                  onClick={() => startMode('withdrawal')}
                  className="inline-flex items-center gap-2 rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50"
                >
                  <ArrowDownCircle className="h-4 w-4 text-red-600" /> Retirada
                </button>
                <button
                  type="button"
                  onClick={() => startMode('close')}
                  className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
                >
                  Realizar fechamento
                </button>
              </div>
            )}

            {open && !canWrite && (
              <p className="rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-xs text-gray-700">
                Seu perfil pode consultar o caixa, mas só administradores fazem aporte, retirada e fechamento.
              </p>
            )}

            {(mode === 'contribution' || mode === 'withdrawal') && (
              <div className="space-y-3 rounded-2xl border border-gray-200 p-4">
                <p className="text-sm font-bold text-gray-900">{mode === 'contribution' ? 'Aporte' : 'Retirada'}</p>
                {mode === 'withdrawal' && (
                  <p className="text-xs text-gray-500">
                    Saldo atual: <span className="font-semibold tabular-nums">{formatBRL(detail.balance_cents)}</span>.
                    A retirada não pode passar desse valor.
                  </p>
                )}
                <label className={labelClass}>
                  Valor (R$)
                  <input
                    className={inputClass}
                    inputMode="decimal"
                    value={amount}
                    disabled={saving}
                    placeholder="0,00"
                    onChange={(e) => setAmount(e.target.value)}
                  />
                </label>
                <label className={labelClass}>
                  Motivo
                  <input
                    className={inputClass}
                    value={reason}
                    maxLength={150}
                    disabled={saving}
                    placeholder={mode === 'contribution' ? 'Ex.: troco para o dia' : 'Ex.: depósito no banco'}
                    onChange={(e) => setReason(e.target.value)}
                  />
                </label>
                <p className="text-[11px] text-gray-500">
                  Depois de registrado, o movimento não pode ser editado nem apagado. Se errar, faça um movimento
                  contrário.
                </p>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => startMode('view')}
                    className="rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-60"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void submitMovement(mode)}
                    className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
                  >
                    {saving && <Loader2 className="h-4 w-4 animate-spin" />} Registrar
                  </button>
                </div>
              </div>
            )}

            {mode === 'close' && (
              <div className="space-y-3 rounded-2xl border border-gray-200 p-4">
                <p className="text-sm font-bold text-gray-900">Quebra de caixa</p>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <p className="text-xs font-semibold text-gray-700">Valor do sistema</p>
                    <p className="mt-1 rounded-xl bg-gray-50 px-3 py-2.5 text-sm font-semibold tabular-nums text-gray-900">
                      {formatBRL(detail.balance_cents)}
                    </p>
                  </div>
                  <label className={labelClass}>
                    Valor contado (R$)
                    <input
                      className={inputClass}
                      inputMode="decimal"
                      value={counted}
                      disabled={saving}
                      placeholder="0,00"
                      onChange={(e) => setCounted(e.target.value)}
                    />
                  </label>
                </div>
                <div className="flex items-center gap-2 text-sm text-gray-700">
                  Diferença:
                  {liveDifference ? (
                    <span
                      className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                        CASH_DIFFERENCE_BADGE[liveDifference.tone]
                      }`}
                    >
                      {liveDifference.label}
                    </span>
                  ) : (
                    <span className="text-xs text-gray-400">digite o valor contado</span>
                  )}
                </div>
                <p className="text-[11px] text-gray-500">
                  Depois de fechado, o caixa e os lançamentos dele não podem mais ser alterados.
                </p>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => startMode('view')}
                    className="rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-60"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    disabled={saving || countedCents === null}
                    onClick={() => void submitClose()}
                    className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
                  >
                    {saving && <Loader2 className="h-4 w-4 animate-spin" />} Confirmar fechamento
                  </button>
                </div>
              </div>
            )}

            <div>
              <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-500">Movimentações</h4>
              {detail.movements.length === 0 ? (
                <p className="text-xs text-gray-500">Nenhum aporte ou retirada neste caixa.</p>
              ) : (
                <ul className="divide-y divide-gray-100 rounded-2xl border border-gray-200">
                  {detail.movements.map((m) => {
                    const isContribution = m.kind === 'contribution';
                    return (
                      <li key={m.id} className="flex items-start justify-between gap-3 px-4 py-3">
                        <div>
                          <p className="text-sm font-semibold text-gray-900">
                            {isContribution ? 'Aporte' : 'Retirada'} · {m.reason}
                          </p>
                          <p className="text-xs text-gray-500">
                            {formatDateTimeBr(m.created_at, zone)}
                            {m.created_by_name ? ` · ${m.created_by_name}` : ''}
                          </p>
                        </div>
                        <p
                          className={`whitespace-nowrap text-sm font-semibold tabular-nums ${
                            isContribution ? 'text-emerald-700' : 'text-red-700'
                          }`}
                        >
                          {isContribution ? '+' : '−'} {formatBRL(m.amount_cents)}
                        </p>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            <div>
              <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-500">
                Lançamentos em dinheiro
              </h4>
              {detail.entries.length === 0 ? (
                <p className="text-xs text-gray-500">Nenhum recebimento ou despesa em dinheiro ligado a este caixa.</p>
              ) : (
                <ul className="divide-y divide-gray-100 rounded-2xl border border-gray-200">
                  {detail.entries.map((e) => {
                    const income = e.kind === 'income';
                    return (
                      <li key={e.id} className="flex items-start justify-between gap-3 px-4 py-3">
                        <div>
                          <p className="text-sm font-semibold text-gray-900">{e.description}</p>
                          <p className="text-xs text-gray-500">
                            Lançamento · {income ? 'Receita' : 'Despesa'}
                            {e.paid_at ? ` · pago em ${formatDateBr(e.paid_at)}` : ''}
                          </p>
                        </div>
                        <p
                          className={`whitespace-nowrap text-sm font-semibold tabular-nums ${
                            income ? 'text-emerald-700' : 'text-red-700'
                          }`}
                        >
                          {income ? '+' : '−'} {formatBRL(e.amount_cents)}
                        </p>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>
        ) : null}
      </aside>
    </div>
  );
}
