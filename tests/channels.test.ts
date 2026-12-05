import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { CHANNEL_TABS, isChannelTab } from '../src/app/channelTabs';

const read = (f: string) => fs.readFileSync(path.join(process.cwd(), f), 'utf8');
const painel = read('src/components/ChannelsPanel.tsx');
const widget = read('src/components/WidgetChannelPanel.tsx');
const rota = read('src/routes/integracoes.tsx');
const layout = read('src/app/AppLayout.tsx');

describe('Etapa 6i - Canais e integrações', () => {
  it('as três abas, na ordem do plano: Site, Webhooks, WhatsApp', () => {
    expect(CHANNEL_TABS.map((t) => t.label)).toEqual(['Site', 'Webhooks', 'WhatsApp']);
    expect(isChannelTab('site')).toBe(true);
    expect(isChannelTab('webhooks')).toBe(true);
    expect(isChannelTab('whatsapp')).toBe(true);
    expect(isChannelTab('outra')).toBe(false);
    expect(isChannelTab(null)).toBe(false);
  });

  it('o módulo das abas é puro (sem rede, armazenamento ou timer)', () => {
    const puro = read('src/app/channelTabs.ts');
    for (const proibido of ['fetch(', 'localStorage', 'sessionStorage', 'setInterval', 'VITE_', 'parseFloat', 'toFixed(']) {
      expect(puro).not.toContain(proibido);
    }
  });

  it('a rota monta o ChannelsPanel com as mesmas props de antes', () => {
    expect(rota).toContain('<ChannelsPanel');
    expect(rota).toContain('businessConfig={activeBusinessConfig}');
    expect(rota).toContain('authAccessToken={isAuthenticatedWorkspace ? authAccessToken : null}');
    expect(rota).toContain('activeCompanyId={isAuthenticatedWorkspace ? activeCompanyId : null}');
    expect(rota).toContain('isAdminRole={canEditAgentConfig}');
  });

  it('o painel usa o tema, reusa os painéis existentes e mantém o Site montado', () => {
    for (const nome of ['Badge', 'Card', 'PageHeading', 'Tabs']) {
      expect(painel).toContain(`/ui/custom/${nome}'`);
    }
    expect(painel).toContain('title="Canais e integrações"');
    expect(painel).toContain('<WidgetChannelPanel');
    expect(painel).toContain('<WebhookConfigPanel');
    expect(painel).toContain("hidden={activeTab !== 'site'}");
  });

  it('a aba WhatsApp é só informativa: sem botão, sem fetch e sem envio automático', () => {
    const info = painel.slice(painel.indexOf('function WhatsAppInfo'), painel.indexOf('export function ChannelsPanel'));
    expect(info).toContain('Informativo');
    expect(info).toContain('O envio é sempre manual');
    expect(info).toContain('to="/prompt"');
    for (const proibido of ['fetch(', '<button', '<Button', 'wa.me', 'window.open', 'setInterval', 'localStorage']) {
      expect(info).not.toContain(proibido);
    }
  });

  it('o painel do Site usa o tema e a lógica de rede continua a mesma', () => {
    for (const nome of ['Badge', 'Button', 'Card', 'Input', 'Select', 'Toggle']) {
      expect(widget).toContain(`/ui/custom/${nome}'`);
    }
    expect(widget).toContain('/widget-channel`');
    expect(widget).toContain("method: 'PUT'");
    expect(widget).toContain('regenerateWidgetId');
    expect(widget).toContain('/api/sandbox-widget/channel');
    expect(widget).toContain('if (!isAdminRole) return;');
    expect(widget).toContain('data-nech-widget="${widgetId}"');
    // o cabeçalho da página agora é do ChannelsPanel, não mais do painel do Site
    expect(widget).not.toContain('<h2 className="font-display text-3xl');
  });

  it('o painel do Site não guarda nada no navegador nem lê chave privada', () => {
    for (const proibido of ['localStorage', 'sessionStorage', 'VITE_', 'setInterval']) {
      expect(widget).not.toContain(proibido);
    }
  });

  it('todo <button> tem type explícito nos dois arquivos', () => {
    for (const src of [painel, widget]) {
      expect((src.match(/<button\b(?![^>]*\btype=)/g) || []).length).toBe(0);
    }
  });

  it('o item do menu foi renomeado, continua só fora da demo e mantém o módulo de mensagens', () => {
    expect(layout).toContain("label: 'Canais e integrações', to: '/integracoes'");
    expect(layout).not.toContain("label: 'Widget do site'");
    expect(layout).toContain("temModulo(verticalData, 'mensagens') && !isDemoDiagnostico");
    expect(read('src/app/breadcrumbTitle.ts')).toContain("'/integracoes': 'Canais e integrações'");
  });
});
