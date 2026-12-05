/**
 * Testes para a Etapa D2 — Clientes, Agenda, Financeiro e Estoque da demonstração
 * Vitest — roda com npm run test:demo-telas
 */

import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import {
  buildSectorSample,
  SectorSampleData,
} from '../src/demo/sampleData';
import {
  verticals,
  verticalList,
  temModulo,
  VerticalKey,
} from '../src/config/verticals';

const read = (f: string) => fs.readFileSync(path.join(process.cwd(), f), 'utf8');

describe('Etapa D2 - buildSectorSample: clientes, agenda, financeiro, estoque por setor', () => {
  const setores = verticalList.map((v) => v.id);

  it('todos os 10 setores devolvem clientes não vazios (4 cada)', () => {
    for (const chave of setores) {
      const data = buildSectorSample(chave as VerticalKey);
      expect(data.clientes).toBeDefined();
      expect(data.clientes.length).toBe(4);
      expect(data.clientes.every((c) => c.nome && c.resumo && c.situacao)).toBe(true);
    }
  });

  it('todos os 10 setores devolvem financeiro com entradas, saídas e estoque não vazios', () => {
    for (const chave of setores) {
      const data = buildSectorSample(chave as VerticalKey);
      expect(data.financeiro).toBeDefined();
      expect(data.financeiro.entradas.length).toBe(3);
      expect(data.financeiro.saidas.length).toBe(2);
      expect(data.financeiro.estoque.length).toBe(3);
      expect(data.financeiro.totalEntradas).toBeGreaterThan(0);
      expect(data.financeiro.totalSaidas).toBeGreaterThan(0);
    }
  });

  it('agenda não é null e não é vazia para setores que TÊM o módulo agenda', () => {
    const setoresComAgenda = verticalList.filter((v) => temModulo(v, 'agenda'));
    for (const v of setoresComAgenda) {
      const data = buildSectorSample(v.id as VerticalKey);
      expect(data.agenda).not.toBeNull();
      expect(data.agenda).toBeDefined();
      expect(data.agenda!.length).toBe(4);
    }
  });

  it('para Loja agenda é null (não tem módulo Agenda)', () => {
    const data = buildSectorSample('loja');
    expect(data.agenda).toBeNull();
    expect(temModulo(verticals.loja, 'agenda')).toBe(false);
  });

  it('Psicologia tem agenda (tem módulo Agenda)', () => {
    const data = buildSectorSample('psicologia');
    expect(data.agenda).not.toBeNull();
    expect(data.agenda).toBeDefined();
    expect(data.agenda!.length).toBe(4);
    expect(temModulo(verticals.psicologia, 'agenda')).toBe(true);
  });
});

