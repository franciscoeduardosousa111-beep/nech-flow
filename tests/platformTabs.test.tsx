import { readFileSync } from 'fs';
import { describe, it, expect } from 'vitest';

const file = readFileSync('src/components/CentralAdminPanel.tsx', 'utf-8');

describe('platformTabs — botões e etiquetas das outras abas', () => {
  it('NÃO contém classes antigas de botões crus', () => {
    const oldClasses = [
      'rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 cursor-pointer',
      'cursor-pointer rounded-lg bg-indigo-600 px-3 py-1.5 text-xs',
      'rounded-xl bg-indigo-600 px-4 py-2 font-semibold text-white hover:bg-indigo-700 cursor-pointer',
      'rounded-full px-2.5 py-0.5 font-semibold',
      'inline-flex items-center gap-1 rounded-xl border border-gray-200 bg-white px-3 py-1.5 text-xs font-semibold text-gray-700 hover:bg-gray-50',
      'bg-indigo-100 px-2 py-0.5 text-\\[10px\\] font-medium text-indigo-700',
    ];
    for (const cls of oldClasses) {
      expect(file).not.toContain(cls);
    }
  });

  it('CONTÉM handlers e textos intactos', () => {
    const required = [
      'handleSaveModulePrice(row.module_key, { monthly_price_brl: value })',
      'parseBRLInput(draft)',
      'savingPriceKey === row.module_key',
      'handleReplySupport(req.id)',
      'setReplyTargetId(req.id)',
      'loadDemoLeads',
      'navigator.clipboard.writeText(msg)',
      'Mensagem copiada para a área de transferência.',
      'setSelectedDetail(null)',
      'onGoToLogin',
      'setUseDemoMode(true)',
      'handleOpenWhatsApp(lead.whatsapp)',
      'Usar padrão do setor',
      '{/* Create Company Form */}',
    ];
    for (const text of required) {
      expect(file).toContain(text);
    }
  });

  it('CONTÉM textos dos botões e etiquetas', () => {
    const texts = [
      'Salvar valor',
      'Registrar Pagamento',
      'Responder',
      'Enviar',
      'Resolvido',
      'Em atendimento',
      'Aberto',
      'Tentar novamente',
      'Copiar',
      'Fechar',
      'Ir para Tela de Login',
      'Ver demonstração da Plataforma',
    ];
    for (const t of texts) {
      expect(file).toContain(t);
    }
  });

  it('CONTÉM tons dos Badges', () => {
    const tones = ['tone="success"', 'tone="info"', 'tone="warning"', 'tone="brand"'];
    for (const t of tones) {
      expect(file).toContain(t);
    }
  });

  it('CONTÉM flex-wrap no cabeçalho do cartão Empresas', () => {
    expect(file).toContain('flex flex-wrap items-center justify-between gap-2 border-b border-gray-100 px-6 py-5');
  });

  it('botão WhatsApp continua cru (bg-green-600)', () => {
    expect(file).toContain('bg-green-600');
  });

  it('CONTÉM textos que não devem ter sido removidos', () => {
    const keep = [
      'Módulos cobrados à parte',
      'Total mensal de referência',
      'ariaLabel="Seções da Plataforma"',
    ];
    for (const t of keep) {
      expect(file).toContain(t);
    }
  });

  it('botão do cabeçalho continua alternando a demonstração', () => {
    expect(file).toContain('setUseDemoMode((v) => !v)');
    expect(file).toContain('Fechar Demonstração');
  });

  it('NÃO contém console.log, localStorage, sessionStorage', () => {
    expect(file).not.toContain('console.log');
    expect(file).not.toContain('localStorage');
    expect(file).not.toContain('sessionStorage');
  });
});