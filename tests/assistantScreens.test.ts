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