describe('Etapa D2 - CustomersPanel.tsx: estrutura do ramo demo', () => {
  const content = read('src/components/customers/CustomersPanel.tsx');

  it('o ramo if (isDemoDiagnostico) aparece ANTES de if (!isAuthenticatedWorkspace)', () => {
    const demoIdx = content.indexOf('if (isDemoDiagnostico)');
    const authIdx = content.indexOf('if (!isAuthenticatedWorkspace)');
    expect(demoIdx).toBeGreaterThan(-1);
    expect(authIdx).toBeGreaterThan(-1);
    expect(demoIdx).toBeLessThan(authIdx);
  });

  it('o ramo demo contém o selo "Exemplo fictício — nada é salvo"', () => {
    const demoStart = content.indexOf('if (isDemoDiagnostico)');
    const demoEnd = content.indexOf('if (!isAuthenticatedWorkspace)');
    const demoBranch = content.slice(demoStart, demoEnd);
    expect(demoBranch).toContain('Exemplo fictício — nada é salvo');
  });

  it('o ramo demo NÃO contém "Entre com uma conta"', () => {
    const demoStart = content.indexOf('if (isDemoDiagnostico)');
    const demoEnd = content.indexOf('if (!isAuthenticatedWorkspace)');
    const demoBranch = content.slice(demoStart, demoEnd);
    expect(demoBranch).not.toContain('Entre com uma conta');
  });

  it('o ramo demo NÃO contém fetch(', () => {
    const demoStart = content.indexOf('if (isDemoDiagnostico)');
    const demoEnd = content.indexOf('if (!isAuthenticatedWorkspace)');
    const demoBranch = content.slice(demoStart, demoEnd);
    expect(demoBranch).not.toContain('fetch(');
  });

  it('o ramo demo NÃO contém localStorage', () => {
    const demoStart = content.indexOf('if (isDemoDiagnostico)');
    const demoEnd = content.indexOf('if (!isAuthenticatedWorkspace)');
    const demoBranch = content.slice(demoStart, demoEnd);
    expect(demoBranch).not.toContain('localStorage');
  });

  it('o ramo demo NÃO contém setInterval', () => {
    const demoStart = content.indexOf('if (isDemoDiagnostico)');
    const demoEnd = content.indexOf('if (!isAuthenticatedWorkspace)');
    const demoBranch = content.slice(demoStart, demoEnd);
    expect(demoBranch).not.toContain('setInterval');
  });

  it('o ramo demo NÃO contém Math.random', () => {
    const demoStart = content.indexOf('if (isDemoDiagnostico)');
    const demoEnd = content.indexOf('if (!isAuthenticatedWorkspace)');
    const demoBranch = content.slice(demoStart, demoEnd);
    expect(demoBranch).not.toContain('Math.random');
  });

  it('o ramo demo NÃO contém mock', () => {
    const demoStart = content.indexOf('if (isDemoDiagnostico)');
    const demoEnd = content.indexOf('if (!isAuthenticatedWorkspace)');
    const demoBranch = content.slice(demoStart, demoEnd);
    expect(demoBranch).not.toContain('mock');
  });

  it('no ramo demo NÃO existem os cabeçalhos "Telefone", "E-mail" e "Nascimento"', () => {
    const demoStart = content.indexOf('if (isDemoDiagnostico)');
    const demoEnd = content.indexOf('if (!isAuthenticatedWorkspace)');
    const demoBranch = content.slice(demoStart, demoEnd);
    expect(demoBranch).not.toContain('Telefone');
    expect(demoBranch).not.toContain('E-mail');
    expect(demoBranch).not.toContain('Nascimento');
  });

  it('no ramo demo EXISTE o cabeçalho "Resumo"', () => {
    const demoStart = content.indexOf('if (isDemoDiagnostico)');
    const demoEnd = content.indexOf('if (!isAuthenticatedWorkspace)');
    const demoBranch = content.slice(demoStart, demoEnd);
    expect(demoBranch).toContain('Resumo');
  });

  it('o caminho if (!isAuthenticatedWorkspace) continua existindo', () => {
    expect(content).toContain('if (!isAuthenticatedWorkspace)');
    expect(content).toContain('Entre com uma conta');
  });
});

describe('Etapa D2 - AgendaPanel.tsx: estrutura do ramo demo', () => {
  const content = read('src/components/agenda/AgendaPanel.tsx');

  it('o ramo if (isDemoDiagnostico) aparece ANTES de if (!isAuthenticatedWorkspace)', () => {
    const demoIdx = content.indexOf('if (isDemoDiagnostico)');
    const authIdx = content.indexOf('if (!isAuthenticatedWorkspace)');
    expect(demoIdx).toBeGreaterThan(-1);
    expect(authIdx).toBeGreaterThan(-1);
    expect(demoIdx).toBeLessThan(authIdx);
  });

  it('o ramo demo contém o selo "Exemplo fictício — nada é salvo"', () => {
    const demoStart = content.indexOf('if (isDemoDiagnostico)');
    const authIdx = content.indexOf('if (!isAuthenticatedWorkspace)');
    const demoBranch = content.slice(demoStart, authIdx);
    expect(demoBranch).toContain('Exemplo fictício — nada é salvo');
  });

  it('o ramo demo NÃO contém "Entre com uma conta"', () => {
    const demoStart = content.indexOf('if (isDemoDiagnostico)');
    const authIdx = content.indexOf('if (!isAuthenticatedWorkspace)');
    const demoBranch = content.slice(demoStart, authIdx);
    expect(demoBranch).not.toContain('Entre com uma conta');
  });

  it('o ramo demo NÃO contém fetch(', () => {
    const demoStart = content.indexOf('if (isDemoDiagnostico)');
    const authIdx = content.indexOf('if (!isAuthenticatedWorkspace)');
    const demoBranch = content.slice(demoStart, authIdx);
    expect(demoBranch).not.toContain('fetch(');
  });

  it('o ramo demo NÃO contém localStorage', () => {
    const demoStart = content.indexOf('if (isDemoDiagnostico)');
    const authIdx = content.indexOf('if (!isAuthenticatedWorkspace)');
    const demoBranch = content.slice(demoStart, authIdx);
    expect(demoBranch).not.toContain('localStorage');
  });

  it('o ramo demo NÃO contém setInterval', () => {
    const demoStart = content.indexOf('if (isDemoDiagnostico)');
    const authIdx = content.indexOf('if (!isAuthenticatedWorkspace)');
    const demoBranch = content.slice(demoStart, authIdx);
    expect(demoBranch).not.toContain('setInterval');
  });

  it('o ramo demo NÃO contém Math.random', () => {
    const demoStart = content.indexOf('if (isDemoDiagnostico)');
    const authIdx = content.indexOf('if (!isAuthenticatedWorkspace)');
    const demoBranch = content.slice(demoStart, authIdx);
    expect(demoBranch).not.toContain('Math.random');
  });

  it('o ramo demo NÃO contém mock', () => {
    const demoStart = content.indexOf('if (isDemoDiagnostico)');
    const authIdx = content.indexOf('if (!isAuthenticatedWorkspace)');
    const demoBranch = content.slice(demoStart, authIdx);
    expect(demoBranch).not.toContain('mock');
  });

  it('o caminho if (!isAuthenticatedWorkspace) continua existindo', () => {
    expect(content).toContain('if (!isAuthenticatedWorkspace)');
    expect(content).toContain('Entre com uma conta');
  });
});

