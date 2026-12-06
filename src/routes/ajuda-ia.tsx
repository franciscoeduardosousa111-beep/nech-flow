import { createFileRoute } from '@tanstack/react-router';
import { useSession } from '../app/SessionProvider';
import { AssistantShell } from '../components/AssistantShell';
import { AppHelpChat } from '../components/assistant/AppHelpChat';
import { DemoAjudaIA } from '../demo/DemoAjudaIA';

export const Route = createFileRoute('/ajuda-ia')({
  component: Page,
});
function Page() {
  const { isDemoDiagnostico, isAuthenticatedWorkspace } = useSession();

  if (isDemoDiagnostico) {
    return (
      <AssistantShell>
        <DemoAjudaIA />
      </AssistantShell>
    );
  }

  return (
    <AssistantShell>
      {isAuthenticatedWorkspace ? (
        <AppHelpChat />
      ) : (
        <p className="rounded-2xl border border-gray-200 bg-gray-50 px-4 py-3 text-xs text-gray-600">
          Entre com uma empresa para usar a ajuda com o app.
        </p>
      )}
    </AssistantShell>
  );
}
