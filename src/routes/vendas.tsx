import { createFileRoute } from '@tanstack/react-router';
import { useSession } from '../app/SessionProvider';
import { LeadPipeline } from '../components/LeadPipeline';

export const Route = createFileRoute('/vendas')({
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
    handleMoveLead,
    handleDeleteLead,
    handleAddSampleLeads,
    handleSaveCompanyConfig,
    handleSendPromptToChat,
    roleDisplayName,
  } = useSession();

  return (
    <LeadPipeline
      leads={activeLeads}
      businessConfig={activeBusinessConfig}
      onUpdateLead={handleUpdateLead}
      onDeleteLead={handleDeleteLead}
      onAddSampleLeads={handleAddSampleLeads}
      onMoveLead={handleMoveLead}
      isReadOnlyRole={isViewerRole}
    />
  );
}