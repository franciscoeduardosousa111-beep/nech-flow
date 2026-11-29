import React from 'react';
import { Scale } from 'lucide-react';
import type { FinancialEntry } from '../../types';
import { PAYMENT_METHOD_LABEL, formatBRL, summarizeByMethod } from '../../lib/financeFormat';

/** Conferência de transações: só o que foi pago, agrupado por meio de pagamento. */
export function TransactionsTab({ items }: { items: FinancialEntry[] }) {
  const { rows, total } = summarizeByMethod(items);

  if (rows.length === 0) {
    return (
      <div className="flex flex-col items-center gap-2 px-6 py-14 text-center">
        <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
          <Scale className="h-6 w-6" />
        </span>
        <p className="text-sm font-bold text-gray-900">Nenhum pagamento neste mês</p>
        <p className="max-w-sm text-xs text-gray-500">
          A conferência considera só lançamentos marcados como pagos. Previstos e cancelados ficam de fora.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5 p-6">
      <div>
        <h3 className="font-display text-lg font-bold text-gray-900">Conferência de transações</h3>
        <p className="text-xs text-gray-500">Receitas pagas menos despesas pagas no mês, por meio de pagamento.</p>
      </div>

      <div className="grid gap-3 sm:grid-cols-[1fr_auto_1fr_auto_1fr] sm:items-center">
        <Figure label="Receitas" value={total.income} tone="text-emerald-700" />
        <span className="hidden text-center text-xl font-bold text-gray-400 sm:block">−</span>
        <Figure label="Despesas" value={total.expense} tone="text-red-700" />
        <span className="hidden text-center text-xl font-bold text-gray-400 sm:block">=</span>
        <Figure label="Saldo" value={total.balance} tone={total.balance < 0 ? 'text-red-700' : 'text-gray-900'} />
      </div>

      <div className="overflow-x-auto rounded-2xl border border-gray-200">
        <table className="w-full min-w-[520px] text-left text-sm">
          <thead className="bg-gray-50 text-xs font-semibold uppercase tracking-wide text-gray-500">
            <tr>
              <th className="px-4 py-3">Meio de pagamento</th>
              <th className="px-4 py-3 text-right">Receitas</th>
              <th className="px-4 py-3 text-right">Despesas</th>
              <th className="px-4 py-3 text-right">Saldo</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100 tabular-nums">
            {rows.map((r) => (
              <tr key={r.method ?? 'none'}>
                <td className="px-4 py-3 font-semibold text-gray-900">
                  {r.method ? PAYMENT_METHOD_LABEL[r.method] : 'Meio não informado'}
                </td>
                <td className="px-4 py-3 text-right text-emerald-700">{formatBRL(r.income)}</td>
                <td className="px-4 py-3 text-right text-red-700">{formatBRL(r.expense)}</td>
                <td className={`px-4 py-3 text-right font-semibold ${r.balance < 0 ? 'text-red-700' : 'text-gray-900'}`}>
                  {formatBRL(r.balance)}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot className="bg-gray-50 font-bold text-gray-900 tabular-nums">
            <tr>
              <td className="px-4 py-3">Total</td>
              <td className="px-4 py-3 text-right">{formatBRL(total.income)}</td>
              <td className="px-4 py-3 text-right">{formatBRL(total.expense)}</td>
              <td className="px-4 py-3 text-right">{formatBRL(total.balance)}</td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
}

function Figure({ label, value, tone }: { label: string; value: number; tone: string }) {
  return (
    <div className="rounded-2xl border border-gray-200 bg-white px-4 py-3 text-center">
      <p className="text-xs font-medium text-gray-500">{label}</p>
      <p className={`font-display text-2xl font-medium tabular-nums ${tone}`}>{formatBRL(value)}</p>
    </div>
  );
}
