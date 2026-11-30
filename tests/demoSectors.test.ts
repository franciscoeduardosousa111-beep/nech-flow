import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import {
  listDemoSectors,
  buildSectorOverview,
  parseDemoSector,
  MODULOS_EXTRA_NA_VENDA,
} from '../src/demo/demoSectors';
import {
  verticals,
  verticalList,
  MODULOS_DISPONIVEIS,
  temModulo,
  VerticalKey,
} from '../src/config/verticals';
import { MODULO_DESCRICOES, MODULOS_ORDEM } from '../src/demo/moduleDescriptions';

const read = (f: string) => fs.readFileSync(path.join(process.cwd(), f), 'utf8');

describe('demoSectors - lista de setores', () => {
  it('retorna os 10 setores com chaves iguais às de verticals', () => {
    const sectors = listDemoSectors();
    expect(sectors).toHaveLength(10);
    const chaves = sectors.map((s) => s.chave).sort();
    const chavesVerticais = verticalList.map((v) => v.id).sort();
    expect(chaves).toEqual(chavesVerticais);
  });

  it('cada setor tem nome e ícone', () => {
    const sectors = listDemoSectors();
    for (const s of sectors) {
      expect(typeof s.nome).toBe('string');
      expect(s.nome.length).toBeGreaterThan(0);
      expect(typeof s.icone).toBe('string');
      expect(s.icone.length).toBeGreaterThan(0);
    }
  });
});

describe('demoSectors - módulos por setor (derivados de verticals.ts)', () => {
  it('Psicologia não inclui vendas', () => {
    const overview = buildSectorOverview('psicologia');
    const vendas = overview.modulos.find((m) => m.chave === 'vendas');
    expect(vendas).toBeDefined();
    expect(vendas!.incluido).toBe(false);
    // Confere com verticals.ts
    expect(temModulo(verticals.psicologia, 'vendas')).toBe(false);
  });

  it('Loja não inclui agenda', () => {
    const overview = buildSectorOverview('loja');
    const agenda = overview.modulos.find((m) => m.chave === 'agenda');
    expect(agenda).toBeDefined();
    expect(agenda!.incluido).toBe(false);
    // Confere com verticals.ts
    expect(temModulo(verticals.loja, 'agenda')).toBe(false);
  });

  it('os outros 8 setores incluem os 6 módulos', () => {
    const outros = verticalList.filter((v) => v.id !== 'psicologia' && v.id !== 'loja');
    for (const v of outros) {
      const overview = buildSectorOverview(v.id);
      for (const modulo of MODULOS_DISPONIVEIS) {
        const m = overview.modulos.find((x) => x.chave === modulo);
        expect(m).toBeDefined();
        expect(m!.incluido).toBe(true);
        // Confere com verticals.ts
        expect(temModulo(v, modulo)).toBe(true);
      }
    }
  });

  it('todos os 6 módulos têm descrição e ao menos 1 item', () => {
    for (const chave of MODULOS_ORDEM) {
      const desc = MODULO_DESCRICOES[chave];
      expect(desc.frase).toBeDefined();
      expect(typeof desc.frase).toBe('string');
      expect(desc.frase.length).toBeGreaterThan(0);
      expect(desc.itens).toBeDefined();
      expect(Array.isArray(desc.itens)).toBe(true);
      expect(desc.itens.length).toBeGreaterThanOrEqual(1);
    }
  });
});

describe('demoSectors - módulo extra na venda', () => {
  it('financeiro recebe a etiqueta "Módulo extra"', () => {
    const overview = buildSectorOverview('odontologia');
    const financeiro = overview.modulos.find((m) => m.chave === 'financeiro');
    expect(financeiro).toBeDefined();
    expect(financeiro!.tag).toBe('Módulo extra');
    expect(MODULOS_EXTRA_NA_VENDA).toContain('financeiro');
  });

  it('nenhum texto da página contém "R$" (sem preços)', () => {
    const files = [
      'src/routes/demonstracao.tsx',
      'src/demo/demoSectors.ts',
      'src/demo/moduleDescriptions.ts',
    ];
    for (const file of files) {
      const content = read(file);
      expect(content).not.toContain('R$');
    }
  });
});

describe('demoSectors - parseDemoSector', () => {
  it('chave válida retorna a própria chave', () => {
    expect(parseDemoSector('odontologia')).toBe('odontologia');
    expect(parseDemoSector('padaria')).toBe('padaria');
  });

  it('chave inválida retorna o primeiro setor (odontologia)', () => {
    expect(parseDemoSector('invalido')).toBe('odontologia');
    expect(parseDemoSector('xyz')).toBe('odontologia');
  });

  it('string vazia retorna o primeiro setor', () => {
    expect(parseDemoSector('')).toBe('odontologia');
  });

  it('undefined retorna o primeiro setor', () => {
    expect(parseDemoSector(undefined)).toBe('odontologia');
    expect(parseDemoSector(null)).toBe('odontologia');
  });
});

describe('demoSectors - varredura de segurança (sem chamadas de rede, storage, API)', () => {
  const files = [
    'src/routes/demonstracao.tsx',
    'src/demo/demoSectors.ts',
    'src/demo/moduleDescriptions.ts',
  ];
  const forbiddenPatterns = [
    'fetch(',
    'localStorage',
    'sessionStorage',
    'useSession',
    '/api/',
    'document.cookie',
  ];

  for (const file of files) {
    const content = read(file);
    for (const pattern of forbiddenPatterns) {
      it(`${file} não contém "${pattern}"`, () => {
        expect(content).not.toContain(pattern);
      });
    }
  }
});

describe('__root.tsx - trata /demonstracao fora do AppLayout', () => {
  const content = read('src/routes/__root.tsx');
  it('importa useRouterState', () => {
    expect(content).toContain('useRouterState');
  });
  it('verifica pathname.startsWith("/demonstracao")', () => {
    expect(content).toContain('pathname.startsWith');
    expect(content).toContain('/demonstracao');
  });
  it('renderiza apenas Outlet quando é rota de demonstração', () => {
    expect(content).toContain('<Outlet');
  });
  it('mantém TabRouteSync e AppLayout para outras rotas', () => {
    expect(content).toContain('TabRouteSync');
    expect(content).toContain('AppLayout');
  });
});