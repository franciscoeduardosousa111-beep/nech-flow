import React, { useEffect, useState } from 'react';
import { Landmark, Loader2, Plus, Save } from 'lucide-react';
import { Link } from '@tanstack/react-router';
import type { CashRegisterStatus, CashRegisterSummary, FinancialAccount } from '../../types';
import {
  CASH_DIFFERENCE_BADGE,
  describeCashDifference,
  formatBRL,
  formatDateTimeBr,
  parseMoneyAllowZero,
} from '../../lib/financeFormat';
import { fetchFinancialAccounts } from '../settings/accountsApi';
import { fetchCashRegisters, openCashRegisterRequest } from './cashApi';
import { CashRegisterDrawer } from './CashRegisterDrawer';

const inputClass =
  'w-full rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm text-gray-900 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 disabled:cursor-not-allowed disabled:bg-gray-100';
const labelClass = 'block space-y-1 text-xs font-semibold text-gray-700';

type Props = {
  token: string;
  companyId: string;
  canWrite: boolean;
  /** Fuso da empresa, para mostrar data e hora. */
  zone: string;
  /** Muda quando algo é alterado em outro lugar (lançamento, fechamento): recarrega a lista. */
  reloadKey: number;
  /** Quantidade de caixas abertos (vinda da tela pai, sempre atualizada). */
  openCount: number;
  /** Avisa a tela pai que um caixa mudou. */
  onChanged: () => void;
};

