import { createFileRoute } from '@tanstack/react-router';
import { useSession } from '../app/SessionProvider';
import { useVertical } from '../hooks/useVertical';
import { InboxPanel } from '../components/InboxPanel';
import { textosVertical } from '../lib/verticalText';
import { buildModulePreviews, type MensagensPreview } from '../demo/modulePreviewData';
import type { InboxConversationSummary } from '../types';

export const Route = createFileRoute('/mensagens')({
  component: Page,
});

function Page() {
  const {
    isDemoDiagnostico,
    activeBusinessConfig,
    activeLeads,
    authAccessToken,
    activeCompanyId,
    isAuthenticatedWorkspace,
    isViewerRole,
    canEditAgentConfig,
    handleSaveLead,
    refreshActiveLeads,
  } = useSession();

  const { key: verticalKey, data: vertical } = useVertical();
  const txt = textosVertical(vertical);

  // Demo data
  const demoPreviews = isDemoDiagnostico ? buildModulePreviews(verticalKey) : null;
  const demoMensagens = demoPreviews?.mensagens as MensagensPreview | null;

  // Create mock conversations from demo data
  const demoConversations = demoMensagens
    ? demoMensagens.conversas.map((conv, idx) => ({
        id: `demo-conv-${idx}`,
        company_id: activeBusinessConfig.id,
        contact_id: `demo-contact-${idx}`,
        contactName: conv.cliente,
        contactPhone: '(11) 99999-9999',
        contactEmail: null,
        channel_type: 'simulator' as const,
        attendance_mode: 'bot' as const,
        status: 'open' as const,
        last_message_at: new Date().toISOString(),
        last_message_preview: conv.ultimaMensagem,
        last_sender_type: 'contact' as const,
        assigned_user_id: null,
        leadTemperature: 'MORNO' as const,
        leadStatus: 'em_atendimento' as const,
        leadId: `demo-lead-${idx}`,
      }))
    : [];

  const demoConversationsTyped: InboxConversationSummary[] = demoConversations;

  return (
    <InboxPanel
      businessConfig={activeBusinessConfig}
      leads={isDemoDiagnostico ? [] : activeLeads}
      authAccessToken={isDemoDiagnostico ? null : (isAuthenticatedWorkspace ? authAccessToken : null)}
      activeCompanyId={isDemoDiagnostico ? null : (isAuthenticatedWorkspace ? activeCompanyId : null)}
      isReadOnlyRole={isDemoDiagnostico ? true : isViewerRole}
      isAdminRole={isDemoDiagnostico ? false : canEditAgentConfig}
      onSaveLead={handleSaveLead}
      onRefreshLeads={refreshActiveLeads}
      txt={txt}
      isDemoDiagnostico={isDemoDiagnostico}
      demoConversations={demoConversationsTyped}
    />
  );
}