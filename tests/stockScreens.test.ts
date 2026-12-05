import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const read = (f: string) => fs.readFileSync(path.join(process.cwd(), f), 'utf8');
const painel = read('src/components/stock/StockPanel.tsx');
const demoStart = painel.indexOf('if (isDemoDiagnostico)');
const authIdx = painel.indexOf('if (!isAuthenticatedWorkspace)');
const ramoDemo = painel.slice(demoStart, authIdx);

describe('Etapa 6g - Estoque no visual novo', () => {
  it('usa os componentes do tema', () => {
    for (const nome of ['Badge', 'Button', 'Card', 'EmptyState', 'Input', 'Modal', 'PageHeading', 'SearchInput', 'Select', 'Table', 'Tabs']) {
      expect(painel).toContain(`/ui/custom/${nome}'`);
    }
    expect(painel).toContain("from '../ui/StatCard'");
    expect(painel).toContain('<PageHeading');
    expect(painel).toContain('subtitle="Entradas, saídas e saldo"');
  });

  it('tem as duas abas pedidas e o painel da aba', () => {
    expect(painel).toContain("label: 'Em estoque'");
    expect(painel).toContain("label: 'Histórico de movimentos'");
    expect(painel).toContain('<Tabs');
    expect(painel).toContain('role="tabpanel"');
  });

  it('janelas de movimento e renomear saem por portal, e os erros ficam dentro da janela', () => {
    expect(painel).toContain('createPortal(');
    expect(painel).toContain('document.body');
    expect(painel).toContain('setMoveError(');
    expect(painel).toContain('setEditError(');
    expect(painel).toContain('Saldo insuficiente: há ');
  });

  it('mantém as regras do estoque e as permissões', () => {
    expect(painel).toContain('parseStockQuantityInput(moveQty)');
    expect(painel).toContain("if (moveKind === 'out' && quantity > item.balance)");
    expect(painel).toContain("currentWorkspaceRole === 'company_admin'");
    expect(painel).toContain("currentWorkspaceRole === 'company_agent'");
    expect(painel).toContain('canManage &&');
    expect(painel).toContain('Só administradores e atendentes da empresa podem ver o estoque.');
    expect(painel).toContain('Entre com uma empresa para ver o estoque.');
    expect(painel).toContain('A unidade não pode ser trocada depois de cadastrado.');
  });

  it('não inventa dado que o app não tem (categoria, código, custo, valor em estoque)', () => {
    for (const proibido of ['Categoria', 'Custo unitário', 'Valor em estoque', 'Exportar', 'Comiss']) {
      expect(painel).not.toContain(proibido);
    }
  });

  it('ramo demo: selo, botões e abas desabilitados, sem rede nem armazenamento', () => {
    expect(demoStart).toBeGreaterThan(-1);
    expect(demoStart).toBeLessThan(authIdx);
    expect(ramoDemo).toContain('Exemplo fictício — nada é salvo');
    expect(ramoDemo).toContain('Disponível na conta real');
    expect(ramoDemo).toContain('disabled');
    expect(ramoDemo).toContain('Estoque baixo');
    for (const proibido of ['fetch(', 'localStorage', 'setInterval', 'Math.random', 'mock', 'createStockItemRequest', 'addStockMovementRequest']) {
      expect(ramoDemo).not.toContain(proibido);
    }
  });

  it('todos os hooks ficam antes do ramo demo (regra 14)', () => {
    const depois = painel.slice(demoStart);
    expect(/\buse(State|Effect|Memo|Callback|Ref)\(/.test(depois)).toBe(false);
  });

  it('dinheiro e quantidade sem float, sem VITE_ e sem armazenamento local', () => {
    expect(/parseFloat|toFixed\(|VITE_|localStorage|sessionStorage|setInterval/.test(painel)).toBe(false);
  });
});
