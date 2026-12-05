import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const read = (f: string) => fs.readFileSync(path.join(process.cwd(), f), 'utf8');
const painel = read('src/components/InboxPanel.tsx');
const rota = read('src/routes/mensagens.tsx');
const tela = painel.slice(painel.indexOf('<PageHeading title="Mensagens"'));
const esquerda = tela.slice(tela.indexOf('{/* LEFT COLUMN'), tela.indexOf('{/* CENTER COLUMN'));
const centro = tela.slice(tela.indexOf('{/* CENTER COLUMN'), tela.indexOf('{/* RIGHT COLUMN'));
const direita = tela.slice(tela.indexOf('{/* RIGHT COLUMN'));

describe('Etapa 6e - Mensagens: cabeçalho e lista de conversas', () => {
  it('usa PageHeading, Card, Button, Input, SearchInput, Select, Badge e EmptyState do tema', () => {
    for (const nome of ['Badge', 'Button', 'Card', 'EmptyState', 'Input', 'PageHeading', 'SearchInput', 'Select']) {
      expect(painel).toContain(`from './ui/custom/${nome}'`);
    }
    expect(tela).toContain('subtitle="Relacionamento em cada conversa"');
    expect(esquerda).toContain('<SearchInput');
    expect(esquerda).toContain('<EmptyState');
    expect(esquerda).toContain('<Badge');
  });

  it('o botão "Nova" e o formulário só existem para quem pode editar fora da demo', () => {
    expect(esquerda).toContain('!isReadOnlyRole && !demoMode && (');
    expect(esquerda).toContain('onSubmit={handleCreateConversation}');
    expect(esquerda).toContain('setShowNewConvModal((v) => !v)');
    expect(esquerda).toContain('placeholder="Nome do cliente"');
    expect(esquerda).toContain('placeholder="Telefone (opcional)"');
  });

  it('a busca e os filtros continuam ligados aos mesmos estados e opções', () => {
    expect(esquerda).toContain('value={searchQuery}');
    expect(esquerda).toContain('onChange={setSearchQuery}');
    expect(esquerda).toContain('setStatusFilter(e.target.value as any)');
    expect(esquerda).toContain('setPeriodFilter(e.target.value as any)');
    for (const v of ["'waiting_human'", "'in_human_care'", "'resolved'", "'today'", "'7d'", "'30d'"]) {
      expect(esquerda).toContain(v);
    }
  });

  it('cada conversa seleciona pelo mesmo estado e mostra canal e situação', () => {
    expect(esquerda).toContain('setSelectedConvId(conv.id)');
    expect(esquerda).toContain("aria-current={isSelected ? 'true' : undefined}");
    expect(esquerda).toContain("'🌐 Widget Site' : '💬 Simulador'");
    expect(esquerda).toContain('Nenhuma conversa encontrada');
  });

  it('avisos da demo, do sandbox e de erro continuam', () => {
    expect(tela).toContain('Exemplo fictício — nada é salvo');
    expect(tela).toContain('Modo Sandbox Local');
    expect(tela).toContain('{errorMsg && (');
    expect(tela).toContain('{noticeMsg && (');
  });
});

describe('Etapa 6e - Mensagens: conversa (coluna central)', () => {
  it('os botões de controle chamam as mesmas funções e só aparecem para quem edita fora da demo', () => {
    expect(centro).toContain('!isReadOnlyRole && !demoMode ? (');
    expect(centro).toContain('onClick={handleReleaseToAi}');
    expect(centro).toContain('onClick={handleTakeoverHuman}');
    expect(centro).toContain('onClick={handleResolveConversation}');
    for (const t of ['Reabrir para IA', 'Devolver para IA', 'Assumir Atendimento', 'Concluir', 'Somente leitura']) {
      expect(centro).toContain(t);
    }
  });

  it('as mensagens mostram quem falou: cliente, atendente humano ou atendente IA', () => {
    expect(centro).toContain("msg.sender_type === 'contact'");
    expect(centro).toContain("msg.sender_type === 'human_agent'");
    expect(centro).toContain('Atendente Humano');
    expect(centro).toContain('Atendente IA');
    expect(centro).toContain('(Contingência)');
  });

  it('o envio continua bloqueado na demo, para visualizador e em conversa concluída', () => {
    expect(centro).toContain('onSubmit={handleSendMessage}');
    expect(centro).toContain("isReadOnlyRole || isSending || selectedDetail.conversation.status === 'resolved' || demoMode");
    expect(centro).toContain("!messageInput.trim()");
    expect(centro).toContain("Modo demonstração: envio de mensagens indisponível");
    expect(centro).toContain('Responder como Humano');
    expect(centro).toContain('Simular Mensagem do Cliente');
    expect(centro).toContain("{isSending ? 'Enviando...' : 'Enviar'}");
  });
});

describe('Etapa 6e - Mensagens: contato e CRM (coluna direita)', () => {
  it('mostra contato, lead no CRM e histórico; LGPD só para administrador de empresa real', () => {
    expect(direita).toContain('Dados do Contato');
    expect(direita).toContain('Lead no CRM');
    expect(direita).toContain('Notas e Alterações');
    expect(direita).toContain('isAuthenticatedWorkspace && isAdminRole && (');
    expect(direita).toContain('onClick={handleAnonymizeContact}');
    expect(direita).toContain('Nenhum lead qualificado vinculado ainda.');
  });

  it('a observação só existe para quem edita fora da demo e continua salvando pela mesma função', () => {
    expect(direita).toContain('!isReadOnlyRole && !demoMode && (');
    expect(direita).toContain('onSubmit={handleAddNote}');
    expect(direita).toContain('htmlFor="inbox-observacao"');
    expect(direita).toContain('id="inbox-observacao"');
    expect(direita).toContain('disabled={!noteInput.trim()}');
    expect(direita).toContain('Modo demonstração: anotações não são salvas');
  });

  it('a temperatura do lead aparece com Badge', () => {
    expect(direita).toContain("linkedLead.temperatura === 'FRIO'");
    expect(direita).toContain('{linkedLead.temperatura}');
  });
});

describe('Etapa 6e - Mensagens: o que não pode mudar', () => {
  it('a rota continua passando os mesmos dados e permissões', () => {
    expect(rota).toContain('isReadOnlyRole={isDemoDiagnostico ? true : isViewerRole}');
    expect(rota).toContain('isAdminRole={isDemoDiagnostico ? false : canEditAgentConfig}');
    expect(rota).toContain('isDemoDiagnostico={isDemoDiagnostico}');
    expect(rota).toContain('demoConversations={demoConversationsTyped}');
  });

  it('a tela nova não faz rede, não usa armazenamento e não cria envio automático', () => {
    expect(tela).not.toContain('fetch(');
    expect(tela).not.toContain('localStorage');
    expect(tela).not.toContain('setInterval');
    expect(tela).not.toContain('wa.me');
  });
});
