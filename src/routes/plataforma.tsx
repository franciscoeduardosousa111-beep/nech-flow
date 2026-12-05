import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { useEffect } from 'react';
import { useSession } from '../app/SessionProvider';
import { CentralAdminPanel } from '../components/CentralAdminPanel';

export const Route = createFileRoute('/plataforma')({
  component: Page,
});
function Page() {
  const navigate = useNavigate();
  const { sessionProfile, authAccessToken, authStatus, setActiveTab, handleOpenCompanyWorkspace } = useSession();

  // Se não é superadmin, redireciona para "/"
  // NOTA: não usa isAuthenticatedWorkspace (superadmin tem token e perfil mas não tem empresa aberta)
  const isLoggedIn = Boolean(authAccessToken && sessionProfile);
  const isSuperadmin = sessionProfile?.globalRole === 'superadmin_nech';

  // Redirecionamento via useEffect (não durante render)
  useEffect(() => {
    if (!isLoggedIn || !isSuperadmin) {
      navigate({ to: '/', replace: true });
    }
  }, [isLoggedIn, isSuperadmin, navigate]);

  // Enquanto redireciona, não renderiza o painel
  if (!isLoggedIn || !isSuperadmin) {
    return null;
  }

  return (
    <CentralAdminPanel
      authStatus={authStatus}
      authAccessToken={authAccessToken}
      sessionProfile={sessionProfile}
      onOpenCompanyWorkspace={handleOpenCompanyWorkspace}
      onGoToLogin={() => setActiveTab('auth')}
    />
  );
}