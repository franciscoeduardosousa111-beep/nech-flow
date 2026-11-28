import { useEffect, useRef } from 'react';
import { useNavigate, useRouterState } from '@tanstack/react-router';
import { useSession } from './SessionProvider';
import { TAB_TO_PATH, pathToTab } from './tabRoutes';

// Mantém a aba ativa do SessionProvider e o endereço do navegador em sincronia.
export function TabRouteSync() {
  const { activeTab, setActiveTab } = useSession();
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const pathnameRef = useRef(pathname);
  pathnameRef.current = pathname;
  const firstRun = useRef(true);

  // Endereço mudou (link, F5, botão voltar): atualiza a aba ativa.
  useEffect(() => {
    const tab = pathToTab(pathname);
    if (tab && tab !== activeTab) setActiveTab(tab);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  // Aba mudou por um botão ou handler: navega para o endereço da aba.
  useEffect(() => {
    if (firstRun.current) {
      firstRun.current = false;
      return;
    }
    if (pathToTab(pathnameRef.current) !== activeTab) {
      navigate({ to: TAB_TO_PATH[activeTab] as never });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab]);

  return null;
}