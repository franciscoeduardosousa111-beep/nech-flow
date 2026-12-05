import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const tela = fs.readFileSync(path.join(process.cwd(), 'src/components/customers/CustomersPanel.tsx'), 'utf8');

describe('Etapa 6b-1 - lista de clientes no visual novo', () => {
  it('usa os componentes do tema', () => {
    for (const nome of ['PageHeading', 'SearchInput', 'Table', 'EmptyState', 'Badge', 'Button', 'Card']) {
      expect(tela).toContain(`<${nome}`);
    }
  });

  it('só quem pode escrever vê o botão de novo cadastro', () => {
    expect(tela).toContain('canWrite ? (');
    expect(tela).toContain('{creating && canWrite && (');
    expect(tela).not.toMatch(/canWrite =[^;]*company_viewer/);
  });

  it('mantém busca, filtro, paginação e ficha', () => {
    expect(tela).toContain('fetchCustomers(authAccessToken, activeCompanyId, { q, status, page })');
    expect(tela).toContain('aria-label="Filtrar por situação"');
    expect(tela).toContain('Anterior');
    expect(tela).toContain('Próxima');
    expect(tela).toContain('Abrir ficha de');
  });
});
