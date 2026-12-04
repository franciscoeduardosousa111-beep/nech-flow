import { createFileRoute } from '@tanstack/react-router';
import { useSession } from '../app/SessionProvider';
import { AssistantShell } from '../components/AssistantShell';
import { ChatSimulator } from '../components/ChatSimulator';
import { DemoAtendenteIA } from '../demo/DemoAtendenteIA';

export const Route = createFileRoute('/simulador')({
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
    isDemoDiagnostico,
  } = useSession();

  if (isDemoDiagnostico) {
    return (
      <AssistantShell>
        <DemoAtendenteIA secao="simulador" />
      </AssistantShell>
    );
  }

  return (
    <AssistantShell>
      <ChatSimulator
        businessConfig={activeBusinessConfig}
        onSaveLead={handleSaveLead}
        onSelectObjectionTest={handleSendPromptToChat}
        authAccessToken={isAuthenticatedWorkspace ? authAccessToken : null}
        activeCompanyId={isAuthenticatedWorkspace ? activeCompanyId : null}
        isReadOnlyRole={isViewerRole}
      />
    </AssistantShell>
  );
}