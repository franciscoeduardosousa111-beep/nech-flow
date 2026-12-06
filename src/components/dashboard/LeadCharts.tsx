import React from 'react';
import { Card } from '../ui/custom/Card';
import { EmptyState } from '../ui/custom/EmptyState';
import type { LeadItem } from '../../types';
import {
  LEAD_CHART_DAYS,
  barPercent,
  dateToDayString,
  leadsByStatus,
  leadsByTemperature,
  leadsPerDay,
  type LeadCountRow,
} from '../../lib/leadCharts';

// Gráficos dos leads (Indicadores). Só conta os leads que a empresa realmente tem.
// Sem número de exemplo: sem lead, aparece um aviso em vez de gráfico.

function CardTitle({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <div>
      <h3 className="font-display text-base font-semibold text-gray-900">{title}</h3>
      {subtitle && <p className="mt-0.5 text-xs text-gray-500">{subtitle}</p>}
    </div>
  );
}

function CountBars({ rows }: { rows: LeadCountRow[] }) {
  const max = Math.max(0, ...rows.map((r) => r.count));
  return (
    <ul className="space-y-2.5">
      {rows.map((row) => (
        <li key={row.key}>
          <div className="mb-1 flex items-center justify-between gap-2 text-xs text-gray-600">
            <span className="min-w-0 truncate">{row.label}</span>
            <span className="shrink-0 font-semibold tabular-nums text-gray-900">{row.count}</span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-gray-100">
            <div className="h-full rounded-full bg-indigo-600" style={{ width: `${barPercent(row.count, max)}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

export function LeadCharts({ leads, today }: { leads: readonly LeadItem[]; today?: string }) {
  if (leads.length === 0) {
    return (
      <EmptyState
        icon="inbox"
        title="Ainda não há leads para mostrar em gráficos"
        description="Quando o atendente captar os primeiros contatos, os gráficos aparecem aqui."
      />
    );
  }

  const day = today ?? dateToDayString(new Date());
  const perDay = leadsPerDay(leads, day);
  const maxDay = Math.max(0, ...perDay.points.map((p) => p.count));
  const hidden = perDay.undated + perDay.outside;

  return (
    <div className="space-y-4" aria-label="Gráficos dos leads">
      <Card className="space-y-4">
        <CardTitle
          title="Leads por dia"
          subtitle={`Contatos captados nos últimos ${LEAD_CHART_DAYS} dias · ${perDay.total} ${
            perDay.total === 1 ? 'lead' : 'leads'
          } no período`}
        />
        <div
          className="flex h-36 items-end gap-1.5"
          role="img"
          aria-label={`Gráfico de leads por dia nos últimos ${LEAD_CHART_DAYS} dias: ${perDay.total} no total`}
        >
          {perDay.points.map((p) => (
            <div key={p.date} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1">
              <span className="text-[10px] font-semibold tabular-nums text-gray-700">{p.count > 0 ? p.count : ''}</span>
              <span
                className="w-full max-w-[18px] rounded-t bg-indigo-600"
                style={{ height: `${barPercent(p.count, maxDay) * 0.8}%` }}
                title={`${p.label}: ${p.count}`}
              />
            </div>
          ))}
        </div>
        <div className="flex gap-1.5" aria-hidden="true">
          {perDay.points.map((p, i) => (
            <span key={p.date} className="min-w-0 flex-1 text-center text-[9px] text-gray-500">
              {i % 2 === 0 || i === perDay.points.length - 1 ? p.label : ''}
            </span>
          ))}
        </div>
        {hidden > 0 && (
          <p className="text-[11px] text-gray-500">
            {hidden} {hidden === 1 ? 'lead ficou' : 'leads ficaram'} fora deste gráfico por ter data mais antiga ou
            que não deu para ler.
          </p>
        )}
      </Card>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card className="space-y-4">
          <CardTitle title="Leads por situação" subtitle="Todos os leads da empresa" />
          <CountBars rows={leadsByStatus(leads)} />
        </Card>
        <Card className="space-y-4">
          <CardTitle title="Leads por temperatura" subtitle="Do mais frio ao pronto para fechar" />
          <CountBars rows={leadsByTemperature(leads)} />
        </Card>
      </div>
    </div>
  );
}
