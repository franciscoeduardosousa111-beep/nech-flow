import React from 'react';
import { Check, X } from 'lucide-react';
import { Tabs } from '../ui/custom/Tabs';
import { Button } from '../ui/custom/Button';
import { ToothIllustration } from './ToothIllustration';
import {
  DENTAL_FACES,
  DENTAL_GROUPS,
  MAX_REGIONS_PER_ITEM,
  dentalRows,
  isToothMarked,
  parseToothRegion,
  toggleRegion,
  toggleToothFace,
  toggleWholeTooth,
  toothFaceRegionId,
  toothRegionId,
  type DentalFaceKey,
} from '../../lib/regionMaps';

// Odontograma completo: dentes permanentes e de leite, faces do dente e regiões da boca.
// Só desenha e devolve a lista de códigos marcados. Não busca nada na rede.

interface DentalMapProps {
  selected: string[];
  onChange?: (next: string[]) => void;
  /** Só mostra. Não deixa clicar. */
  readOnly?: boolean;
}

const MODES = [
  { id: 'permanentes', label: 'Permanentes' },
  { id: 'deciduos', label: 'Decíduos' },
];

const LIMIT_MESSAGE = `Cada item aceita no máximo ${MAX_REGIONS_PER_ITEM} regiões. Desmarque alguma para marcar outra.`;

function activeFacesOf(selected: readonly string[], tooth: number): DentalFaceKey[] {
  const out: DentalFaceKey[] = [];
  for (const id of selected) {
    const r = parseToothRegion(id);
    if (r && r.tooth === tooth && r.face) out.push(r.face.key);
  }
  return out;
}

export function DentalMap({ selected, onChange, readOnly = false }: DentalMapProps) {
  const [mode, setMode] = React.useState<'permanentes' | 'deciduos'>('permanentes');
  const [tooth, setTooth] = React.useState<number | null>(null);
  const [limitMessage, setLimitMessage] = React.useState<string | null>(null);
  const deciduous = mode === 'deciduos';
  const rows = dentalRows(deciduous);

  const apply = (next: string[]) => {
    if (next.length > MAX_REGIONS_PER_ITEM) {
      setLimitMessage(LIMIT_MESSAGE);
      return;
    }
    setLimitMessage(null);
    onChange?.(next);
  };

  const rowClass = deciduous
    ? 'grid grid-cols-[repeat(10,minmax(0,1fr))] gap-0.5'
    : 'grid grid-cols-[repeat(16,minmax(0,1fr))] gap-0.5';

  return (
    <div className="mt-3 min-w-0">
      <Tabs
        ariaLabel="Tipo de dentição"
        activeId={mode}
        onChange={(id) => {
          setMode(id as 'permanentes' | 'deciduos');
          setTooth(null);
        }}
        items={MODES}
      />

      <div className="flex flex-wrap gap-4 py-3 text-[11px] text-gray-500">
        <span className="inline-flex items-center gap-1.5">
          <i className="h-1.5 w-1.5 rounded-full bg-gray-400" />
          Sem marcação
        </span>
        <span className="inline-flex items-center gap-1.5">
          <i className="h-1.5 w-1.5 rounded-full bg-indigo-600" />
          Marcado
        </span>
      </div>

      <div className="overflow-x-auto pb-3">
        <div className={deciduous ? 'mx-auto min-w-[400px] max-w-[590px]' : 'mx-auto min-w-[580px] max-w-[860px]'}>
          <div className="flex justify-between px-3 pb-3 text-[10px] text-gray-500">
            <span>Direito</span>
            <span className="font-semibold uppercase">Maxila</span>
            <span>Esquerdo</span>
          </div>

          {rows.map((row, rowIndex) => {
            const lower = rowIndex === 1;
            return (
              <div
                key={rowIndex}
                className={`${rowClass} ${lower ? 'mt-3 border-t border-dashed border-gray-200 pt-3' : ''}`}
              >
                {row.map((id, i) => {
                  const marked = isToothMarked(selected, id);
                  const whole = selected.includes(toothRegionId(id));
                  const open = tooth === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      disabled={readOnly}
                      aria-label={`Dente ${id}`}
                      aria-expanded={open}
                      title={`Dente ${id}`}
                      onClick={() => setTooth((current) => (current === id ? null : id))}
                      className={`group relative flex min-h-[150px] min-w-0 flex-col items-center gap-1 rounded-md px-0.5 py-1.5 text-gray-800 transition-colors hover:bg-gray-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 disabled:cursor-default disabled:hover:bg-transparent ${
                        i === row.length / 2 ? 'border-l border-dashed border-gray-200' : ''
                      } ${marked ? 'text-indigo-700' : ''} ${open ? 'bg-gray-50 ring-1 ring-indigo-600' : ''}`}
                    >
                      {!lower && <strong className="text-[11px] font-medium">{id}</strong>}
                      <ToothIllustration
                        tooth={id}
                        lower={lower}
                        marked={marked}
                        whole={whole}
                        activeFaces={activeFacesOf(selected, id)}
                      />
                      {lower && <strong className="text-[11px] font-medium">{id}</strong>}
                    </button>
                  );
                })}
              </div>
            );
          })}

          <div className="flex justify-between px-3 pt-3 text-[10px] text-gray-500">
            <span>Direito</span>
            <span className="font-semibold uppercase">Mandíbula</span>
            <span>Esquerdo</span>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap gap-2 border-t border-gray-200 pt-4">
        {DENTAL_GROUPS.map((group) => {
          const on = selected.includes(group.id);
          return (
            <Button
              key={group.id}
              variant={on ? 'primary' : 'default'}
              disabled={readOnly}
              aria-pressed={on}
              className="!min-h-[31px] !rounded-full !px-3 !py-1.5 !text-[11px]"
              onClick={() => apply(toggleRegion(selected, group.id))}
            >
              {on && <Check size={12} />}
              {group.label}
            </Button>
          );
        })}
      </div>

      {limitMessage && (
        <p role="alert" className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
          {limitMessage}
        </p>
      )}

      {tooth !== null && !readOnly && (
        <div role="group" aria-label={`Regiões do dente ${tooth}`} className="mt-4 border-t border-gray-200 pt-4">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h4 className="font-display text-sm font-semibold text-gray-900">Dente {tooth}</h4>
              <span className="text-[11px] text-gray-500">Faces dentárias</span>
            </div>
            <Button variant="ghost" aria-label="Fechar regiões do dente" onClick={() => setTooth(null)}>
              <X size={16} />
            </Button>
          </div>

          <div className="mb-4 flex flex-wrap gap-x-5 gap-y-3">
            {DENTAL_FACES.map((face) => (
              <label key={face.key} className="flex w-[calc(50%-10px)] items-center gap-2 text-xs sm:w-auto">
                <input
                  type="checkbox"
                  className="h-4 w-4 accent-indigo-700"
                  checked={selected.includes(toothFaceRegionId(tooth, face.key))}
                  onChange={() => apply(toggleToothFace(selected, tooth, face.key))}
                />
                <strong>{face.key}</strong>
                <span className="text-[11px] text-gray-500">{face.name}</span>
              </label>
            ))}
          </div>

          <Button
            variant={selected.includes(toothRegionId(tooth)) ? 'primary' : 'default'}
            aria-pressed={selected.includes(toothRegionId(tooth))}
            onClick={() => apply(toggleWholeTooth(selected, tooth))}
          >
            <Check size={14} />
            Dente inteiro
          </Button>
        </div>
      )}
    </div>
  );
}
