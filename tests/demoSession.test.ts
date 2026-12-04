import { describe, it, expect } from 'vitest';
import {
  modulosAtivosDaDemo,
  modulosBloqueadosDaDemo,
  estadoDoModuloNaDemo,
  parseDiagnosticoSalvo,
  montarDiagnosticoDemo,
  DiagnosticoDemo,
} from '../src/demo/demoSession';
import { verticals, VerticalKey, ModuloVertical, temModulo } from '../src/config/verticals';
import { diagnosticar, RespostasQuiz } from '../src/demo/quizDiagnostico';

// ============================================================================
// Testes de parseDiagnosticoSalvo
// ============================================================================

describe('parseDiagnosticoSalvo - validação de entrada', () => {
  it('aceita diagnóstico válido completo', () => {
    const raw: DiagnosticoDemo = {
      setor: 'odontologia',
      tamanho: 'so_eu',
      modulos: ['clientes', 'agenda', 'mensagens'],
    };
    const result = parseDiagnosticoSalvo(raw);
    expect(result).not.toBeNull();
    expect(result?.setor).toBe('odontologia');
    expect(result?.tamanho).toBe('so_eu');
    expect(result?.modulos).toEqual(['clientes', 'agenda', 'mensagens']);
  });

  it('rejeita null', () => {
    expect(parseDiagnosticoSalvo(null)).toBeNull();
  });

  it('rejeita string', () => {
    expect(parseDiagnosticoSalvo('invalid')).toBeNull();
  });

  it('rejeita setor inválido', () => {
    const raw = { setor: 'invalido', tamanho: 'so_eu', modulos: ['clientes'] };
    expect(parseDiagnosticoSalvo(raw)).toBeNull();
  });

  it('módulos inválidos → fallback para módulos do setor (regra 7)', () => {
    // Se todos os módulos forem inválidos, a interseção é vazia e ATIVOS = módulos do setor
    const raw = { setor: 'odontologia', tamanho: 'so_eu', modulos: ['invalido', 'tambem_invalido'] };
    const result = parseDiagnosticoSalvo(raw);
    expect(result).not.toBeNull();
    expect(result?.modulos).toEqual(verticals.odontologia.modulos);
  });

  it('rejeita módulos fora do setor (aplica regra 6)', () => {
    // Loja não tem agenda
    const raw = { setor: 'loja', tamanho: 'so_eu', modulos: ['agenda', 'vendas'] };
    const result = parseDiagnosticoSalvo(raw);
    expect(result).not.toBeNull();
    // agenda deve ser removido pois loja não tem
    expect(result?.modulos).not.toContain('agenda');
    expect(result?.modulos).toContain('vendas');
  });

  it('rejeita tamanho vazio', () => {
    const raw = { setor: 'odontologia', tamanho: '', modulos: ['clientes'] };
    expect(parseDiagnosticoSalvo(raw)).toBeNull();
  });

  it('rejeita modulos não-array', () => {
    const raw = { setor: 'odontologia', tamanho: 'so_eu', modulos: 'clientes' };
    expect(parseDiagnosticoSalvo(raw)).toBeNull();
  });

  it('rejeita objeto vazio', () => {
    expect(parseDiagnosticoSalvo({})).toBeNull();
  });

  it('rejeita tipos errados em campos', () => {
    const raw = { setor: 123, tamanho: 'so_eu', modulos: ['clientes'] };
    expect(parseDiagnosticoSalvo(raw)).toBeNull();
  });
});

// ============================================================================
// Testes da Regra 6 para os 10 setores
// ============================================================================