describe('Etapa D2 - FinancePanel.tsx: estrutura do ramo demo', () => {
  const content = read('src/components/finance/FinancePanel.tsx');

  it('o ramo if (isDemoDiagnostico) aparece ANTES de if (!isAuthenticatedWorkspace)', () => {
    const demoIdx = content.indexOf('if (isDemoDiagnostico)');
    const authIdx = content.indexOf('if (!isAuthenticatedWorkspace)');
    expect(demoIdx).toBeGreaterThan(-1);
    expect(authIdx).toBeGreaterThan(-1);
    expect(demoIdx).toBeLessThan(authIdx);
  });

  it('o ramo demo contém o selo "Exemplo fictício — nada é salvo"', () => {
    const demoStart = content.indexOf('if (isDemoDiagnostico)');
    const authIdx = content.indexOf('if (!isAuthenticatedWorkspace)');
    const demoBranch = content.slice(demoStart, authIdx);
    expect(demoBranch).toContain('Exemplo fictício — nada é salvo');
  });

  it('o ramo demo NÃO contém "Entre com uma conta"', () => {
    const demoStart = content.indexOf('if (isDemoDiagnostico)');
    const authIdx = content.indexOf('if (!isAuthenticatedWorkspace)');
    const demoBranch = content.slice(demoStart, authIdx);
    expect(demoBranch).not.toContain('Entre com uma conta');
  });

  it('o ramo demo NÃO contém fetch(', () => {
    const demoStart = content.indexOf('if (isDemoDiagnostico)');
    const authIdx = content.indexOf('if (!isAuthenticatedWorkspace)');
    const demoBranch = content.slice(demoStart, authIdx);
    expect(demoBranch).not.toContain('fetch(');
  });

  it('o ramo demo NÃO contém localStorage', () => {
    const demoStart = content.indexOf('if (isDemoDiagnostico)');
    const authIdx = content.indexOf('if (!isAuthenticatedWorkspace)');
    const demoBranch = content.slice(demoStart, authIdx);
    expect(demoBranch).not.toContain('localStorage');
  });

  it('o ramo demo NÃO contém setInterval', () => {
    const demoStart = content.indexOf('if (isDemoDiagnostico)');
    const authIdx = content.indexOf('if (!isAuthenticatedWorkspace)');
    const demoBranch = content.slice(demoStart, authIdx);
    expect(demoBranch).not.toContain('setInterval');
  });

  it('o ramo demo NÃO contém Math.random', () => {
    const demoStart = content.indexOf('if (isDemoDiagnostico)');
    const authIdx = content.indexOf('if (!isAuthenticatedWorkspace)');
    const demoBranch = content.slice(demoStart, authIdx);
    expect(demoBranch).not.toContain('Math.random');
  });

  it('o ramo demo NÃO contém mock', () => {
    const demoStart = content.indexOf('if (isDemoDiagnostico)');
    const authIdx = content.indexOf('if (!isAuthenticatedWorkspace)');
    const demoBranch = content.slice(demoStart, authIdx);
    expect(demoBranch).not.toContain('mock');
  });

  it('o caminho if (!isAuthenticatedWorkspace) continua existindo', () => {
    expect(content).toContain('if (!isAuthenticatedWorkspace)');
    expect(content).toContain('Entre com uma conta');
  });
});

