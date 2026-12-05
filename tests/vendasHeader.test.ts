import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const read = (f: string) => fs.readFileSync(path.join(process.cwd(), f), 'utf8');
const funil = read('src/components/LeadPipeline.tsx');
const rota = read('src/routes/vendas.tsx');
const cabecalho = funil.slice(funil.indexOf('{/* Cabeçalho da página */}'), funil.indexOf('{/* Kanban Board Columns */}'));

describe('Etapa 6d-1 - Vendas: cabeçalho, busca e contadores no visual novo', () => {
  it('usa PageHeading, Button, Card e SearchInput do tema', () => {
    expect(funil).toContain("from './ui/custom/PageHeading'");
    expect(funil).toContain("from './ui/custom/Button'");
    expect(funil).toContain("from './ui/custom/Card'");
    expect(funil).toContain("from './ui/custom/SearchInput'");
    expect(cabecalho).toContain('<PageHeading');
    expect(cabecalho).toContain('<SearchInput');
    expect(cabecalho).toContain('<Card');
  });

  it('o título continua "Vendas" e o texto do protótipo aparece no subtítulo', () => {
    expect(cabecalho).toContain('title="Vendas"');
    expect(cabecalho).toContain('Cada oportunidade, no seu tempo');
  });

  it('"Adicionar Leads Demo" só aparece fora do modo somente leitura e chama onAddSampleLeads', () => {
    expect(cabecalho).toContain('!isReadOnlyRole && (');
    expect(cabecalho).toContain('onClick={onAddSampleLeads}');
    expect(cabecalho).toContain('Adicionar Leads Demo');
  });

  it('"Exportar CSV" continua chamando exportLeadsCsv', () => {
    expect(cabecalho).toContain('onClick={exportLeadsCsv}');
    expect(cabecalho).toContain('Exportar CSV');
  });

  it('a busca continua filtrando por nome, telefone e produto, e os contadores seguem iguais', () => {
    expect(cabecalho).toContain('value={searchTerm}');
    expect(cabecalho).toContain('onChange={setSearchTerm}');
    expect(cabecalho).toContain('Total de Leads:');
    expect(cabecalho).toContain('Quentes/Prontos:');
    expect(funil).toContain('l.nome.toLowerCase().includes(searchTerm.toLowerCase())');
    expect(funil).toContain('l.telefone.includes(searchTerm)');
    expect(funil).toContain('l.produtoInteresse.toLowerCase().includes(searchTerm.toLowerCase())');
  });

  it('as colunas, os cartões e o modal ficaram como estavam (títulos, arrastar e soltar, WhatsApp)', () => {
    expect(funil).toContain("title: 'Leads Frios (Curiosidade)'");
    expect(funil).toContain("title: 'Leads Mornos (Interesse)'");
    expect(funil).toContain("title: 'Leads Quentes (Cotação)'");
    expect(funil).toContain("title: 'Prontos para Comprar'");
    expect(funil).toContain('draggable={!isReadOnlyRole}');
    expect(funil).toContain('buildLeadWhatsAppLink(');
    expect((funil.match(/Disponível na conta real/g) ?? []).length).toBeGreaterThanOrEqual(2);
  });

  it('a rota continua passando os mesmos dados e permissões', () => {
    expect(rota).toContain('const leads = isDemoDiagnostico ? demoLeads : activeLeads;');
    expect(rota).toContain('isReadOnlyRole={isDemoDiagnostico ? true : isViewerRole}');
    expect(rota).toContain('Exemplo fictício — nada é salvo');
    expect(rota).toContain('onMoveLead={handleMoveLead}');
  });

  it('o cabeçalho novo não faz rede nem usa armazenamento', () => {
    expect(cabecalho).not.toContain('fetch(');
    expect(cabecalho).not.toContain('localStorage');
    expect(cabecalho).not.toContain('setInterval');
  });
});