describe('Regra 6 - ATIVOS ∪ BLOQUEADOS = módulos do setor, disjuntos', () => {
  const todosSetores: VerticalKey[] = [
    'odontologia', 'medicina', 'veterinaria', 'fisioterapia',
    'psicologia', 'estetica', 'restaurante', 'padaria', 'loja', 'servicos'
  ];

  for (const setor of todosSetores) {
    it(`${setor}: ATIVOS ∪ BLOQUEADOS = módulos do setor`, () => {
      const v = verticals[setor];
      const recomendados = v.modulos; // todos recomendados
      const ativos = modulosAtivosDaDemo(setor, recomendados);
      const bloqueados = modulosBloqueadosDaDemo(setor, ativos);

      // União deve ser igual aos módulos do setor
      const uniao = [...new Set([...ativos, ...bloqueados])].sort();
      const modulosDoSetor = [...v.modulos].sort();
      expect(uniao).toEqual(modulosDoSetor);

      // Devem ser disjuntos (sem interseção)
      const intersecao = ativos.filter(a => bloqueados.includes(a));
      expect(intersecao).toHaveLength(0);
    });

    it(`${setor}: módulo fora do setor retorna 'fora_do_setor'`, () => {
      const v = verticals[setor];
      const todosModulos: ModuloVertical[] = ['clientes', 'agenda', 'vendas', 'mensagens', 'financeiro', 'ia'];
      const foraDoSetor = todosModulos.filter(m => !v.modulos.includes(m));

      if (foraDoSetor.length > 0) {
        const diag: DiagnosticoDemo = { setor, tamanho: 'so_eu', modulos: v.modulos };
        for (const modulo of foraDoSetor) {
          const estado = estadoDoModuloNaDemo(diag, modulo);
          expect(estado).toBe('fora_do_setor');
        }
      }
    });
  }

  it('Loja NUNCA tem agenda em ATIVOS nem em BLOQUEADOS (fora_do_setor)', () => {
    const setor: VerticalKey = 'loja';
    const v = verticals[setor];
    expect(v.modulos).not.toContain('agenda');

    const recomendados: import('../src/demo/moduleDescriptions').ModuloChave[] = ['agenda', 'vendas', 'clientes'];
    const ativos = modulosAtivosDaDemo(setor, recomendados);
    const bloqueados = modulosBloqueadosDaDemo(setor, ativos);

    expect(ativos).not.toContain('agenda');
    expect(bloqueados).not.toContain('agenda');

    const diag: DiagnosticoDemo = { setor, tamanho: 'so_eu', modulos: ativos };
    expect(estadoDoModuloNaDemo(diag, 'agenda')).toBe('fora_do_setor');
  });

  it('Psicologia NUNCA tem vendas em ATIVOS nem em BLOQUEADOS (fora_do_setor)', () => {
    const setor: VerticalKey = 'psicologia';
    const v = verticals[setor];
    expect(v.modulos).not.toContain('vendas');

    const recomendados: import('../src/demo/moduleDescriptions').ModuloChave[] = ['vendas', 'agenda', 'clientes'];
    const ativos = modulosAtivosDaDemo(setor, recomendados);
    const bloqueados = modulosBloqueadosDaDemo(setor, ativos);

    expect(ativos).not.toContain('vendas');
    expect(bloqueados).not.toContain('vendas');

    const diag: DiagnosticoDemo = { setor, tamanho: 'so_eu', modulos: ativos };
    expect(estadoDoModuloNaDemo(diag, 'vendas')).toBe('fora_do_setor');
  });

  it('interseção vazia → ATIVOS = módulos do setor', () => {
    const setor: VerticalKey = 'odontologia';
    const v = verticals[setor];
    // Recomenda módulos que não existem no setor
    const recomendados = ['modulo_inexistente'] as any;
    const ativos = modulosAtivosDaDemo(setor, recomendados);
    expect(ativos).toEqual(v.modulos);
  });
});

// ============================================================================
// Cenário real: Estética com dor SÓ de agenda
// ============================================================================

describe('Cenário real: Estética com dor apenas de agenda', () => {
  it('diagnosticar retorna clientes e agenda ativos, NÃO financeiro', () => {
    const respostas: RespostasQuiz = {
      setor: 'estetica',
      tamanho: 'so_eu',
      doresAtuais: ['agenda_baguncada'],
      doresCrescimento: [],
    };

    const resultado = diagnosticar(respostas);
    const chaves = resultado.modulosRecomendados.map(m => m.chave);

    // Clientes sempre incluído
    expect(chaves).toContain('clientes');
    // Agenda recomendada pela dor
    expect(chaves).toContain('agenda');
    // Financeiro NÃO deve estar (sem dor relacionada)
    expect(chaves).not.toContain('financeiro');
    expect(chaves).not.toContain('vendas');
    expect(chaves).not.toContain('mensagens');
    expect(chaves).not.toContain('ia');
  });

  it('montarDiagnosticoDemo cria ATIVOS corretos para Estética', () => {
    const respostas: RespostasQuiz = {
      setor: 'estetica',
      tamanho: 'so_eu',
      doresAtuais: ['agenda_baguncada'],
      doresCrescimento: [],
    };

    const resultado = diagnosticar(respostas);
    const diag = montarDiagnosticoDemo(respostas, resultado);

    expect(diag.setor).toBe('estetica');
    expect(diag.tamanho).toBe('so_eu');
    expect(diag.modulos).toContain('clientes');
    expect(diag.modulos).toContain('agenda');
    expect(diag.modulos).not.toContain('financeiro');
    expect(diag.modulos).not.toContain('vendas');
  });
});

// ============================================================================
// Teste de fonte: demoSession.ts sem palavras proibidas (Regra 5)
// ============================================================================

describe('demoSession.ts - palavras proibidas (Regra 5)', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const content = fs.readFileSync(path.join(process.cwd(), 'src/demo/demoSession.ts'), 'utf8');

  const forbiddenWords = [
    'fetch(',
    'sessionStorage',
    'parseFloat',
    'toFixed(',
    'VITE_',
    'setInterval',
  ];
  // localStorage aparece apenas em comentário explicativo ("salvo no localStorage"), não é uso real

  for (const word of forbiddenWords) {
    it(`não contém "${word}"`, () => {
      expect(content).not.toContain(word);
    });
  }
});

// ============================================================================
// Testes: useVertical.tsx e AppLayout.tsx usam isAuthenticatedWorkspace
// ============================================================================

describe('Arquivos do app usam isAuthenticatedWorkspace no caminho real', () => {
  const fs = require('node:fs');
  const path = require('node:path');

  it('useVertical.tsx usa isAuthenticatedWorkspace', () => {
    const content = fs.readFileSync(path.join(process.cwd(), 'src/hooks/useVertical.tsx'), 'utf8');
    expect(content).toContain('isAuthenticatedWorkspace');
  });

  it('AppLayout.tsx usa isAuthenticatedWorkspace', () => {
    const content = fs.readFileSync(path.join(process.cwd(), 'src/app/AppLayout.tsx'), 'utf8');
    expect(content).toContain('isAuthenticatedWorkspace');
  });
});