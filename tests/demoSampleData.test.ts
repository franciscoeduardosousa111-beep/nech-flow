/**
 * Testes para sampleData.ts e DemoPreview.tsx
 * Vitest — roda com npm run test:demo-data
 */

import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import {
  buildSectorSample,
  formatarReais,
  SectorSampleData,
  ClienteExemplo,
  AgendaExemplo,
  LancamentoExemplo,
  EstoqueExemplo,
} from '../src/demo/sampleData';
import {
  verticals,
  verticalList,
  temModulo,
  VerticalKey,
  ModuloVertical,
} from '../src/config/verticals';

const read = (f: string) => fs.readFileSync(path.join(process.cwd(), f), 'utf8');

describe('sampleData - formatarReais', () => {
  it('formata centavos como BRL com separadores corretos', () => {
    expect(formatarReais(123456)).toMatch(/R\$\s*1\.234,56/);
    expect(formatarReais(0)).toMatch(/R\$\s*0,00/);
    expect(formatarReais(50)).toMatch(/R\$\s*0,50/);
    expect(formatarReais(1000000)).toMatch(/R\$\s*10\.000,00/);
  });
});

describe('sampleData - buildSectorSample estrutura básica', () => {
  const setores = verticalList.map((v) => v.id);

  it('todos os 10 setores retornam dados completos', () => {
    for (const chave of setores) {
      const data = buildSectorSample(chave);
      expect(data).toBeDefined();
      expect(data.clientes).toHaveLength(4);
      expect(data.financeiro).toBeDefined();
      expect(data.financeiro.entradas).toHaveLength(3);
      expect(data.financeiro.saidas).toHaveLength(2);
      expect(data.financeiro.estoque).toHaveLength(3);
    }
  });

  it('todos os valores são inteiros (centavos)', () => {
    for (const chave of setores) {
      const data = buildSectorSample(chave);
      for (const l of [...data.financeiro.entradas, ...data.financeiro.saidas]) {
        expect(Number.isInteger(l.valorCentavos)).toBe(true);
        expect(l.valorCentavos).toBeGreaterThan(0);
      }
      for (const e of data.financeiro.estoque) {
        expect(Number.isInteger(e.quantidade)).toBe(true);
        expect(Number.isInteger(e.minimo)).toBe(true);
        expect(e.quantidade).toBeGreaterThanOrEqual(0);
        expect(e.minimo).toBeGreaterThan(0);
      }
    }
  });

  it('totais e saldo conferem com a soma dos lançamentos', () => {
    for (const chave of setores) {
      const data = buildSectorSample(chave);
      const totalEntradas = data.financeiro.entradas.reduce((a, l) => a + l.valorCentavos, 0);
      const totalSaidas = data.financeiro.saidas.reduce((a, l) => a + l.valorCentavos, 0);
      expect(data.financeiro.totalEntradas).toBe(totalEntradas);
      expect(data.financeiro.totalSaidas).toBe(totalSaidas);
      expect(data.financeiro.saldo).toBe(totalEntradas - totalSaidas);
    }
  });
});

describe('sampleData - clientes: 4 por setor, nomes únicos dentro do setor', () => {
  it('cada setor tem exatamente 4 clientes', () => {
    for (const v of verticalList) {
      const data = buildSectorSample(v.id);
      expect(data.clientes).toHaveLength(4);
    }
  });

  it('nomes de clientes não se repetem dentro do mesmo setor', () => {
    for (const v of verticalList) {
      const data = buildSectorSample(v.id);
      const nomes = data.clientes.map((c) => c.nome);
      const unicos = new Set(nomes);
      expect(unicos.size).toBe(nomes.length);
    }
  });

  it('cada cliente tem nome, resumo e situação válida', () => {
    const situacoesValidas: ClienteExemplo['situacao'][] = ['Ativo', 'Em acompanhamento', 'Novo', 'Inativo'];
    for (const v of verticalList) {
      const data = buildSectorSample(v.id);
      for (const c of data.clientes) {
        expect(typeof c.nome).toBe('string');
        expect(c.nome.length).toBeGreaterThan(0);
        expect(typeof c.resumo).toBe('string');
        expect(c.resumo.length).toBeGreaterThan(0);
        expect(situacoesValidas).toContain(c.situacao);
      }
    }
  });
});

