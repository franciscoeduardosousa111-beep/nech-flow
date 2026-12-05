import { createFileRoute } from '@tanstack/react-router';
import { useSession } from '../app/SessionProvider';
import { ChannelsPanel } from '../components/ChannelsPanel';

export const Route = createFileRoute('/integracoes')({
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
    <ChannelsPanel
      businessConfig={activeBusinessConfig}
      authAccessToken={isAuthenticatedWorkspace ? authAccessToken : null}
      activeCompanyId={isAuthenticatedWorkspace ? activeCompanyId : null}
      isAdminRole={canEditAgentConfig}
    />
  );
}