describe('Etapa D2 - StockPanel.tsx: estrutura do ramo demo', () => {
  const content = read('src/components/stock/StockPanel.tsx');

  it('o ramo if (isDemoDiagnostico) aparece ANTES de if (!isAuthenticatedWorkspace)', () => {
    const demoIdx = content.indexOf('if (isDemoDiagnostico)');
    const authIdx = content.indexOf('if (!isAuthenticatedWorkspace)');
    expect(demoIdx).toBeGreaterThan(-1);
    expect(authIdx).toBeGreaterThan(-1);
    expect(demoIdx).toBeLessThan(authIdx);
  });

  it('o ramo demo contém o selo "Exemplo fictício — nada é salvo"', () => {
    const demoStart = content.indexOf('if (isDemoDiagnostico)');
    const authIdx = content.indexOf('if (!isAuthenticatedWorkspace)');
    const demoBranch = content.slice(demoStart, authIdx);
    expect(demoBranch).toContain('Exemplo fictício — nada é salvo');
  });

  it('o ramo demo NÃO contém "Entre com uma conta"', () => {
    const demoStart = content.indexOf('if (isDemoDiagnostico)');
    const authIdx = content.indexOf('if (!isAuthenticatedWorkspace)');
    const demoBranch = content.slice(demoStart, authIdx);
    expect(demoBranch).not.toContain('Entre com uma conta');
  });

  it('o ramo demo NÃO contém fetch(', () => {
    const demoStart = content.indexOf('if (isDemoDiagnostico)');
    const authIdx = content.indexOf('if (!isAuthenticatedWorkspace)');
    const demoBranch = content.slice(demoStart, authIdx);
    expect(demoBranch).not.toContain('fetch(');
  });

  it('o ramo demo NÃO contém localStorage', () => {
    const demoStart = content.indexOf('if (isDemoDiagnostico)');
    const authIdx = content.indexOf('if (!isAuthenticatedWorkspace)');
    const demoBranch = content.slice(demoStart, authIdx);
    expect(demoBranch).not.toContain('localStorage');
  });

  it('o ramo demo NÃO contém setInterval', () => {
    const demoStart = content.indexOf('if (isDemoDiagnostico)');
    const authIdx = content.indexOf('if (!isAuthenticatedWorkspace)');
    const demoBranch = content.slice(demoStart, authIdx);
    expect(demoBranch).not.toContain('setInterval');
  });

  it('o ramo demo NÃO contém Math.random', () => {
    const demoStart = content.indexOf('if (isDemoDiagnostico)');
    const authIdx = content.indexOf('if (!isAuthenticatedWorkspace)');
    const demoBranch = content.slice(demoStart, authIdx);
    expect(demoBranch).not.toContain('Math.random');
  });

  it('o ramo demo NÃO contém mock', () => {
    const demoStart = content.indexOf('if (isDemoDiagnostico)');
    const authIdx = content.indexOf('if (!isAuthenticatedWorkspace)');
    const demoBranch = content.slice(demoStart, authIdx);
    expect(demoBranch).not.toContain('mock');
  });

  it('o caminho if (!isAuthenticatedWorkspace) continua existindo', () => {
    expect(content).toContain('if (!isAuthenticatedWorkspace)');
    // StockPanel usa "Entre com uma empresa" no branch auth
    expect(content).toContain('Entre com uma empresa');
  });
});

