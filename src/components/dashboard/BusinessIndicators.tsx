import React, { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, CircleDollarSign, Wallet } from 'lucide-react';
import { StatCard } from '../ui/StatCard';
import {
  attendancePercent,
  averageTicketCents,
  firstOfMonthStr,
  overduePercent,
  percentChange,
  type BusinessIndicatorsResult,
} from '../../lib/businessIndicators';
import { formatBRL, formatMonthLabel, shiftMonth } from '../../lib/financeFormat';

// Indicadores REAIS do negócio (empresa logada). Só leitura: nada aqui altera dados.
// Sem número de exemplo. Em erro ou carregando, os gráficos somem (nunca mostram zero no lugar de erro).

const cardClass = 'rounded-3xl border border-gray-200 bg-white p-6 shadow-sm';
const SHORT_MONTH = new Intl.DateTimeFormat('pt-BR', { month: 'short', timeZone: 'UTC' });

function shortMonth(first: string): string {
  const [y, m] = first.split('-').map(Number);
  return SHORT_MONTH.format(new Date(Date.UTC(y, m - 1, 1))).replace('.', '');
}

async function fetchBusinessIndicators(
  token: string,
  companyId: string,
  month: string | null
): Promise<BusinessIndicatorsResult> {
  const qs = month ? `?month=${encodeURIComponent(month.slice(0, 7))}` : '';
  const res = await fetch(`/api/companies/${encodeURIComponent(companyId)}/indicators/business${qs}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((data as any)?.error || 'Não foi possível carregar os indicadores do negócio.');
  return data as BusinessIndicatorsResult;
}

function barHeight(value: number, max: number): string {
  if (value <= 0 || max <= 0) return '0%';
  return `${Math.max(3, Math.round((value / max) * 100))}%`;
}

function CardTitle({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <div>
      <h3 className="font-display text-base font-semibold text-gray-900">{title}</h3>
      {subtitle && <p className="mt-0.5 text-xs text-gray-500">{subtitle}</p>}
    </div>
  );
}

function HorizontalBars({
  rows,
  format,
}: {
  rows: Array<{ label: string; value: number; shown?: string }>;
  format: (value: number) => string;
}) {
  const max = Math.max(0, ...rows.map((r) => r.value));
  return (
    <ul className="space-y-2.5">
      {rows.map((row) => (
        <li key={row.label}>
          <div className="mb-1 flex items-center justify-between gap-2 text-xs text-gray-600">
            <span className="min-w-0 truncate">{row.label}</span>
            <span className="shrink-0 font-semibold tabular-nums text-gray-900">{row.shown ?? format(row.value)}</span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-gray-100">
            <div className="h-full rounded-full bg-indigo-600" style={{ width: barHeight(row.value, max) }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

export function BusinessIndicators({ token, companyId }: { token: string; companyId: string }) {
  const [month, setMonth] = useState<string | null>(null);
  const [data, setData] = useState<BusinessIndicatorsResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const requestId = useRef(0);

  const load = (target: string | null) => {
    const id = requestId.current + 1;
    requestId.current = id;
    setLoading(true);
    setError(null);
    fetchBusinessIndicators(token, companyId, target)
      .then((result) => {
        if (requestId.current !== id) return;
        setData(result);
      })
      .catch((err: unknown) => {
        if (requestId.current !== id) return;
        setData(null);
        setError(err instanceof Error ? err.message : 'Não foi possível carregar os indicadores do negócio.');
      })
      .finally(() => {
        if (requestId.current === id) setLoading(false);
      });
  };

  useEffect(() => {
    load(month);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, companyId, month]);

  const current = data ? data.months[data.months.length - 1] : null;
  const previous = data && data.months.length >= 2 ? data.months[data.months.length - 2] : null;
  const canGoNext = data ? data.month < firstOfMonthStr(data.today) : false;

  return (
    <section className="space-y-4" aria-label="Indicadores do negócio">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="font-display text-lg font-semibold text-gray-900">Financeiro, agenda e clientes</h2>
          <p className="mt-0.5 text-xs text-gray-500">
            Dados reais da empresa. Receitas e despesas contam pelo dia do pagamento.
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={!data || loading}
            onClick={() => data && setMonth(shiftMonth(data.month, -1))}
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-gray-200 bg-white text-gray-600 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-40"
            aria-label="Mês anterior"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="min-w-[9.5rem] text-center text-xs font-semibold capitalize text-gray-700">
            {data ? formatMonthLabel(data.month) : 'Carregando...'}
          </span>
          <button
            type="button"
            disabled={!data || loading || !canGoNext}
            onClick={() => data && setMonth(shiftMonth(data.month, 1))}
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-gray-200 bg-white text-gray-600 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-40"
            aria-label="Próximo mês"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {error && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => load(month)}
            className="cursor-pointer rounded-lg border border-red-300 bg-white px-3 py-1 font-semibold text-red-800 hover:bg-red-100"
          >
            Tentar de novo
          </button>
        </div>
      )}

      {loading && !data && !error && <p className="text-xs text-gray-500">Carregando indicadores...</p>}

      {data && current && (
        <div className={loading ? 'space-y-4 opacity-60 transition-opacity' : 'space-y-4'}>
          {(data.truncated.finance || data.truncated.customers) && (
            <div role="status" className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
              Há mais registros do que o limite de leitura. Os totais abaixo podem estar incompletos
              {data.truncated.finance ? ' (financeiro)' : ''}
              {data.truncated.customers ? ' (clientes por idade)' : ''}.
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <StatCard
              label="Débitos em atraso"
              value={formatBRL(data.openIncome.overdueCents)}
              note={
                data.openIncome.overdueCount === 1
                  ? '1 pagamento vencido'
                  : `${data.openIncome.overdueCount} pagamentos vencidos`
              }
              icon={<CircleDollarSign className="h-[18px] w-[18px]" />}
              tone="danger"
            />
            <StatCard
              label="A receber (em aberto)"
              value={formatBRL(data.openIncome.openCents)}
              note={
                data.openIncome.openCount === 1
                  ? '1 receita prevista, de qualquer data'
                  : `${data.openIncome.openCount} receitas previstas, de qualquer data`
              }
              icon={<Wallet className="h-[18px] w-[18px]" />}
              tone="warning"
            />
          </div>

          <div className={`${cardClass} space-y-5`}>
            <CardTitle title="Financeiro do mês" subtitle="Uma visão de tudo que entra e sai." />
            <div className="grid grid-cols-3 divide-x divide-gray-200 border-b border-gray-200 pb-5">
              <div className="min-w-0 pr-3">
                <p className="flex items-center gap-1.5 text-[11px] text-gray-500">
                  <span className="h-2 w-2 rounded-full bg-indigo-600" />
                  Receitas
                </p>
                <p className="mt-2 font-display text-xl font-medium tabular-nums text-gray-900 [overflow-wrap:anywhere]">
                  {formatBRL(current.incomeCents)}
                </p>
                <TrendNote value={previous ? percentChange(current.incomeCents, previous.incomeCents) : null} />
              </div>
              <div className="min-w-0 px-3">
                <p className="flex items-center gap-1.5 text-[11px] text-gray-500">
                  <span className="h-2 w-2 rounded-full bg-violet-300" />
                  Despesas
                </p>
                <p className="mt-2 font-display text-xl font-medium tabular-nums text-gray-900 [overflow-wrap:anywhere]">
                  {formatBRL(current.expenseCents)}
                </p>
                <TrendNote value={previous ? percentChange(current.expenseCents, previous.expenseCents) : null} />
              </div>
              <div className="min-w-0 pl-3">
                <p className="text-[11px] text-gray-500">Saldo do mês</p>
                <p
                  className={`mt-2 font-display text-xl font-medium tabular-nums [overflow-wrap:anywhere] ${
                    current.incomeCents - current.expenseCents < 0 ? 'text-red-700' : 'text-emerald-700'
                  }`}
                >
                  {formatBRL(current.incomeCents - current.expenseCents)}
                </p>
              </div>
            </div>
            <div>
              <p className="mb-3 text-[11px] text-gray-500">Movimentação diária</p>
              {data.daily.every((d) => d.incomeCents === 0 && d.expenseCents === 0) ? (
                <p className="py-6 text-center text-xs text-gray-500">Nenhum lançamento pago neste mês.</p>
              ) : (
                <DailyBars daily={data.daily} />
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div className={`${cardClass} space-y-4`}>
              <CardTitle title="Receitas x despesas" subtitle={`Últimos ${data.months.length} meses, pelo dia do pagamento`} />
              <MonthBars months={data.months} />
            </div>

            <div className={`${cardClass} space-y-4`}>
              <CardTitle title="Ticket médio" subtitle="Receita recebida ÷ número de recebimentos no mês" />
              <HorizontalBars
                rows={data.months.map((m) => {
                  const ticket = averageTicketCents(m);
                  return { label: shortMonth(m.month), value: ticket ?? 0, shown: ticket === null ? '—' : formatBRL(ticket) };
                })}
                format={formatBRL}
              />
            </div>

            <div className={`${cardClass} space-y-4`}>
              <CardTitle title="Despesas por categoria" subtitle="Despesas pagas no mês" />
              {data.expenseCategories.length === 0 ? (
                <p className="py-4 text-center text-xs text-gray-500">Nenhuma despesa paga neste mês.</p>
              ) : (
                <HorizontalBars
                  rows={data.expenseCategories.map((c) => ({ label: c.label, value: c.cents }))}
                  format={formatBRL}
                />
              )}
            </div>

            <div className={`${cardClass} space-y-4`}>
              <CardTitle title="Inadimplência" subtitle="Receitas que vencem no mês e já estão vencidas sem pagamento" />
              <Delinquency totalCents={data.dueInMonth.totalCents} overdueCents={data.dueInMonth.overdueCents} />
            </div>

            <div className={`${cardClass} space-y-4`}>
              <CardTitle title="Comparecimento" subtitle="Atendimentos do mês: realizados, faltas e cancelados" />
              <AttendanceCard attendance={data.attendance} />
            </div>

            <div className={`${cardClass} space-y-4`}>
              <CardTitle title="Clientes por idade" subtitle="Clientes ativos com data de nascimento informada" />
              {data.customersTotal === 0 ? (
                <p className="py-4 text-center text-xs text-gray-500">Nenhum cliente ativo cadastrado.</p>
              ) : (
                <HorizontalBars
                  rows={data.ageBands.map((b) => ({ label: b.label, value: b.count }))}
                  format={(n) => String(n)}
                />
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

function TrendNote({ value }: { value: number | null }) {
  if (value === null) return <p className="mt-1 text-[11px] text-gray-400">Sem mês anterior para comparar</p>;
  const arrow = value > 0 ? '↗' : value < 0 ? '↘' : '→';
  return (
    <p className="mt-1 text-[11px] text-gray-500">
      {arrow} {Math.abs(value)}% vs. mês anterior
    </p>
  );
}

function DailyBars({ daily }: { daily: BusinessIndicatorsResult['daily'] }) {
  const max = Math.max(...daily.map((d) => Math.max(d.incomeCents, d.expenseCents)));
  return (
    <div>
      <div
        className="flex h-36 items-end gap-px"
        role="img"
        aria-label="Gráfico da movimentação diária de receitas e despesas pagas"
      >
        {daily.map((d) => (
          <div
            key={d.day}
            className="flex h-full flex-1 items-end justify-center gap-px"
            title={`Dia ${d.day}: receitas ${formatBRL(d.incomeCents)}, despesas ${formatBRL(d.expenseCents)}`}
          >
            <span className="w-full max-w-[8px] rounded-t bg-indigo-600" style={{ height: barHeight(d.incomeCents, max) }} />
            <span className="w-full max-w-[8px] rounded-t bg-violet-300" style={{ height: barHeight(d.expenseCents, max) }} />
          </div>
        ))}
      </div>
      <div className="mt-1 flex justify-between text-[10px] text-gray-400">
        <span>dia 1</span>
        <span>dia {daily.length}</span>
      </div>
    </div>
  );
}

function MonthBars({ months }: { months: BusinessIndicatorsResult['months'] }) {
  const max = Math.max(...months.map((m) => Math.max(m.incomeCents, m.expenseCents)));
  return (
    <div>
      <div className="flex h-40 items-end gap-2" role="img" aria-label="Gráfico de receitas e despesas por mês">
        {months.map((m) => (
          <div
            key={m.month}
            className="flex h-full flex-1 items-end justify-center gap-1"
            title={`${shortMonth(m.month)}: receitas ${formatBRL(m.incomeCents)}, despesas ${formatBRL(m.expenseCents)}`}
          >
            <span className="w-full max-w-[14px] rounded-t bg-indigo-600" style={{ height: barHeight(m.incomeCents, max) }} />
            <span className="w-full max-w-[14px] rounded-t bg-violet-300" style={{ height: barHeight(m.expenseCents, max) }} />
          </div>
        ))}
      </div>
      <div className="mt-1 flex gap-2 text-center text-[10px] capitalize text-gray-500">
        {months.map((m) => (
          <span key={m.month} className="flex-1">
            {shortMonth(m.month)}
          </span>
        ))}
      </div>
      <div className="mt-3 flex items-center gap-4 text-[11px] text-gray-500">
        <span className="flex items-center gap-1.5">
          <i className="h-2 w-2 rounded-full bg-indigo-600" />
          Receitas
        </span>
        <span className="flex items-center gap-1.5">
          <i className="h-2 w-2 rounded-full bg-violet-300" />
          Despesas
        </span>
      </div>
    </div>
  );
}

function Delinquency({ totalCents, overdueCents }: { totalCents: number; overdueCents: number }) {
  const percent = overduePercent(totalCents, overdueCents);
  if (percent === null) {
    return <p className="py-4 text-center text-xs text-gray-500">Nenhuma receita com vencimento neste mês.</p>;
  }
  return (
    <div className="space-y-3">
      <p className="font-display text-3xl font-medium tabular-nums text-gray-900">
        {percent}% <small className="text-sm text-gray-500">em atraso</small>
      </p>
      <div className="h-2.5 w-full overflow-hidden rounded-full bg-gray-100">
        <div className="h-full rounded-full bg-red-500" style={{ width: `${Math.min(100, percent)}%` }} />
      </div>
      <p className="text-xs text-gray-500">
        {formatBRL(overdueCents)} vencidos de {formatBRL(totalCents)} que vencem no mês.
      </p>
    </div>
  );
}

function AttendanceCard({ attendance }: { attendance: BusinessIndicatorsResult['attendance'] }) {
  const percent = attendancePercent(attendance);
  const closed = attendance.completed + attendance.noShow + attendance.cancelled;
  if (closed === 0 && attendance.awaiting === 0) {
    return <p className="py-4 text-center text-xs text-gray-500">Nenhum atendimento encerrado neste mês.</p>;
  }
  return (
    <div className="space-y-3">
      <p className="font-display text-3xl font-medium tabular-nums text-gray-900">
        {percent === null ? '—' : `${percent}%`} <small className="text-sm text-gray-500">realizados</small>
      </p>
      <HorizontalBars
        rows={[
          { label: 'Realizados', value: attendance.completed },
          { label: 'Faltas', value: attendance.noShow },
          { label: 'Cancelados', value: attendance.cancelled },
        ]}
        format={(n) => String(n)}
      />
      {attendance.awaiting > 0 && (
        <p className="text-xs text-amber-800">
          {attendance.awaiting === 1
            ? '1 atendimento já passou do horário e ainda não foi marcado como realizado ou falta.'
            : `${attendance.awaiting} atendimentos já passaram do horário e ainda não foram marcados como realizados ou falta.`}
        </p>
      )}
    </div>
  );
}
