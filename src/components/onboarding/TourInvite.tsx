import { Sparkles } from 'lucide-react';
import { Button } from '../ui/custom';
import { useTour } from './TourProvider';

/** Cartão da primeira entrada: convida a pessoa a fazer o tour guiado. */
export function TourInvite() {
  const { showInvite, startTour, dismissInvite } = useTour();
  if (!showInvite) return null;

  return (
    <div
      role="region"
      aria-label="Convite para o tour guiado"
      className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-[24px] border border-indigo-200 bg-indigo-50 px-5 py-4"
    >
      <div className="flex items-start gap-3">
        <span className="mt-0.5 flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-indigo-700 text-white">
          <Sparkles className="h-4 w-4" aria-hidden="true" />
        </span>
        <div>
          <h2 className="text-sm font-bold text-indigo-950">Primeira vez por aqui?</h2>
          <p className="mt-0.5 text-xs leading-relaxed text-indigo-900">
            Faça um tour rápido e veja, tela por tela, como usar o app. Depois, a IA ajuda você a configurar o seu atendente.
          </p>
        </div>
      </div>
      <div className="flex items-center gap-2">
        <Button type="button" variant="ghost" size="sm" onClick={dismissInvite}>
          Agora não
        </Button>
        <Button type="button" variant="primary" size="sm" onClick={startTour}>
          Começar tour
        </Button>
      </div>
    </div>
  );
}
