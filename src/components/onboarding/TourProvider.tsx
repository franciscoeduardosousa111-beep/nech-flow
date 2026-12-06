import React from 'react';
import { useNavigate } from '@tanstack/react-router';
import { useSession } from '../../app/SessionProvider';
import { useVertical } from '../../hooks/useVertical';
import { temModulo } from '../../config/verticals';
import { fetchTourStatus, saveTourStatusRequest } from '../../app/onboardingApi';
import {
  buildTourSteps,
  clampStepIndex,
  shouldShowTourInvite,
  type TourStatus,
  type TourStep,
} from '../../lib/appTour';
import { TourPanel } from './TourPanel';

interface TourContextValue {
  /** O cartão "Começar tour" deve aparecer? */
  showInvite: boolean;
  /** O servidor consegue guardar o tour desta pessoa (dá para refazer pela aba de ajuda). */
  available: boolean;
  isOpen: boolean;
  startTour: () => void;
  dismissInvite: () => void;
}

const TourContext = React.createContext<TourContextValue>({
  showInvite: false,
  available: false,
  isOpen: false,
  startTour: () => {},
  dismissInvite: () => {},
});

export function useTour(): TourContextValue {
  return React.useContext(TourContext);
}

/** Guarda o estado do tour e mostra o painel guiado por cima das telas reais. */
export function TourProvider({ children }: { children: React.ReactNode }) {
  const {
    authAccessToken,
    activeCompanyId,
    isAuthenticatedWorkspace,
    isDemoDiagnostico,
    currentWorkspaceRole,
    sessionProfile,
  } = useSession();
  const { data: verticalData } = useVertical();
  const navigate = useNavigate();

  const isSuperadmin = sessionProfile?.globalRole === 'superadmin_nech' || currentWorkspaceRole === 'superadmin_nech';
  const enabled = Boolean(isAuthenticatedWorkspace && !isDemoDiagnostico && !isSuperadmin && authAccessToken && activeCompanyId);

  const [status, setStatus] = React.useState<TourStatus | null>(null);
  const [available, setAvailable] = React.useState(false);
  const [isOpen, setIsOpen] = React.useState(false);
  const [stepIndex, setStepIndex] = React.useState(0);

  // Lê o estado do tour ao abrir a empresa. Qualquer falha = não mostra nada.
  React.useEffect(() => {
    setIsOpen(false);
    setStepIndex(0);
    setStatus(null);
    setAvailable(false);
    if (!enabled || !authAccessToken || !activeCompanyId) return;
    let cancelled = false;
    fetchTourStatus(authAccessToken, activeCompanyId)
      .then((result) => {
        if (cancelled) return;
        setAvailable(Boolean(result.available));
        setStatus(result.tourStatus);
      })
      .catch(() => {
        if (!cancelled) setAvailable(false);
      });
    return () => {
      cancelled = true;
    };
  }, [enabled, authAccessToken, activeCompanyId]);

  const steps: TourStep[] = React.useMemo(
    () =>
      buildTourSteps({
        hasModule: (modulo) => temModulo(verticalData, modulo),
        role: currentWorkspaceRole,
        labels: { clientes: verticalData.rotulos.clientes, agenda: verticalData.rotulos.agenda },
      }),
    [verticalData, currentWorkspaceRole]
  );

  const persist = React.useCallback(
    (next: 'completed' | 'dismissed') => {
      setStatus(next);
      if (authAccessToken && activeCompanyId) {
        // Melhor esforço: se falhar, a pessoa só verá o convite de novo no próximo acesso.
        void saveTourStatusRequest(authAccessToken, activeCompanyId, next).catch(() => {});
      }
    },
    [authAccessToken, activeCompanyId]
  );

  const goToStep = React.useCallback(
    (index: number) => {
      const next = clampStepIndex(index, steps.length);
      setStepIndex(next);
      const target = steps[next];
      if (target) void navigate({ to: target.to as never });
    },
    [steps, navigate]
  );

  const startTour = React.useCallback(() => {
    if (steps.length === 0) return;
    setIsOpen(true);
    goToStep(0);
  }, [steps, goToStep]);

  const closeTour = React.useCallback(
    (finished: boolean) => {
      setIsOpen(false);
      persist(finished ? 'completed' : 'dismissed');
    },
    [persist]
  );

  const dismissInvite = React.useCallback(() => persist('dismissed'), [persist]);

  const value: TourContextValue = {
    showInvite: shouldShowTourInvite({
      available,
      status,
      isRealCompany: Boolean(isAuthenticatedWorkspace),
      isDemo: Boolean(isDemoDiagnostico),
      isSuperadmin,
      tourOpen: isOpen,
    }),
    available: available && enabled,
    isOpen,
    startTour,
    dismissInvite,
  };

  return (
    <TourContext.Provider value={value}>
      {children}
      {isOpen && steps.length > 0 && (
        <TourPanel
          steps={steps}
          index={clampStepIndex(stepIndex, steps.length)}
          onPrevious={() => goToStep(stepIndex - 1)}
          onNext={() => goToStep(stepIndex + 1)}
          onFinish={() => closeTour(true)}
          onExit={() => closeTour(false)}
          onAction={() => {
            closeTour(true);
            const last = steps[steps.length - 1];
            if (last) void navigate({ to: last.to as never });
          }}
        />
      )}
    </TourContext.Provider>
  );
}
