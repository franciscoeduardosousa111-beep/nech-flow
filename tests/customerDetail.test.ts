import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const ficha = fs.readFileSync(path.join(process.cwd(), 'src/components/customers/CustomerDetailPanel.tsx'), 'utf8');

describe('Etapa 6b-2 - ficha do cliente no visual novo', () => {
  it('usa os componentes do tema', () => {
    for (const nome of ['Tabs', 'Card', 'Badge', 'Button', 'EmptyState']) {
      expect(ficha).toContain(`<${nome}`);
    }
    expect(ficha).toContain('ariaLabel="Seções da ficha"');
  });

  it('as abas continuam vindo do setor e das permissões', () => {
    expect(ficha).toContain('items={sortedTabs.map(([key, label]) => ({ id: key, label }))}');
    expect(ficha).toContain("{tab === 'debitos' && canSeeDebits &&");
    expect(ficha).toContain("{tab === 'orcamentos' && canSeeQuotes &&");
  });

  it('a aba Documentos tem conteúdo, só para quem pode ver documentos', () => {
    const inicio = ficha.indexOf("{tab === 'documentos' && canSeeDocuments &&");
    expect(inicio).toBeGreaterThan(-1);
    const bloco = ficha.slice(inicio, ficha.indexOf("{tab === 'imagens'", inicio));
    expect(bloco).toContain('<CustomerDocuments');
    expect(bloco).toContain('readOnly={readOnly}');
  });

  it('arquivar só para quem pode escrever', () => {
    expect(ficha).toContain('{canWrite && !customer.anonymized && (');
    expect(ficha).toContain("void save({ status: customer.status === 'active' ? 'archived' : 'active' })");
  });
});
