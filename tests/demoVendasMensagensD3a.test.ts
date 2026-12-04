/**
 * Testes para a Etapa D3a — Vendas e Mensagens da demonstração
 * Vitest — roda com npm run test:demo-d3a
 */

import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const read = (f: string) => fs.readFileSync(path.join(process.cwd(), f), 'utf8');

describe('Etapa D3a - vendas.tsx: isReadOnlyRole dinâmico e selo demo', () => {
  const content = read('src/routes/vendas.tsx');

  it('importa useSession e lê isViewerRole', () => {
    expect(content).toContain("from '../app/SessionProvider'");
    expect(content).toContain('isViewerRole');
  });

  it('NÃO tem isReadOnlyRole={true} fixo (hardcoded)', () => {
    // O padrão antigo era isReadOnlyRole={true} hardcoded
    expect(content).not.toContain('isReadOnlyRole={true}');
  });

  it('usa isReadOnlyRole={isDemoDiagnostico ? true : isViewerRole}', () => {
    expect(content).toContain('isReadOnlyRole={isDemoDiagnostico ? true : isViewerRole}');
  });

  it('usa leads de exemplo na demo (demoLeads) e activeLeads na empresa real', () => {
    expect(content).toContain('const leads = isDemoDiagnostico ? demoLeads : activeLeads;');
  });

  it('contém o selo "Exemplo fictício — nada é salvo" no ramo demo', () => {
    expect(content).toContain('Exemplo fictício — nada é salvo');
    expect(content).toContain('isDemoDiagnostico &&');
  });

  it('passa isDemoDiagnostico para LeadPipeline', () => {
    expect(content).toContain('isDemoDiagnostico={isDemoDiagnostico}');
  });

  it('NÃO contém fetch(', () => {
    expect(content).not.toContain('fetch(');
  });

  it('NÃO contém localStorage', () => {
    expect(content).not.toContain('localStorage');
  });

  it('NÃO contém setInterval', () => {
    expect(content).not.toContain('setInterval');
  });

  it('empresa real: handlers reais (handleUpdateLead, handleDeleteLead, handleAddSampleLeads, handleMoveLead) passados para LeadPipeline', () => {
    expect(content).toContain('onUpdateLead={handleUpdateLead}');
    expect(content).toContain('onDeleteLead={handleDeleteLead}');
    expect(content).toContain('onAddSampleLeads={handleAddSampleLeads}');
    expect(content).toContain('onMoveLead={handleMoveLead}');
  });
});

describe('Etapa D3a - mensagens.tsx: isReadOnlyRole e isAdminRole dinâmicos, props demo', () => {
  const content = read('src/routes/mensagens.tsx');

  it('importa useSession e lê isViewerRole e canEditAgentConfig', () => {
    expect(content).toContain("from '../app/SessionProvider'");
    expect(content).toContain('isViewerRole');
    expect(content).toContain('canEditAgentConfig');
  });

  it('NÃO tem isReadOnlyRole={true} fixo (hardcoded)', () => {
    expect(content).not.toContain('isReadOnlyRole={true}');
  });

  it('NÃO tem isAdminRole={false} fixo (hardcoded)', () => {
    expect(content).not.toContain('isAdminRole={false}');
  });

  it('usa isReadOnlyRole={isDemoDiagnostico ? true : isViewerRole}', () => {
    expect(content).toContain('isReadOnlyRole={isDemoDiagnostico ? true : isViewerRole}');
  });

  it('usa isAdminRole={isDemoDiagnostico ? false : canEditAgentConfig}', () => {
    expect(content).toContain('isAdminRole={isDemoDiagnostico ? false : canEditAgentConfig}');
  });

  it('usa leads={isDemoDiagnostico ? [] : activeLeads}', () => {
    expect(content).toContain('leads={isDemoDiagnostico ? [] : activeLeads}');
  });

  it('passa isDemoDiagnostico para InboxPanel', () => {
    expect(content).toContain('isDemoDiagnostico={isDemoDiagnostico}');
  });

  it('passa demoConversations para InboxPanel', () => {
    expect(content).toContain('demoConversations={demoConversationsTyped}');
    // Ou demoConversations direto se não renomeou
    const hasTyped = content.includes('demoConversationsTyped');
    const hasDirect = content.includes('demoConversations=') && !hasTyped;
    expect(hasTyped || hasDirect).toBe(true);
  });

  it('demoConversations tem tipo InboxConversationSummary[]', () => {
    expect(content).toContain('InboxConversationSummary');
    expect(content).toContain('demoConversationsTyped: InboxConversationSummary[]');
  });

  it('NÃO contém fetch(', () => {
    expect(content).not.toContain('fetch(');
  });

  it('NÃO contém localStorage', () => {
    expect(content).not.toContain('localStorage');
  });

  it('NÃO contém setInterval', () => {
    expect(content).not.toContain('setInterval');
  });

  it('empresa real: handlers reais passados para InboxPanel', () => {
    expect(content).toContain('onSaveLead={handleSaveLead}');
    expect(content).toContain('onRefreshLeads={refreshActiveLeads}');
  });
});

describe('Etapa D3a - LeadPipeline.tsx: prop isDemoDiagnostico e WhatsApp desabilitado na demo', () => {
  const content = read('src/components/LeadPipeline.tsx');

  it('interface LeadPipelineProps tem isDemoDiagnostico opcional', () => {
    expect(content).toContain('isDemoDiagnostico?: boolean');
  });

  it('componente recebe isDemoDiagnostico com default false', () => {
    expect(content).toContain('isDemoDiagnostico = false');
  });

  it('botão WhatsApp na lista de leads: na demo mostra botão desabilitado "Disponível na conta real"', () => {
    expect(content).toContain('isDemoDiagnostico');
    expect(content).toContain('Disponível na conta real');
    expect(content).toContain('cursor-not-allowed');
  });

  it('botão WhatsApp no modal: na demo mostra botão desabilitado "Disponível na conta real"', () => {
    // Verifica se há dois lugares onde "Disponível na conta real" aparece
    const matches = content.match(/Disponível na conta real/g);
    expect(matches).not.toBeNull();
    expect(matches!.length).toBeGreaterThanOrEqual(2);
  });

  it('sem a prop isDemoDiagnostico, componente se comporta igual a antes (default false)', () => {
    expect(content).toContain('isDemoDiagnostico = false');
  });
});