import React from 'react';

export type StatTone = 'brand' | 'warning' | 'danger' | 'info' | 'success' | 'muted';

const TONE_CLASS: Record<StatTone, string> = {
  brand: 'bg-indigo-100 text-indigo-700',
  warning: 'bg-amber-100 text-amber-700',
  danger: 'bg-red-100 text-red-700',
  info: 'bg-sky-100 text-sky-700',
  success: 'bg-emerald-100 text-emerald-700',
  muted: 'bg-gray-100 text-gray-600',
};

interface StatCardProps {
  label: string;
  value: React.ReactNode;
  note?: string;
  icon: React.ReactNode;
  tone?: StatTone;
  /** Marca o cartão como dado de exemplo (prévia de módulo ainda não disponível). */
  example?: boolean;
}

/** Cartão de indicador no estilo do protótipo: nome, ícone em círculo, número grande e nota. */
export function StatCard({ label, value, note, icon, tone = 'brand', example = false }: StatCardProps) {
  return (
    <div className="min-w-0 rounded-3xl border border-gray-200 bg-white p-5 shadow-sm transition-colors hover:border-indigo-200">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium leading-tight text-gray-500">{label}</span>
        <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${TONE_CLASS[tone]}`}>
          {icon}
        </span>
      </div>
      <p className="mb-2 mt-4 font-display text-3xl font-medium tabular-nums text-gray-900 [overflow-wrap:anywhere]">
        {value}
      </p>
      {(note || example) && (
        <div className="flex items-center justify-between gap-2 text-[11px] text-gray-500">
          <span>{note}</span>
          {example && (
            <span className="shrink-0 rounded-md border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
              Exemplo
            </span>
          )}
        </div>
      )}
    </div>
  );
}