describe('Etapa D2 - CustomerDetailPanel.tsx: estrutura do ramo demo', () => {
  const content = read('src/components/customers/CustomerDetailPanel.tsx');

  it('o ramo if (isDemoDiagnostico) aparece ANTES de if (!isAuthenticatedWorkspace)', () => {
    const demoIdx = content.indexOf('if (isDemoDiagnostico)');
    const authIdx = content.indexOf('if (!isAuthenticatedWorkspace)');
    expect(demoIdx).toBeGreaterThan(-1);
    expect(authIdx).toBeGreaterThan(-1);
    expect(demoIdx).toBeLessThan(authIdx);
  });

  it('o ramo demo contém o selo "Exemplo fictício — nada é salvo"', () => {
    const demoStart = content.indexOf('if (isDemoDiagnostico)');
    const authIdx = content.indexOf('if (!isAuthenticatedWorkspace)');
    const demoBranch = content.slice(demoStart, authIdx);
    expect(demoBranch).toContain('Exemplo fictício — nada é salvo');
  });

  it('o ramo demo NÃO contém "Entre com uma conta"', () => {
    const demoStart = content.indexOf('if (isDemoDiagnostico)');
    const authIdx = content.indexOf('if (!isAuthenticatedWorkspace)');
    const demoBranch = content.slice(demoStart, authIdx);
    expect(demoBranch).not.toContain('Entre com uma conta');
  });

  it('o ramo demo NÃO contém fetch(', () => {
    const demoStart = content.indexOf('if (isDemoDiagnostico)');
    const authIdx = content.indexOf('if (!isAuthenticatedWorkspace)');
    const demoBranch = content.slice(demoStart, authIdx);
    expect(demoBranch).not.toContain('fetch(');
  });

  it('o ramo demo NÃO contém localStorage', () => {
    const demoStart = content.indexOf('if (isDemoDiagnostico)');
    const authIdx = content.indexOf('if (!isAuthenticatedWorkspace)');
    const demoBranch = content.slice(demoStart, authIdx);
    expect(demoBranch).not.toContain('localStorage');
  });

  it('o ramo demo NÃO contém setInterval', () => {
    const demoStart = content.indexOf('if (isDemoDiagnostico)');
    const authIdx = content.indexOf('if (!isAuthenticatedWorkspace)');
    const demoBranch = content.slice(demoStart, authIdx);
    expect(demoBranch).not.toContain('setInterval');
  });

  it('o ramo demo NÃO contém Math.random', () => {
    const demoStart = content.indexOf('if (isDemoDiagnostico)');
    const authIdx = content.indexOf('if (!isAuthenticatedWorkspace)');
    const demoBranch = content.slice(demoStart, authIdx);
    expect(demoBranch).not.toContain('Math.random');
  });

  it('o ramo demo NÃO contém mock', () => {
    const demoStart = content.indexOf('if (isDemoDiagnostico)');
    const authIdx = content.indexOf('if (!isAuthenticatedWorkspace)');
    const demoBranch = content.slice(demoStart, authIdx);
    expect(demoBranch).not.toContain('mock');
  });

  it('o ramo demo mostra "O detalhe do cadastro está disponível na conta real."', () => {
    const demoStart = content.indexOf('if (isDemoDiagnostico)');
    const authIdx = content.indexOf('if (!isAuthenticatedWorkspace)');
    const demoBranch = content.slice(demoStart, authIdx);
    expect(demoBranch).toContain('O detalhe do cadastro está disponível na conta real');
  });

  it('o ramo demo tem botão "Voltar à lista" (via demoBackButton)', () => {
    const demoStart = content.indexOf('if (isDemoDiagnostico)');
    const authIdx = content.indexOf('if (!isAuthenticatedWorkspace)');
    const demoBranch = content.slice(demoStart, authIdx);
    // O botão é definido na variável demoBackButton e usado como {demoBackButton}
    expect(demoBranch).toContain('demoBackButton');
    expect(content).toContain('Voltar à lista');
  });

  it('o caminho if (!isAuthenticatedWorkspace) continua existindo', () => {
    expect(content).toContain('if (!isAuthenticatedWorkspace)');
    expect(content).toContain('Entre com uma conta');
  });
});

describe('Etapa D2 - src/routes/agenda.tsx: usa useSession e esconde alternador Funil na demo', () => {
  const content = read('src/routes/agenda.tsx');

  it('importa useSession', () => {
    expect(content).toContain("from '../app/SessionProvider'");
    expect(content).toContain('useSession');
  });

  it('lê isDemoDiagnostico do useSession', () => {
    expect(content).toContain('isDemoDiagnostico');
  });

  it('quando isDemoDiagnostico, NÃO renderiza o alternador "Calendário | Funil"', () => {
    const demoStart = content.indexOf('if (isDemoDiagnostico)');
    const demoEnd = content.indexOf('return <AgendaPanel />;');
    const demoBlock = content.slice(demoStart, demoEnd + 30);
    expect(demoBlock).not.toContain('Calendário');
    expect(demoBlock).not.toContain('Funil');
    expect(demoBlock).not.toContain('role="group"');
  });

  it('quando isDemoDiagnostico, renderiza só <AgendaPanel />', () => {
    const demoStart = content.indexOf('if (isDemoDiagnostico)');
    const demoEnd = content.indexOf('return <AgendaPanel />;');
    const demoBlock = content.slice(demoStart, demoEnd + 30);
    expect(demoBlock).toContain('<AgendaPanel');
  });

  it('empresa real e sandbox sem diagnóstico continuam com o alternador', () => {
    // O alternador existe fora do bloco demo
    const afterDemo = content.indexOf('return (');
    const mainReturn = content.slice(afterDemo);
    expect(mainReturn).toContain('Calendário');
    expect(mainReturn).toContain('Funil');
    // Etapa 6c-1: o alternador virou o componente Tabs do tema (role="tablist"), no lugar do grupo de botões.
    expect(mainReturn).toContain('<Tabs');
  });
});