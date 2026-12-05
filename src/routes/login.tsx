import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { useEffect } from 'react';
import { useSession } from '../app/SessionProvider';
import { AuthLoginPanel } from '../components/AuthLoginPanel';

export const Route = createFileRoute('/login')({
  component: Page,
});
function Page() {
  const navigate = useNavigate();
  const { sessionProfile, authAccessToken, isDemoDiagnostico } = useSession();

  // Se já logado (tem token E perfil), redireciona baseado no papel
  // NOTA: não usa isAuthenticatedWorkspace (superadmin e empresa suspensa têm token e perfil mas não têm empresa aberta)
  const isLoggedIn = Boolean(authAccessToken && sessionProfile);
  const isSuperadmin = sessionProfile?.globalRole === 'superadmin_nech';

  // Redirecionamento via useEffect (não durante render)
  useEffect(() => {
    if (isLoggedIn) {
      if (isSuperadmin) {
        navigate({ to: '/plataforma', replace: true });
      } else {
        navigate({ to: '/', replace: true });
      }
    }
  }, [isLoggedIn, isSuperadmin, navigate]);

  // Enquanto redireciona, não renderiza o painel
  if (isLoggedIn) {
    return null;
  }

  const {
    activeTab,
    setActiveTab,
    sandboxBusinessConfig,
    setSandboxBusinessConfig,
    sandboxLeads,
    setSandboxLeads,
    authStatus,
    setAuthStatus,
    activeCompanyId,
    setActiveCompanyId,
    activeWorkspace,
    setActiveWorkspace,
    workspaceError,
    setWorkspaceError,
    isAuthenticatedWorkspace,
    currentWorkspaceRole,
    isViewerRole,
    canEditAgentConfig,
    activeBusinessConfig,
    activeLeads,
    getSandboxLeadsStorageKey,
    getDefaultSandboxLeadsForBusiness,
    readCompanySandboxLeads,
    loadCompanyWorkspace,
    handleLoginSuccess,
    handleLogout,
    handleOpenCompanyWorkspace,
    refreshActiveLeads,
    triggerLeadWebhooks,
    handleSaveLead,
    handleUpdateLead,
    handleDeleteLead,
    handleAddSampleLeads,
    handleSaveCompanyConfig,
    handleSendPromptToChat,
    roleDisplayName,
  } = useSession();

  return (
    <AuthLoginPanel
      authStatus={authStatus}
      sessionProfile={sessionProfile}
      activeCompanyId={activeCompanyId}
      onLoginSuccess={handleLoginSuccess}
      onLogout={handleLogout}
      onSelectCompanyWorkspace={handleOpenCompanyWorkspace}
      onOpenCentralPanel={() => setActiveTab('central')}
      onReturnToSandbox={() => {
        setActiveCompanyId(null);
        setActiveWorkspace(null);
        setActiveTab('chat');
      }}
    />
  );
}