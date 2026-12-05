import { createFileRoute } from '@tanstack/react-router';
import { useSession } from '../app/SessionProvider';
import { AssistantShell } from '../components/AssistantShell';
import { AssistantOverview } from '../components/assistant/AssistantOverview';
import { DemoAtendenteVisao } from '../demo/DemoAtendenteVisao';

export const Route = createFileRoute('/atendente-ia')({
  component: Page,
});
function Page() {
  const { isDemoDiagnostico, isAuthenticatedWorkspace, activeWorkspace, activeBusinessConfig, activeLeads } = useSession();

  if (isDemoDiagnostico) {
    return (
      <AssistantShell>
        <DemoAtendenteVisao />
      </AssistantShell>
    );
  }

  return (
    <AssistantShell>
      <AssistantOverview
        businessConfig={activeBusinessConfig}
        conversationsCount={isAuthenticatedWorkspace ? activeWorkspace?.conversationsCount ?? null : null}
        leadsCount={isAuthenticatedWorkspace ? activeLeads.length : null}
      />
    </AssistantShell>
  );
}
