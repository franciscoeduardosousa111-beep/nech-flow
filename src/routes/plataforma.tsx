import { createFileRoute } from '@tanstack/react-router';
import { useSession } from '../app/SessionProvider';
import { CentralAdminPanel } from '../components/CentralAdminPanel';

export const Route = createFileRoute('/plataforma')({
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
    <CentralAdminPanel
      authStatus={authStatus}
      authAccessToken={authAccessToken}
      sessionProfile={sessionProfile}
      onOpenCompanyWorkspace={handleOpenCompanyWorkspace}
      onGoToLogin={() => setActiveTab('auth')}
    />
  );
}