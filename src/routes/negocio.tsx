import { createFileRoute } from '@tanstack/react-router';
import { useSession } from '../app/SessionProvider';
import { AssistantShell } from '../components/AssistantShell';
import { BusinessEditor } from '../components/BusinessEditor';
import { DemoAtendenteIA } from '../demo/DemoAtendenteIA';

export const Route = createFileRoute('/negocio')({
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
    handleGenerateCompanyPreset,
    handleSendPromptToChat,
    roleDisplayName,
    isDemoDiagnostico,
  } = useSession();

  if (isDemoDiagnostico) {
    return (
      <AssistantShell>
        <DemoAtendenteIA secao="negocio" />
      </AssistantShell>
    );
  }

  return (
    <AssistantShell>
      <BusinessEditor
        currentConfig={activeBusinessConfig}
        onUpdateConfig={(newConfig) => {
          if (!isAuthenticatedWorkspace) {
            setSandboxBusinessConfig(newConfig);
          }
        }}
        onSaveCompanyConfig={isAuthenticatedWorkspace ? handleSaveCompanyConfig : undefined}
        onGeneratePreset={isAuthenticatedWorkspace ? handleGenerateCompanyPreset : undefined}
        isConfigReadOnly={!canEditAgentConfig}
      />
    </AssistantShell>
  );
}