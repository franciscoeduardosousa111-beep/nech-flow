import React from 'react';
import { Sparkles } from 'lucide-react';
import { Button } from '../ui/custom';
import type { TourStep } from '../../lib/appTour';

interface TourPanelProps {
  steps: TourStep[];
  index: number;
  onPrevious: () => void;
  onNext: () => void;
  onFinish: () => void;
  onExit: () => void;
  onAction: () => void;
}

const HIGHLIGHT_CLASS = 'tour-highlight';

/** Painel do tour: fica no canto da tela e deixa a tela real visível por trás. */
export function TourPanel({ steps, index, onPrevious, onNext, onFinish, onExit, onAction }: TourPanelProps) {
  const step = steps[index];
  const isFirst = index === 0;
  const isLast = index === steps.length - 1;

  // Destaca o item do menu do passo atual e tira o destaque ao trocar de passo ou sair.
  React.useEffect(() => {
    if (!step?.menuTo) return;
    const el = document.querySelector<HTMLElement>(`[data-tour-nav="${step.menuTo}"]`);
    if (!el) return;
    el.classList.add(HIGHLIGHT_CLASS);
    el.scrollIntoView?.({ block: 'nearest' });
    return () => el.classList.remove(HIGHLIGHT_CLASS);
  }, [step?.menuTo, step?.id]);

  if (!step) return null;

  return (
    <section
      role="region"
      aria-label="Tour guiado"
      aria-live="polite"
      className="fixed inset-x-3 bottom-3 z-50 rounded-[24px] border border-indigo-200 bg-white p-5 shadow-[var(--shadow-modal)] sm:inset-x-auto sm:bottom-5 sm:right-5 sm:w-[24rem]"
    >
      <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wide text-indigo-700">
        <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
        Tour guiado · passo {index + 1} de {steps.length}
      </div>
      <h2 className="mt-2 text-base font-bold text-gray-900">{step.title}</h2>
      <p className="mt-1.5 text-sm leading-relaxed text-gray-700">{step.text}</p>
      {step.tip && (
        <p className="mt-2 rounded-xl bg-indigo-50 px-3 py-2 text-xs leading-relaxed text-indigo-900">
          <span className="font-semibold">Dica: </span>
          {step.tip}
        </p>
      )}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
        <Button type="button" variant="ghost" size="sm" onClick={onExit}>
          Sair do tour
        </Button>
        <div className="flex items-center gap-2">
          {!isFirst && (
            <Button type="button" variant="default" size="sm" onClick={onPrevious}>
              Voltar
            </Button>
          )}
          {isLast ? (
            <>
              {step.actionLabel ? (
                <Button type="button" variant="primary" size="sm" onClick={onAction}>
                  {step.actionLabel}
                </Button>
              ) : (
                <Button type="button" variant="primary" size="sm" onClick={onFinish}>
                  Concluir
                </Button>
              )}
            </>
          ) : (
            <Button type="button" variant="primary" size="sm" onClick={onNext}>
              Próximo
            </Button>
          )}
        </div>
      </div>
    </section>
  );
}
