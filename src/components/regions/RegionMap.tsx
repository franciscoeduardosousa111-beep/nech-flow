import React from 'react';
import type { MapaRegioes } from '../../config/verticals';
import { DentalMap } from './DentalMap';
import { getRegionMap, regionLabel, toggleRegion, type RegionDef } from '../../lib/regionMaps';

type Props = {
  /** Tipo de mapa da vertical (vem de useVertical().data.mapaRegioes). */
  kind: MapaRegioes;
  selected: string[];
  onChange?: (next: string[]) => void;
  /** Só mostra. Não deixa clicar. */
  readOnly?: boolean;
};

function Shape({ region, active, readOnly, onToggle }: {
  region: RegionDef;
  active: boolean;
  readOnly: boolean;
  onToggle: () => void;
}) {
  const s = region.shape;
  const common = {
    role: 'button' as const,
    tabIndex: readOnly ? -1 : 0,
    'aria-pressed': active,
    'aria-label': region.label,
    'aria-disabled': readOnly || undefined,
    className: `outline-none transition-colors ${readOnly ? '' : 'cursor-pointer focus-visible:stroke-indigo-700'}`,
    fill: active ? '#4f46e5' : '#f3f4f6',
    stroke: active ? '#3730a3' : '#9ca3af',
    strokeWidth: active ? 2 : 1.25,
    onClick: readOnly ? undefined : onToggle,
    onKeyDown: readOnly
      ? undefined
      : (e: React.KeyboardEvent<SVGElement>) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onToggle();
          }
        },
  };

  const cx = s.kind === 'rect' ? s.x + s.w / 2 : s.cx;
  const cy = s.kind === 'rect' ? s.y + s.h / 2 : s.cy;

  return (
    <g>
      {s.kind === 'rect' ? (
        <rect x={s.x} y={s.y} width={s.w} height={s.h} rx={s.rx ?? 0} {...common}>
          <title>{region.label}</title>
        </rect>
      ) : (
        <ellipse cx={s.cx} cy={s.cy} rx={s.rx} ry={s.ry} {...common}>
          <title>{region.label}</title>
        </ellipse>
      )}
      {region.short && (
        <text
          x={cx}
          y={cy}
          textAnchor="middle"
          dominantBaseline="central"
          fontSize={13}
          fontWeight={600}
          fill={active ? '#ffffff' : '#374151'}
          pointerEvents="none"
        >
          {region.short}
        </text>
      )}
    </g>
  );
}

/**
 * Mapa visual de regiões. Clique (ou Enter/Espaço) para marcar e desmarcar.
 * Não busca nada na rede: só desenha e devolve a lista de códigos marcados.
 */
export function RegionMap({ kind, selected, onChange, readOnly = false }: Props) {
  const map = getRegionMap(kind);
  if (!map) return null;

  const toggle = (id: string) => onChange?.(toggleRegion(selected, id));
  const isDental = map.kind === 'dental';

  return (
    <div className="rounded-2xl border border-gray-200 bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-bold text-gray-900">{map.title}</p>
        {!readOnly && selected.length > 0 && (
          <button
            type="button"
            onClick={() => onChange?.([])}
            className="text-xs font-semibold text-indigo-700 hover:underline"
          >
            Limpar seleção
          </button>
        )}
      </div>
      <p className="mt-1 text-xs text-gray-500">{map.caption}</p>

      {isDental ? (
        <DentalMap selected={selected} onChange={onChange} readOnly={readOnly} />
      ) : (
        <svg
          viewBox={map.viewBox}
          role="group"
          aria-label={map.title}
          className="mx-auto mt-3 block h-auto w-full max-w-[220px] select-none"
        >
          {map.regions.map((r) => (
            <React.Fragment key={r.id}>
              <Shape
                region={r}
                active={selected.includes(r.id)}
                readOnly={readOnly}
                onToggle={() => toggle(r.id)}
              />
            </React.Fragment>
          ))}
        </svg>
      )}

      <div className="mt-3 flex flex-wrap gap-1.5" aria-live="polite">
        {selected.length === 0 ? (
          <span className="text-xs text-gray-500">
            {readOnly ? 'Nenhuma região marcada.' : 'Nenhuma região marcada. Clique no desenho para marcar.'}
          </span>
        ) : (
          selected.map((id) => (
            <span
              key={id}
              className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700"
            >
              {regionLabel(id)}
            </span>
          ))
        )}
      </div>
    </div>
  );
}
