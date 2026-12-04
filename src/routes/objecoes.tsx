import { createFileRoute } from '@tanstack/react-router';
import { useSession } from '../app/SessionProvider';
import { AssistantShell } from '../components/AssistantShell';
import { ObjectionLab } from '../components/ObjectionLab';
import { DemoAtendenteIA } from '../demo/DemoAtendenteIA';

export const Route = createFileRoute('/objecoes')({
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
        <DemoAtendenteIA secao="objecoes" />
      </AssistantShell>
    );
  }

  return (
    <AssistantShell>
      <ObjectionLab
        businessConfig={activeBusinessConfig}
        onSendToChat={handleSendPromptToChat}
      />
    </AssistantShell>
  );
}