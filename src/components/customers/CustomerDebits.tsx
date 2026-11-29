import React, { useEffect, useMemo, useState } from 'react';
import { Link } from '@tanstack/react-router';
import { Loader2, Wallet } from 'lucide-react';
import { useSession } from '../../app/SessionProvider';
import { formatBRL, isDebtOverdue, summarizeDebits } from '../../lib/financeFormat';
import { DEFAULT_TIME_ZONE, formatDateBr, safeTimeZone, todayInZone } from '../../lib/zonedTime';
import type { CustomerDebitsResult } from '../../types';
import { fetchCompanyTimeZone } from '../agenda/appointmentsApi';
import { fetchCustomerDebits } from '../finance/financeApi';

type State = { result: CustomerDebitsResult; today: string };

/**
 * Aba Débitos da ficha: receitas ainda previstas (não pagas) deste cliente, de qualquer data.
 * Só leitura. Quitar, editar ou cancelar continua sendo no Financeiro; nada é excluído.
 */
export function CustomerDebitsTab({ customerId }: { customerId: string }) {
  const { authAccessToken, activeCompanyId, isAuthenticatedWorkspace } = useSession();
  const [state, setState] = useState<State | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isAuthenticatedWorkspace || !authAccessToken || !activeCompanyId) {
      setState(null);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);
    setState(null);

    (async () => {
      let tz = DEFAULT_TIME_ZONE;
      try {
        tz = safeTimeZone(await fetchCompanyTimeZone(authAccessToken, activeCompanyId));
      } catch {
        // Sem o fuso da empresa, usa o horário de Brasília.
      }
      const result = await fetchCustomerDebits(authAccessToken, activeCompanyId, customerId);
      return { result, today: todayInZone(tz) };
    })()
      .then((next) => {
        if (!cancelled) setState(next);
      })
      .catch((err: any) => {
        if (!cancelled) setError(err?.message || 'Não foi possível carregar os débitos.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isAuthenticatedWorkspace, authAccessToken, activeCompanyId, customerId]);

  const totals = useMemo(() => (state ? summarizeDebits(state.result.items, state.today) : null), [state]);

  if (loading) {
    return (
      <div className="flex items-center gap-2 text-xs text-gray-500">
        <Loader2 className="h-4 w-4 animate-spin" /> Carregando débitos…
      </div>
    );
  }
  if (error) {
    return (
      <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
        {error}
      </div>
    );
  }
  if (!state || !totals) return null;

  if (state.result.items.length === 0) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-3xl border border-gray-200 bg-white px-5 py-12 text-center shadow-sm">
        <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
          <Wallet className="h-6 w-6" />
        </span>
        <p className="text-sm font-semibold text-gray-800">Nenhum débito em aberto</p>
        <p className="max-w-sm text-xs text-gray-500">
          Aparecem aqui as receitas previstas, ainda não pagas, lançadas no Financeiro para este cadastro.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-2xl border border-gray-200 bg-white px-5 py-4 shadow-sm">
          <p className="text-xs font-medium text-gray-500">Total em aberto</p>
          <p className="text-2xl font-bold text-gray-900">{formatBRL(totals.openCents)}</p>
          <p className="text-[11px] text-gray-500">{totals.openCount} lançamento(s)</p>
        </div>
        <div
          className={`rounded-2xl border px-5 py-4 shadow-sm ${
            totals.overdueCount > 0 ? 'border-red-200 bg-red-50' : 'border-gray-200 bg-white'
          }`}
        >
          <p className="text-xs font-medium text-gray-500">Vencido</p>
          <p className={`text-2xl font-bold ${totals.overdueCount > 0 ? 'text-red-700' : 'text-gray-900'}`}>
            {formatBRL(totals.overdueCents)}
          </p>
          <p className="text-[11px] text-gray-500">{totals.overdueCount} lançamento(s)</p>
        </div>
      </div>

      <div className="overflow-hidden rounded-3xl border border-gray-200 bg-white shadow-sm">
        <h3 className="border-b border-gray-100 bg-gray-50 px-5 py-3 text-xs font-semibold uppercase tracking-wide text-gray-500">
          Em aberto
        </h3>
        <ul className="divide-y divide-gray-100">
          {state.result.items.map((entry) => {
            const overdue = isDebtOverdue(entry, state.today);
            return (
              <li key={entry.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-gray-900">{entry.description}</p>
                  <p className="text-xs text-gray-500">Vence em {formatDateBr(entry.due_date)}</p>
                </div>
                <div className="flex items-center gap-3">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                      overdue ? 'bg-red-100 text-red-800' : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {overdue ? 'Vencido' : 'A vencer'}
                  </span>
                  <span className="text-sm font-bold text-gray-900">{formatBRL(entry.amount_cents)}</span>
                  <Link to={'/financeiro' as never} className="text-xs font-semibold text-indigo-600 hover:underline">
                    Ver no financeiro
                  </Link>
                </div>
              </li>
            );
          })}
        </ul>
      </div>

      {state.result.truncated && (
        <p className="text-[11px] text-amber-700">
          Há mais débitos do que a lista comporta; os totais acima estão incompletos. Veja o restante no Financeiro.
        </p>
      )}
    </div>
  );
}
