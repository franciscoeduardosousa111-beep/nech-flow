import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const read = (f: string) => fs.readFileSync(path.join(process.cwd(), f), 'utf8');
const funil = read('src/components/LeadPipeline.tsx');
const quadro = funil.slice(funil.indexOf('{/* Kanban Board Columns */}'), funil.indexOf('{/* Lead Detail Modal */}'));

describe('Etapa 6d-2 - Vendas: colunas e cartões no visual novo', () => {
  it('usa o Badge do tema para a contagem da coluna e para o selo Widget', () => {
    expect(funil).toContain("from './ui/custom/Badge'");
    expect(quadro).toContain('<Badge>{colLeads.length}</Badge>');
    expect(quadro).toContain('<Badge tone="brand">Widget</Badge>');
  });

  it('a coluna tem fundo cinza claro e destaque tracejado ao arrastar', () => {
    expect(quadro).toContain('bg-gray-100 border-2 rounded-[20px]');
    expect(quadro).toContain("'border-dashed border-indigo-500'");
    expect(quadro).not.toContain('col.bgHeader');
  });

  it('os títulos e as 4 etapas continuam os mesmos', () => {
    expect(funil).toContain("title: 'Leads Frios (Curiosidade)'");
    expect(funil).toContain("title: 'Leads Mornos (Interesse)'");
    expect(funil).toContain("title: 'Leads Quentes (Cotação)'");
    expect(funil).toContain("title: 'Prontos para Comprar'");
    expect(quadro).toContain('{col.title}');
    expect(quadro).toContain('Nenhum lead nesta etapa.');
  });

  it('arrastar e soltar seguem iguais e só valem para quem pode editar', () => {
    expect(quadro).toContain('draggable={!isReadOnlyRole}');
    expect(quadro).toContain("e.dataTransfer.setData('text/plain', lead.id)");
    expect(quadro).toContain("void moveLead(e.dataTransfer.getData('text/plain'), col.id as LeadTemperature)");
    expect(quadro).toContain('if (isReadOnlyRole) return;');
    expect(quadro).toContain('onClick={() => setSelectedLead(lead)}');
  });

  it('o cartão mostra o valor em destaque, o interesse e a necessidade', () => {
    expect(quadro).toContain('text-sm font-bold text-gray-900');
    expect(quadro).toContain("lead.produtoInteresse || 'Não especificado'");
    expect(quadro).toContain('{lead.necessidade && (');
    expect(quadro).toContain("lead.origem === 'web_widget'");
  });

  it('WhatsApp (travado na demo) e lixeira (só para quem edita) continuam', () => {
    expect(quadro).toContain('buildLeadWhatsAppLink(');
    expect(quadro).toContain('if (isDemoDiagnostico) {');
    expect(quadro).toContain('Disponível na conta real');
    expect(quadro).toContain('cursor-not-allowed');
    expect(quadro).toContain('{!isReadOnlyRole && (');
    expect(quadro).toContain('onDeleteLead(lead.id)');
    expect(quadro).toContain('e.stopPropagation()');
  });

  it('o grid continua com 1, 2 e 4 colunas e o quadro não faz rede nem usa armazenamento', () => {
    expect(quadro).toContain('grid-cols-1 md:grid-cols-2 xl:grid-cols-4');
    expect(quadro).not.toContain('fetch(');
    expect(quadro).not.toContain('localStorage');
    expect(quadro).not.toContain('setInterval');
  });
});
