import React from 'react';
import { Check, Loader2, Lock, Pencil, Wallet, X } from 'lucide-react';
import type { FinancialEntry } from '../../types';
import { formatDateBr } from '../../lib/zonedTime';
import {
  FINANCIAL_STATUS_META,
  KIND_LABEL,
  PAYMENT_METHOD_LABEL,
  formatBRL,
  referenceDate,
} from '../../lib/financeFormat';

type Props = {
  items: FinancialEntry[];
  hasAnyInPeriod: boolean;
  canWrite: boolean;
  busyId: string | null;
  /** Caixas já fechados: os lançamentos ligados a eles não podem ser editados nem cancelados. */
  closedRegisterIds: ReadonlySet<string>;
  onPay: (entry: FinancialEntry) => void;
  onCancelEntry: (entry: FinancialEntry) => void;
  onEdit: (entry: FinancialEntry) => void;
};

export function CashFlowTable({
  items,
  hasAnyInPeriod,
  canWrite,
  busyId,
  closedRegisterIds,
  onPay,
  onCancelEntry,
  onEdit,
}: Props) {
  if (items.length === 0) {
    return (
      <div className="flex flex-col items-center gap-2 px-6 py-14 text-center">
        <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
          <Wallet className="h-6 w-6" />
        </span>
        <p className="text-sm font-bold text-gray-900">
          {hasAnyInPeriod ? 'Nenhum lançamento com esses filtros' : 'Nenhum lançamento neste mês'}
        </p>
        <p className="max-w-sm text-xs text-gray-500">
          {hasAnyInPeriod
            ? 'Mude o tipo, a situação ou a busca para ver os outros lançamentos do mês.'
            : canWrite
              ? 'Use "Novo recebimento" ou "Nova despesa" para registrar o primeiro lançamento.'
              : 'Quando um administrador registrar receitas e despesas, elas aparecem aqui.'}
        </p>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[760px] text-left text-sm">
        <thead className="bg-gray-50 text-xs font-semibold uppercase tracking-wide text-gray-500">
          <tr>
            <th className="px-4 py-3">Data</th>
            <th className="px-4 py-3">Descrição</th>
            <th className="px-4 py-3">Meio</th>
            <th className="px-4 py-3">Situação</th>
            <th className="px-4 py-3 text-right">Valor</th>
            {canWrite && <th className="px-4 py-3 text-right">Ações</th>}
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100">
          {items.map((e) => {
            const meta = FINANCIAL_STATUS_META[e.status];
            const income = e.kind === 'income';
            const cancelled = e.status === 'cancelled';
            const busy = busyId === e.id;
            const frozen = e.cash_register_id !== null && closedRegisterIds.has(e.cash_register_id);
            return (
              <tr key={e.id} className={cancelled ? 'text-gray-400' : 'text-gray-900'}>
                <td className="whitespace-nowrap px-4 py-3 tabular-nums">{formatDateBr(referenceDate(e))}</td>
                <td className="px-4 py-3">
                  <p className={`font-semibold ${cancelled ? 'line-through' : ''}`}>{e.description}</p>
                  <p className="text-xs text-gray-500">
                    {KIND_LABEL[e.kind]}
                    {e.category ? ` · ${e.category}` : ''}
                    {e.customer ? ` · ${e.customer.name}` : ''}
                  </p>
                  {frozen && (
                    <p className="mt-1 text-[11px] text-gray-500">
                      Este lançamento faz parte de um caixa fechado. Para corrigir, registre um novo lançamento.
                    </p>
                  )}
                </td>
                <td className="px-4 py-3 text-xs">{e.payment_method ? PAYMENT_METHOD_LABEL[e.payment_method] : '—'}</td>
                <td className="px-4 py-3">
                  <span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${meta.badge}`}>{meta.label}</span>
                  {e.status === 'planned' && (
                    <p className="mt-1 text-[11px] text-gray-500">vence {formatDateBr(e.due_date)}</p>
                  )}
                </td>
                <td
                  className={`whitespace-nowrap px-4 py-3 text-right font-semibold tabular-nums ${
                    cancelled ? 'line-through' : income ? 'text-emerald-700' : 'text-red-700'
                  }`}
                >
                  {income ? '+' : '−'} {formatBRL(e.amount_cents)}
                </td>
                {canWrite && (
                  <td className="whitespace-nowrap px-4 py-3 text-right">
                    {busy ? (
                      <Loader2 className="ml-auto h-4 w-4 animate-spin text-gray-400" />
                    ) : frozen ? (
                      <span
                        title="Caixa fechado: não é possível editar nem cancelar"
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-gray-500"
                      >
                        <Lock className="h-3.5 w-3.5" /> Caixa fechado
                      </span>
                    ) : (
                      <div className="flex justify-end gap-1">
                        {e.status === 'planned' && (
                          <button
                            type="button"
                            title="Marcar como pago hoje"
                            onClick={() => onPay(e)}
                            className="rounded-lg p-2 text-emerald-700 hover:bg-emerald-50"
                          >
                            <Check className="h-4 w-4" />
                            <span className="sr-only">Marcar como pago</span>
                          </button>
                        )}
                        <button
                          type="button"
                          title="Editar"
                          onClick={() => onEdit(e)}
                          className="rounded-lg p-2 text-gray-600 hover:bg-gray-100"
                        >
                          <Pencil className="h-4 w-4" />
                          <span className="sr-only">Editar</span>
                        </button>
                        {!cancelled && (
                          <button
                            type="button"
                            title="Cancelar lançamento"
                            onClick={() => onCancelEntry(e)}
                            className="rounded-lg p-2 text-red-600 hover:bg-red-50"
                          >
                            <X className="h-4 w-4" />
                            <span className="sr-only">Cancelar lançamento</span>
                          </button>
                        )}
                      </div>
                    )}
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