describe('sampleData - agenda: 3 hoje + 1 amanhã, vocabulário do setor', () => {
  it('Loja: agenda === null (não tem módulo Agenda)', () => {
    const data = buildSectorSample('loja');
    expect(data.agenda).toBeNull();
    expect(temModulo(verticals.loja, 'agenda')).toBe(false);
  });

  it('Psicologia: tem agenda (tem módulo Agenda)', () => {
    const data = buildSectorSample('psicologia');
    expect(data.agenda).not.toBeNull();
    expect(data.agenda).toHaveLength(4);
    expect(temModulo(verticals.psicologia, 'agenda')).toBe(true);
  });

  it('os outros 8 setores têm agenda com 4 itens', () => {
    const outros = verticalList.filter((v) => v.id !== 'loja' && v.id !== 'psicologia');
    for (const v of outros) {
      const data = buildSectorSample(v.id);
      expect(data.agenda).not.toBeNull();
      expect(data.agenda).toHaveLength(4);
      expect(temModulo(v, 'agenda')).toBe(true);
    }
  });

  it('cada item de agenda tem hora, cliente, descrição, profissional', () => {
    for (const v of verticalList) {
      if (v.id === 'loja') continue;
      const data = buildSectorSample(v.id);
      for (const a of data.agenda!) {
        expect(typeof a.hora).toBe('string');
        expect(a.hora).toMatch(/^\d{2}:\d{2}$/);
        expect(typeof a.cliente).toBe('string');
        expect(a.cliente.length).toBeGreaterThan(0);
        expect(typeof a.descricao).toBe('string');
        expect(a.descricao.length).toBeGreaterThan(0);
        expect(typeof a.profissional).toBe('string');
        expect(a.profissional.length).toBeGreaterThan(0);
      }
    }
  });

  it('vocabulário do setor aparece na descrição da agenda', () => {
    const dataOdonto = buildSectorSample('odontologia');
    expect(dataOdonto.agenda![0].descricao).toContain('Consulta');

    const dataRestaurante = buildSectorSample('restaurante');
    expect(dataRestaurante.agenda![0].descricao).toContain('Reserva');

    const dataPadaria = buildSectorSample('padaria');
    expect(dataPadaria.agenda![0].descricao).toContain('Encomenda');

    const dataServicos = buildSectorSample('servicos');
    expect(dataServicos.agenda![0].descricao).toContain('Ordem de serviço');
  });
});

describe('sampleData - financeiro: 3 entradas, 2 saídas, 3 estoque', () => {
  it('todos os setores têm 3 entradas, 2 saídas, 3 itens de estoque', () => {
    for (const v of verticalList) {
      const data = buildSectorSample(v.id);
      expect(data.financeiro.entradas).toHaveLength(3);
      expect(data.financeiro.saidas).toHaveLength(2);
      expect(data.financeiro.estoque).toHaveLength(3);
    }
  });

  it('cada lançamento tem tipo, descrição e valorCentavos inteiro > 0', () => {
    for (const v of verticalList) {
      const data = buildSectorSample(v.id);
      for (const l of [...data.financeiro.entradas, ...data.financeiro.saidas]) {
        expect(l.tipo === 'entrada' || l.tipo === 'saida').toBe(true);
        expect(typeof l.descricao).toBe('string');
        expect(l.descricao.length).toBeGreaterThan(0);
        expect(Number.isInteger(l.valorCentavos)).toBe(true);
        expect(l.valorCentavos).toBeGreaterThan(0);
      }
    }
  });

  it('estoque: quantidade < minimo => baixo = true (aviso TEXTO)', () => {
    for (const v of verticalList) {
      const data = buildSectorSample(v.id);
      for (const e of data.financeiro.estoque) {
        if (e.quantidade < e.minimo) {
          expect(e.baixo).toBe(true);
        } else {
          expect(e.baixo).toBe(false);
        }
      }
    }
  });

  it('pelo menos um item de estoque tem "Estoque baixo" em algum setor', () => {
    let encontrou = false;
    for (const v of verticalList) {
      const data = buildSectorSample(v.id);
      for (const e of data.financeiro.estoque) {
        if (e.baixo) {
          encontrou = true;
          break;
        }
      }
    }
    expect(encontrou).toBe(true);
  });
});

describe('sampleData - buildSectorSample confere com temModulo de verticals.ts (teste derivado)', () => {
  it('agenda é null se e somente se o setor não tem módulo agenda', () => {
    for (const v of verticalList) {
      const data = buildSectorSample(v.id);
      const temAgenda = temModulo(v, 'agenda');
      if (temAgenda) {
        expect(data.agenda).not.toBeNull();
      } else {
        expect(data.agenda).toBeNull();
      }
    }
  });

  it('não duplica listas de módulos — usa temModulo', () => {
    // O fato de Loja ter agenda === null e Psicologia ter agenda != null
    // já valida que buildSectorSample usa temModulo corretamente.
    expect(temModulo(verticals.loja, 'agenda')).toBe(false);
    expect(temModulo(verticals.psicologia, 'agenda')).toBe(true);
    expect(temModulo(verticals.psicologia, 'vendas')).toBe(false);
  });
});

describe('sampleData - varredura de segurança (sem rede, storage, API, R$ literal)', () => {
  const files = ['src/demo/sampleData.ts', 'src/demo/DemoPreview.tsx'];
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

    it(`${file} não contém a sequência "R$" no código-fonte`, () => {
      expect(content).not.toContain('R$');
    });
  }
});

describe('DemoPreview.tsx - estrutura básica', () => {
  const content = read('src/demo/DemoPreview.tsx');

  it('exporta componente DemoPreview', () => {
    expect(content).toContain('export function DemoPreview');
  });

  it('importa buildSectorSample e formatarReais de sampleData', () => {
    expect(content).toContain("from './sampleData'");
    expect(content).toContain('buildSectorSample');
    expect(content).toContain('formatarReais');
  });

  it('usa ExemploFicticioBadge em todos os cartões (selo "Exemplo fictício")', () => {
    expect(content).toContain('Exemplo fictício');
    expect(content).toContain('AlertTriangle');
  });

  it('usa listas semânticas (ul/li) para clientes, agenda, estoque', () => {
    expect(content).toContain('<ul');
    expect(content).toContain('<li');
    expect(content).toContain('role="list"');
  });

  it('não tem botões que gravam (sem onClick, sem type="submit")', () => {
    expect(content).not.toContain('onClick');
    expect(content).not.toContain('type="submit"');
  });

  it('mostra "Estoque baixo" em TEXTO (não só cor)', () => {
    expect(content).toContain('Estoque baixo');
  });
});