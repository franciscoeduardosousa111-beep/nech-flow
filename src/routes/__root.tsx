import { createRootRoute, useRouterState, useNavigate } from '@tanstack/react-router';
import { Outlet } from '@tanstack/react-router';
import { useEffect } from 'react';
import { AppLayout } from '../app/AppLayout';
import { TabRouteSync } from '../app/TabRouteSync';
import { useSession } from '../app/SessionProvider';
import { decideAccess } from '../app/accessGuard';

export const Route = createRootRoute({
  component: () => {
    const navigate = useNavigate();
    const pathname = useRouterState({ select: (state) => state.location.pathname });
    const {
      sessionLoading,
      authAccessToken,
      sessionProfile,
      isDemoDiagnostico,
    } = useSession();

    const isLoggedIn = Boolean(authAccessToken && sessionProfile);
    const isDemo = isDemoDiagnostico;
    const isSuperadmin = sessionProfile?.globalRole === 'superadmin_nech';
    // Sandbox local (DEV): permite visitante em qualquer rota exceto /plataforma
    // Só ativo em desenvolvimento com VITE_ALLOW_SANDBOX=true
    const allowDevSandbox = import.meta.env.DEV === true && import.meta.env.VITE_ALLOW_SANDBOX === 'true';

    const decision = decideAccess({
      pathname,
      sessionLoading,
      isLoggedIn,
      isDemo,
      isSuperadmin,
      allowDevSandbox,
    });

    // Redirecionamentos via useEffect (não durante render)
    useEffect(() => {
      if (decision === 'redirect:/login') {
        navigate({ to: '/login', replace: true });
      } else if (decision === 'redirect:/') {
        navigate({ to: '/', replace: true });
      } else if (decision === 'redirect:/plataforma') {
        navigate({ to: '/plataforma', replace: true });
      }
    }, [decision, navigate]);

    // Enquanto carrega ou redireciona: tela neutra, não decide nada
    if (decision === 'loading' || decision.startsWith('redirect:')) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-gray-50">
          <div className="text-center">
            <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-indigo-100 mb-4">
              <svg className="animate-spin h-6 w-6 text-indigo-600" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
              </svg>
            </div>
            <p className="text-gray-600 text-sm">Carregando…</p>
          </div>
        </div>
      );
    }

    // allow: renderiza normalmente
    const isDemoRoute = pathname.startsWith('/demonstracao');
    const isLoginRoute = pathname === '/login';
    if (isDemoRoute || isLoginRoute) {
      return <Outlet />;
    }
    return (
      <>
        <TabRouteSync />
        <AppLayout />
      </>
    );
  },
});