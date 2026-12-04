import { createFileRoute } from '@tanstack/react-router';
import { useSession } from '../app/SessionProvider';
import { useVertical } from '../hooks/useVertical';
import { LeadPipeline } from '../components/LeadPipeline';
import { buildModulePreviews, type VendasPreview } from '../demo/modulePreviewData';

export const Route = createFileRoute('/vendas')({
  component: Page,
});
function Page() {
  const { isDemoDiagnostico, activeBusinessConfig, activeLeads, handleUpdateLead, handleDeleteLead, handleAddSampleLeads, handleMoveLead, isViewerRole } = useSession();
  const { key: verticalKey } = useVertical();

  // Demo data
  const demoPreviews = isDemoDiagnostico ? buildModulePreviews(verticalKey) : null;
  const demoVendas = demoPreviews?.vendas as VendasPreview | null;

  // Convert VendasPreview colunas to LeadItem[] for LeadPipeline
  const demoLeads = demoVendas
    ? demoVendas.colunas.flatMap((col) =>
        col.cards.map((card) => ({
          id: `demo-${col.etapa}-${card.cliente}`,
          nome: card.cliente,
          telefone: '(11) 99999-9999',
          email: null,
          produtoInteresse: card.titulo,
          temperatura: col.etapa as 'FRIO' | 'MORNO' | 'QUENTE' | 'PRONTO',
          intencao: 'compra',
          status: 'novo',
          valorEstimado: card.valorCentavos,
          necessidade: null,
          ultimaMensagem: null,
          origem: 'demo',
          dataCriacao: 'Hoje',
          tenantId: '',
        }))
      )
    : [];

  const leads = isDemoDiagnostico ? demoLeads : activeLeads;
  const businessConfig = activeBusinessConfig;

  return (
    <LeadPipeline
      leads={leads}
      businessConfig={businessConfig}
      onUpdateLead={handleUpdateLead}
      onDeleteLead={handleDeleteLead}
      onAddSampleLeads={handleAddSampleLeads}
      onMoveLead={handleMoveLead}
      isReadOnlyRole={true} // Read-only in demo mode
    />
  );
}