import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const read = (f: string) => fs.readFileSync(path.join(process.cwd(), f), 'utf8');
const funil = read('src/components/LeadPipeline.tsx');
const modal = funil.slice(funil.indexOf('{/* Lead Detail Modal */}'));

describe('Etapa 6d-3 - Vendas: modal do lead no visual novo', () => {
  it('usa o Modal e o Select do tema, desenhados por portal no corpo da página', () => {
    expect(funil).toContain("from 'react-dom'");
    expect(funil).toContain("from './ui/custom/Modal'");
    expect(funil).toContain("from './ui/custom/Select'");
    expect(modal).toContain('createPortal(');
    expect(modal).toContain('<Modal');
    expect(modal).toContain('document.body');
    expect(modal).toContain('onClose={() => setSelectedLead(null)}');
    expect(modal).toContain('title={selectedLead.nome}');
  });

  it('a temperatura continua chamando moveLead e fica bloqueada para quem só lê', () => {
    expect(modal).toContain('id="lead-temperatura"');
    expect(modal).toContain('disabled={isReadOnlyRole}');
    expect(modal).toContain('void moveLead(selectedLead.id, e.target.value as LeadTemperature)');
    for (const v of ['FRIO', 'MORNO', 'QUENTE', 'PRONTO']) expect(modal).toContain(`value: '${v}'`);
  });

  it('mostra os mesmos campos, com texto de apoio quando estão vazios', () => {
    expect(modal).toContain('Produto de Interesse:');
    expect(modal).toContain("selectedLead.produtoInteresse || 'Não especificado'");
    expect(modal).toContain("selectedLead.necessidade || 'Não registrada'");
    expect(modal).toContain('selectedLead.ultimaMensagem ? (');
    expect(modal).toContain('Não registrada');
    expect(modal).toContain('{moveError && (');
  });

  it('"Excluir Lead" só aparece para quem edita e continua excluindo e fechando', () => {
    expect(modal).toContain('isReadOnlyRole ? (');
    expect(modal).toContain('variant="danger"');
    expect(modal).toContain('onDeleteLead(selectedLead.id);');
    expect(modal).toContain('setSelectedLead(null);');
    expect(modal).toContain('Excluir Lead');
  });

  it('WhatsApp: só abre por clique, fica travado na demo e avisa quando não há telefone', () => {
    expect(modal).toContain('buildLeadWhatsAppLink(');
    expect(modal).toContain('Lead sem telefone válido');
    expect(modal).toContain('if (isDemoDiagnostico) {');
    expect(modal).toContain('Disponível na conta real');
    expect(modal).toContain('href={link}');
    expect(modal).toContain('Abrir Conversa no WhatsApp');
    expect(modal).not.toContain('window.open(');
  });

  it('o modal não faz rede nem usa armazenamento', () => {
    expect(modal).not.toContain('fetch(');
    expect(modal).not.toContain('localStorage');
    expect(modal).not.toContain('setInterval');
  });
});
