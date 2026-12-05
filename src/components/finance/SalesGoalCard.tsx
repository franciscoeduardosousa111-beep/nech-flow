import React, { useEffect, useState } from 'react';
import { CheckCircle2, Loader2, Target } from 'lucide-react';
import { centsToInput, formatBRL, formatMonthLabel, parseMoneyToCents } from '../../lib/financeFormat';
import { describeGoalStatus } from '../../lib/salesGoalFormat';
import type { SalesGoalProgress } from '../../types';
import { Button } from '../ui/custom/Button';
import { Card } from '../ui/custom/Card';
import { Input } from '../ui/custom/Input';
import { fetchSalesGoal, saveSalesGoalRequest } from './salesGoalApi';

interface SalesGoalCardProps {
  token: string;
  companyId: string;
  /** Primeiro dia do mês mostrado no Financeiro (AAAA-MM-01). */
  month: string;
  canWrite: boolean;
  /** Muda quando um lançamento é salvo, para recalcular o realizado. */
  reloadKey: number;
}

export function SalesGoalCard({ token, companyId, month, canWrite, reloadKey }: SalesGoalCardProps) {
  const [data, setData] = useState<SalesGoalProgress | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [input, setInput] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    fetchSalesGoal(token, companyId, month)
      .then((result) => !cancelled && setData(result))
      .catch((err: any) => {
        if (cancelled) return;
        setData(null);
        setError(err?.message || 'Não foi possível carregar a meta de vendas.');
      })
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [token, companyId, month, reloadKey]);

  // Trocar de mês fecha o campo de edição.
  useEffect(() => {
    setEditing(false);
    setFormError(null);
  }, [month]);

  const status = data ? describeGoalStatus(data.target_cents, data.paid_cents) : null;
  const monthLabel = formatMonthLabel(month);

  const startEdit = () => {
    setInput(data?.target_cents ? centsToInput(data.target_cents) : '');
    setFormError(null);
    setEditing(true);
  };

  const save = async () => {
    const cents = parseMoneyToCents(input);
    if (cents === null) {
      setFormError('Informe um valor maior que zero, como 20.000,00.');
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      const result = await saveSalesGoalRequest(token, companyId, { month, target_cents: cents });
      setData(result);
      setEditing(false);
    } catch (err: any) {
      setFormError(err?.message || 'Não foi possível salvar a meta.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card className="!p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-100 text-indigo-700">
            <Target className="h-4 w-4" />
          </span>
          <div>
            <p className="text-xs font-medium text-gray-500">Meta de vendas</p>
            <p className="text-sm font-semibold capitalize text-gray-900">{monthLabel}</p>
          </div>
        </div>
        {canWrite && !editing && data && (
          <Button onClick={startEdit}>{data.target_cents === null ? 'Definir meta' : 'Alterar meta'}</Button>
        )}
      </div>

      {error && (
        <div role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800">
          {error}
        </div>
      )}

      {loading && !data && (
        <div className="mt-4 flex items-center gap-2 text-sm text-gray-500">
          <Loader2 className="h-4 w-4 animate-spin" /> Carregando…
        </div>
      )}

      {editing && (
        <div className="mt-4 space-y-3">
          <div className="flex flex-wrap items-end gap-2">
            <div className="w-48">
              <Input
                id="sales-goal-input"
                label={`Meta de ${monthLabel} (R$)`}
                inputMode="decimal"
                placeholder="20.000,00"
                value={input}
                maxLength={20}
                autoFocus
                onChange={(e) => setInput(e.target.value)}
              />
            </div>
            <Button variant="primary" disabled={saving} isLoading={saving} onClick={() => void save()}>
              Salvar
            </Button>
            <Button disabled={saving} onClick={() => setEditing(false)}>
              Cancelar
            </Button>
          </div>
          {formError && (
            <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800">
              {formError}
            </div>
          )}
        </div>
      )}

      {data && !editing && (
        <div className="mt-4 space-y-3">
          {status ? (
            <>
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className="text-2xl font-bold text-gray-900">
                  {formatBRL(data.paid_cents)}
                  <span className="ml-2 text-sm font-medium text-gray-500">de {formatBRL(data.target_cents ?? 0)}</span>
                </p>
                <p className={`text-sm font-semibold ${status.reached ? 'text-emerald-700' : 'text-indigo-700'}`}>
                  {status.percent}%
                </p>
              </div>
              <div
                role="progressbar"
                aria-label="Progresso da meta de vendas"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={status.barPercent}
                className="h-3 w-full overflow-hidden rounded-full bg-gray-100"
              >
                <div
                  className={`h-full rounded-full ${status.reached ? 'bg-emerald-500' : 'bg-indigo-500'}`}
                  style={{ width: `${status.barPercent}%` }}
                />
              </div>
              {status.reached ? (
                <p className="inline-flex items-center gap-1.5 text-sm font-medium text-emerald-700">
                  <CheckCircle2 className="h-4 w-4" />
                  Meta batida
                  {status.overCents > 0 ? `, ${formatBRL(status.overCents)} acima.` : '.'}
                </p>
              ) : (
                <p className="text-sm text-gray-600">Faltam {formatBRL(status.remainingCents)} para a meta.</p>
              )}
            </>
          ) : (
            <p className="text-sm text-gray-600">
              {canWrite
                ? 'Nenhuma meta definida para este mês. Use o botão acima para definir.'
                : 'Nenhuma meta definida para este mês. Só administradores definem a meta.'}
            </p>
          )}
          <p className="text-[11px] text-gray-500">
            Conta só receitas já pagas no mês. A receita ainda prevista ({formatBRL(data.planned_cents)}) não entra na barra.
          </p>
        </div>
      )}
    </Card>
  );
}
