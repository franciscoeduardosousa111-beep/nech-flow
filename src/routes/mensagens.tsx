import { createFileRoute } from '@tanstack/react-router';
import { useSession } from '../app/SessionProvider';
import { InboxPanel } from '../components/InboxPanel';
import { useVertical } from '../hooks/useVertical';
import { textosVertical } from '../lib/verticalText';

export const Route = createFileRoute('/mensagens')({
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

  const { key: verticalKey, data: vertical } = useVertical();
  const txt = textosVertical(vertical);

  return (
    <InboxPanel
      businessConfig={activeBusinessConfig}
      leads={activeLeads}
      authAccessToken={isAuthenticatedWorkspace ? authAccessToken : null}
      activeCompanyId={isAuthenticatedWorkspace ? activeCompanyId : null}
      isReadOnlyRole={isViewerRole}
      isAdminRole={canEditAgentConfig}
      onSaveLead={handleSaveLead}
      onRefreshLeads={refreshActiveLeads}
      txt={txt}
    />
  );
}