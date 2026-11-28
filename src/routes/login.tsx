import { createFileRoute } from '@tanstack/react-router';
import { useSession } from '../app/SessionProvider';
import { AuthLoginPanel } from '../components/AuthLoginPanel';

export const Route = createFileRoute('/login')({
  component: Page,
});
function Page() {
  const {
    activeTab,
    setActiveTab,
    sandboxBusinessConfig,
    setSandboxBusinessConfig,
    sandboxLeads,
    setSandboxLeads,
    authStatus,
    setAuthStatus,
    authAccessToken,
    setAuthAccessToken,
    sessionProfile,
    setSessionProfile,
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