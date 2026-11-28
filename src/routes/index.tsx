import { createFileRoute } from '@tanstack/react-router';
import { useSession } from '../app/SessionProvider';
import { CompanyDashboardPanel } from '../components/CompanyDashboardPanel';

export const Route = createFileRoute('/')({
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
    <CompanyDashboardPanel
      businessConfig={activeBusinessConfig}
      leads={activeLeads}
      authAccessToken={isAuthenticatedWorkspace ? authAccessToken : null}
      activeCompanyId={isAuthenticatedWorkspace ? activeCompanyId : null}
      companyRole={currentWorkspaceRole}
      isAdminRole={canEditAgentConfig}
      isReadOnlyRole={isViewerRole}
      onNavigateTab={(tab) => setActiveTab(tab)}
    />
  );
}