import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const read = (f: string) => fs.readFileSync(path.join(process.cwd(), f), 'utf8');
const objecoes = read('src/components/ObjectionLab.tsx');
const simulador = read('src/components/ChatSimulator.tsx');

describe('Etapa 6h-2a - Objeções e Simulador no visual novo', () => {
  it('Objeções usa os componentes do tema', () => {
    for (const nome of ['Button', 'Card', 'Input', 'EmptyState']) {
      expect(objecoes).toContain(`/ui/custom/${nome}'`);
    }
    expect(objecoes).toContain('<Card');
    expect(objecoes).toContain('<Button');
  });

  it('Simulador usa os componentes do tema', () => {
    for (const nome of ['Button', 'Card', 'Input', 'Modal']) {
      expect(simulador).toContain(`/ui/custom/${nome}'`);
    }
    expect(simulador).toContain('<Card');
    expect(simulador).toContain('<Button');
  });

  it('Objeções: a lógica de chamada ao servidor continua a mesma', () => {
    expect(objecoes).toContain("fetch('/api/chat'");
    expect(objecoes).toContain("fetch('/api/test-configs'");
    expect(objecoes).toContain("errBody?.code === 'CONFIG_NOT_FOUND'");
    expect(objecoes).toContain('businessId: targetBusinessId');
    expect(objecoes).toContain('2.000 caracteres');
  });

  it('Simulador: a lógica de chamada ao servidor e de permissões continua a mesma', () => {
    expect(simulador).toContain("fetch('/api/chat'");
    expect(simulador).toContain("fetch('/api/test-configs'");
    expect(simulador).toContain('Bearer ${authAccessToken}');
    expect(simulador).toContain('{ companyId: activeCompanyId, messages: payloadMessages }');
    expect(simulador).toContain('!isReadOnlyRole &&');
    expect(simulador).toContain('slice(-30)');
    expect(simulador).toContain('maxLength={2000}');
  });

  it('Simulador: a janela de transbordo é um Modal do tema desenhado por portal', () => {
    expect(simulador).toContain("import { createPortal } from 'react-dom'");
    expect(simulador).toContain('<Modal');
    expect(simulador).toContain('document.body');
    expect(simulador).toContain('isOpen={showHandoverModal}');
    expect(simulador).not.toContain('fixed inset-0');
    expect(simulador).not.toContain('AnimatePresence');
  });

  it('WhatsApp só por clique do usuário (link wa.me), sem timer de envio', () => {
    for (const src of [objecoes, simulador]) {
      expect(src).not.toContain('setInterval');
      expect(src).not.toContain('window.open');
    }
    expect((simulador.match(/https:\/\/wa\.me\/55/g) || []).length).toBe(2);
    expect(simulador).toContain('target="_blank"');
  });

  it('nenhum dos dois lê armazenamento do navegador nem chave privada', () => {
    for (const src of [objecoes, simulador]) {
      expect(src).not.toContain('localStorage');
      expect(src).not.toContain('sessionStorage');
      expect(src).not.toContain('VITE_');
    }
  });

  it('botões soltos têm type explícito (nenhum <button sem type)', () => {
    for (const src of [objecoes, simulador]) {
      const semType = (src.match(/<button\b(?![^>]*\btype=)/g) || []).length;
      expect(semType).toBe(0);
    }
  });
});

const editor = read('src/components/BusinessEditor.tsx');

describe('Etapa 6h-2b - Configuração (BusinessEditor) no visual novo', () => {
  it('usa os componentes do tema', () => {
    for (const nome of ['Button', 'Card', 'Input', 'Modal']) {
      expect(editor).toContain(`/ui/custom/${nome}'`);
    }
    expect(editor).toContain('<Card');
    expect(editor).toContain('<Button');
    expect(editor).toContain('<Input');
  });

  it('a lógica de salvar, gerar com IA e importar continua a mesma', () => {
    expect(editor).toContain("fetch('/api/test-configs'");
    expect(editor).toContain("fetch('/api/generate-business-preset'");
    expect(editor).toContain('nicheDescription: aiPromptInput');
    expect(editor).toContain('? await onSaveCompanyConfig(formData)');
    expect(editor).toContain(': await registerSandboxConfigOnServer(formData)');
    expect(editor).toContain('if (isConfigReadOnly) return;');
    expect(editor).toContain('Modelo carregado nos campos. Clique em Salvar para aplicar ao atendente.');
    expect(editor).toContain('sandbox_${candidate.id}_${Date.now()}');
  });

  it('os 18 campos da base continuam ligados ao estado', () => {
    const campos = [
      'nomeEmpresa', 'nicho', 'slogan', 'tomDeVoz', 'produtosServicos', 'precos', 'promocoes',
      'formasPagamento', 'horarios', 'endereco', 'prazos', 'garantias', 'politicaTroca',
      'whatsapp', 'instagram', 'linkPagamento', 'atendimentoHumano', 'perguntasFrequentes',
    ];
    for (const c of campos) {
      const viaCampo = editor.includes(`'${c}'`) && (editor.includes(`textField('`) || editor.includes('TextAreaField'));
      expect(viaCampo, c).toBe(true);
      const ligado = new RegExp(`handleFieldChange\\('${c}'|, '${c}'`).test(editor);
      expect(ligado, c).toBe(true);
    }
  });

  it('visualizador: todo campo respeita isConfigReadOnly e continua legível', () => {
    expect(editor).toContain('disabled={isConfigReadOnly}');
    expect(editor).toContain('disabled:!opacity-100');
    expect(editor).toContain('Seu perfil só pode consultar a base de conhecimento.');
    expect(editor).not.toContain('disabled:opacity-50 px-4'); // botão cru antigo sumiu
  });

  it('a janela de importar JSON é um Modal do tema por portal e não fecha ao clicar no fundo', () => {
    expect(editor).toContain("import { createPortal } from 'react-dom'");
    expect(editor).toContain('isOpen={showImportModal}');
    expect(editor).toContain('closeOnOverlayClick={false}');
    expect(editor).toContain('document.body');
    expect(editor).not.toContain('fixed inset-0');
  });

  it('não lê armazenamento do navegador, não usa chave privada nem timer de envio', () => {
    expect(editor).not.toContain('localStorage');
    expect(editor).not.toContain('sessionStorage');
    expect(editor).not.toContain('VITE_');
    expect(editor).not.toContain('setInterval');
  });

  it('todo <button> tem type explícito', () => {
    expect((editor.match(/<button\b(?![^>]*\btype=)/g) || []).length).toBe(0);
  });
});