export function CashRegisterTab({ token, companyId, canWrite, zone, reloadKey, openCount, onChanged }: Props) {
  const [sub, setSub] = useState<CashRegisterStatus>('open');
  const [items, setItems] = useState<CashRegisterSummary[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  // Contas ativas cadastradas em Ajustes > Contas (carregadas quando o formulário abre).
  const [accounts, setAccounts] = useState<FinancialAccount[] | null>(null);
  const [account, setAccount] = useState('');
  const [initial, setInitial] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    fetchCashRegisters(token, companyId, sub)
      .then((data) => !cancelled && setItems(data.items))
      .catch((err: any) => {
        if (cancelled) return;
        setItems([]);
        setError(err?.message || 'Não foi possível carregar os caixas.');
      })
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [token, companyId, sub, reloadKey]);

  useEffect(() => {
    if (!formOpen || !canWrite) return;
    let cancelled = false;
    setAccounts(null);
    fetchFinancialAccounts(token, companyId)
      .then((data) => {
        if (cancelled) return;
        const active = data.items.filter((a) => a.is_active);
        setAccounts(active);
        // Se a conta escolhida não existe mais na lista, limpa a escolha.
        setAccount((current) => (active.some((a) => a.name === current) ? current : ''));
      })
      .catch((err: any) => {
        if (cancelled) return;
        setAccounts([]);
        setFormError(err?.message || 'Não foi possível carregar as contas.');
      });
    return () => {
      cancelled = true;
    };
  }, [formOpen, canWrite, token, companyId]);

  const submitOpen = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!account.trim()) {
      setFormError('Escolha a conta do caixa.');
      return;
    }
    const cents = initial.trim() === '' ? 0 : parseMoneyAllowZero(initial);
    if (cents === null) {
      setFormError('Saldo inicial inválido. Digite um valor como 100,00 (ou deixe em branco para zero).');
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      const created = await openCashRegisterRequest(token, companyId, {
        account: account.trim(),
        initial_cents: cents,
      });
      setFormOpen(false);
      setAccount('');
      setInitial('');
      setSub('open');
      setSelectedId(created.id);
      onChanged();
    } catch (err: any) {
      setFormError(err?.message || 'Não foi possível abrir o caixa.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 p-4">
        <div>
          <h3 className="font-display text-lg font-bold text-gray-900">Fechamento de caixa</h3>
          <p className="text-xs text-gray-500">
            {openCount === 1 ? '1 caixa em aberto' : `${openCount} caixas em aberto`}
          </p>
        </div>
        {canWrite && (
          <button
            type="button"
            onClick={() => {
              setFormError(null);
              setFormOpen((v) => !v);
            }}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            <Plus className="h-4 w-4" /> Abrir caixa
          </button>
        )}
      </div>

      {formOpen && canWrite && (
        <form onSubmit={submitOpen} className="space-y-4 border-b border-gray-100 bg-gray-50 p-4">
          {formError && (
            <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800">
              {formError}
            </div>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <label className={labelClass}>
              Conta
              <select
                className={inputClass}
                value={account}
                disabled={saving || accounts === null || accounts.length === 0}
                onChange={(e) => setAccount(e.target.value)}
              >
                <option value="">{accounts === null ? 'Carregando contas…' : 'Escolha a conta'}</option>
                {(accounts || []).map((a) => (
                  <option key={a.id} value={a.name}>
                    {a.name}
                  </option>
                ))}
              </select>
            </label>
            <label className={labelClass}>
              Saldo inicial (R$)
              <input
                className={inputClass}
                inputMode="decimal"
                value={initial}
                disabled={saving}
                placeholder="0,00"
                onChange={(e) => setInitial(e.target.value)}
              />
            </label>
          </div>
          {accounts !== null && accounts.length === 0 && (
            <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
              Nenhuma conta ativa cadastrada. Cadastre uma em{' '}
              <Link to={'/contas' as never} className="font-semibold underline">
                Ajustes &gt; Contas
              </Link>{' '}
              para poder abrir um caixa.
            </p>
          )}
          <p className="text-[11px] text-gray-500">
            Cada conta pode ter um caixa aberto por vez. Pode abrir com saldo zero. As contas são cadastradas em Ajustes
            &gt; Contas.
          </p>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              disabled={saving}
              onClick={() => setFormOpen(false)}
              className="rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-60"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving || accounts === null || accounts.length === 0}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              Abrir caixa
            </button>
          </div>
        </form>
      )}

      <div className="p-4">
        <div className="inline-flex gap-1 rounded-2xl bg-gray-100 p-1">
          {(
            [
              ['open', 'Em aberto'],
              ['closed', 'Fechado'],
            ] as [CashRegisterStatus, string][]
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setSub(key)}
              className={`rounded-xl px-3.5 py-2 text-xs font-semibold ${
                sub === key ? 'bg-white text-indigo-700 shadow-sm' : 'text-gray-500 hover:text-gray-700'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div role="alert" className="mx-4 mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800">
          {error}
        </div>
      )}

      {loading && items.length === 0 ? (
        <div className="flex items-center justify-center gap-2 px-6 py-14 text-sm text-gray-500">
          <Loader2 className="h-4 w-4 animate-spin" /> Carregando…
        </div>
      ) : items.length === 0 ? (
        <div className="flex flex-col items-center gap-2 px-6 py-14 text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
            <Landmark className="h-6 w-6" />
          </span>
          <p className="text-sm font-bold text-gray-900">
            {sub === 'open' ? 'Nenhum caixa em aberto' : 'Nenhum caixa fechado'}
          </p>
          <p className="max-w-sm text-xs text-gray-500">
            {sub === 'open'
              ? canWrite
                ? 'Use "Abrir caixa" para começar o controle do dinheiro da gaveta.'
                : 'Quando um administrador abrir um caixa, ele aparece aqui.'
              : 'Os caixas aparecem aqui depois do fechamento.'}
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="bg-gray-50 text-xs font-semibold uppercase tracking-wide text-gray-500">
              <tr>
                <th className="px-4 py-3">Conta</th>
                <th className="px-4 py-3">{sub === 'open' ? 'Abertura' : 'Fechamento'}</th>
                <th className="px-4 py-3">Aberto por</th>
                <th className="px-4 py-3 text-right">Saldo inicial</th>
                <th className="px-4 py-3 text-right">{sub === 'open' ? 'Saldo atual' : 'Contado'}</th>
                {sub === 'closed' && <th className="px-4 py-3">Diferença</th>}
                <th className="px-4 py-3 text-right">Ver caixa</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {items.map((r) => {
                const diff = r.difference_cents !== null ? describeCashDifference(r.difference_cents) : null;
                const when = sub === 'closed' && r.closed_at ? r.closed_at : r.opened_at;
                return (
                  <tr key={r.id} className="text-gray-900">
                    <td className="px-4 py-3 font-semibold">{r.account}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-xs tabular-nums">{formatDateTimeBr(when, zone)}</td>
                    <td className="px-4 py-3 text-xs">{r.opened_by_name ?? '—'}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-right tabular-nums">{formatBRL(r.initial_cents)}</td>
                    <td
                      className={`whitespace-nowrap px-4 py-3 text-right font-semibold tabular-nums ${
                        sub === 'open' && r.balance_cents < 0 ? 'text-red-700' : ''
                      }`}
                    >
                      {formatBRL(sub === 'open' ? r.balance_cents : r.counted_cents ?? r.balance_cents)}
                    </td>
                    {sub === 'closed' && (
                      <td className="px-4 py-3">
                        {diff && (
                          <span
                            className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${CASH_DIFFERENCE_BADGE[diff.tone]}`}
                          >
                            {diff.label}
                          </span>
                        )}
                      </td>
                    )}
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => setSelectedId(r.id)}
                        className="rounded-xl border border-gray-200 bg-white px-3 py-1.5 text-xs font-semibold text-gray-700 hover:bg-gray-50"
                      >
                        Ver caixa
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {selectedId && (
        <CashRegisterDrawer
          key={selectedId}
          token={token}
          companyId={companyId}
          registerId={selectedId}
          canWrite={canWrite}
          zone={zone}
          onClose={() => setSelectedId(null)}
          onChanged={onChanged}
        />
      )}
    </div>
  );
}
