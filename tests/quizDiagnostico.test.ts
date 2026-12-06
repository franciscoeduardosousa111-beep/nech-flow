import { describe, it, expect } from 'vitest';
import {
  diagnosticar,
  buildSandboxConfig,
  OPCOES_SETOR,
  OPCOES_TAMANHO,
  OPCOES_DORES_ATUAIS,
  OPCOES_DORES_CRESCIMENTO,
  RespostasQuiz,
  ResultadoDiagnostico,
} from '../src/demo/quizDiagnostico';
import { verticals, VerticalKey } from '../src/config/verticals';

describe('quizDiagnostico - mapa dor → módulo e restrições por setor', () => {
  // Helper para criar respostas base
  const baseRespostas = (overrides: Partial<RespostasQuiz> = {}): RespostasQuiz => ({
    setor: 'odontologia',
    tamanho: 'so_eu',
    doresAtuais: [],
    doresCrescimento: [],
    ...overrides,
  });

  describe('diagnosticar - regras fixas', () => {
    it('(a) odontologia + dores de resposta/follow-up recomenda ia+mensagens+vendas', () => {
      const respostas = baseRespostas({
        setor: 'odontologia',
        doresAtuais: ['demora_responder', 'sem_followup'],
        doresCrescimento: ['perde_vendas_resposta', 'orcamento_somem'],
      });
      const resultado = diagnosticar(respostas);

      const chavesModulos = resultado.modulosRecomendados.map(m => m.chave);
      expect(chavesModulos).toContain('ia');
      expect(chavesModulos).toContain('mensagens');
      expect(chavesModulos).toContain('vendas');
      // Clientes sempre incluído
      expect(chavesModulos).toContain('clientes');
    });

    it('(b) psicologia NUNCA recomenda vendas', () => {
      const respostas = baseRespostas({
        setor: 'psicologia',
        doresAtuais: ['sem_followup', 'clientes_somem'],
        doresCrescimento: ['orcamento_somem', 'clientes_nao_voltam'],
      });
      const resultado = diagnosticar(respostas);

      const chavesModulos = resultado.modulosRecomendados.map(m => m.chave);
      expect(chavesModulos).not.toContain('vendas');
      // Verifica que a restrição vem do verticals.ts
      expect(verticals.psicologia.modulos).not.toContain('vendas');
    });

    it('(c) loja NUNCA recomenda agenda', () => {
      const respostas = baseRespostas({
        setor: 'loja',
        doresAtuais: ['agenda_baguncada', 'faltas_remarcacoes'],
        doresCrescimento: ['faltas_remarcacoes'],
      });
      const resultado = diagnosticar(respostas);

      const chavesModulos = resultado.modulosRecomendados.map(m => m.chave);
      expect(chavesModulos).not.toContain('agenda');
      // Verifica que a restrição vem do verticals.ts
      expect(verticals.loja.modulos).not.toContain('agenda');
    });

    it('demora_responder e mesmas_duvidas recomendam ia', () => {
      const respostas = baseRespostas({
        doresAtuais: ['demora_responder', 'mesmas_duvidas'],
        doresCrescimento: ['horas_whatsapp', 'perde_vendas_resposta'],
      });
      const resultado = diagnosticar(respostas);
      const chavesModulos = resultado.modulosRecomendados.map(m => m.chave);
      expect(chavesModulos).toContain('ia');
    });

    it('agenda_baguncada e faltas_remarcacoes recomendam agenda (exceto loja)', () => {
      const respostas = baseRespostas({
        setor: 'odontologia',
        doresAtuais: ['agenda_baguncada'],
        doresCrescimento: ['faltas_remarcacoes'],
      });
      const resultado = diagnosticar(respostas);
      const chavesModulos = resultado.modulosRecomendados.map(m => m.chave);
      expect(chavesModulos).toContain('agenda');
    });

    it('nao_sei_quem_deve e sem_visao_vendas recomendam financeiro+vendas', () => {
      const respostas = baseRespostas({
        doresAtuais: ['nao_sei_quem_deve'],
        doresCrescimento: ['sem_visao_vendas', 'nao_sabe_entra_sai'],
      });
      const resultado = diagnosticar(respostas);
      const chavesModulos = resultado.modulosRecomendados.map(m => m.chave);
      expect(chavesModulos).toContain('financeiro');
      expect(chavesModulos).toContain('vendas');
    });

    it('perde_controle_estoque e compra_demais_falta recomendam financeiro', () => {
      const respostas = baseRespostas({
        doresAtuais: ['perde_controle_estoque'],
        doresCrescimento: ['compra_demais_falta'],
      });
      const resultado = diagnosticar(respostas);
      const chavesModulos = resultado.modulosRecomendados.map(m => m.chave);
      expect(chavesModulos).toContain('financeiro');
    });

    it('clientes sempre incluído quando setor tem o módulo', () => {
      for (const setor of ['odontologia', 'medicina', 'psicologia', 'loja'] as VerticalKey[]) {
        const respostas = baseRespostas({ setor });
        const resultado = diagnosticar(respostas);
        const chavesModulos = resultado.modulosRecomendados.map(m => m.chave);
        expect(chavesModulos).toContain('clientes');
      }
    });
  });

  describe('diagnosticar - explicacaoPorAba traz sub-abas reais não-vazias', () => {
    it('(d) cada explicação tem aba, subAbas não-vazias e comoResolveDor', () => {
      const respostas = baseRespostas({
        setor: 'odontologia',
        doresAtuais: ['demora_responder', 'sem_followup'],
        doresCrescimento: ['perde_vendas_resposta'],
      });
      const resultado = diagnosticar(respostas);

      expect(resultado.explicacaoPorAba.length).toBeGreaterThan(0);

      for (const explicacao of resultado.explicacaoPorAba) {
        expect(explicacao.aba).toBeDefined();
        expect(typeof explicacao.aba).toBe('string');
        expect(explicacao.aba.length).toBeGreaterThan(0);

        expect(explicacao.subAbas).toBeDefined();
        expect(Array.isArray(explicacao.subAbas));
        expect(explicacao.subAbas.length).toBeGreaterThan(0);

        for (const subAba of explicacao.subAbas) {
          expect(subAba.chave).toBeDefined();
          expect(subAba.nome).toBeDefined();
        }

        expect(explicacao.comoResolveDor).toBeDefined();
        expect(typeof explicacao.comoResolveDor).toBe('string');
        expect(explicacao.comoResolveDor.length).toBeGreaterThan(0);
      }
    });

    it('sub-abas correspondem às abas reais do setor em verticals.ts', () => {
      const respostas = baseRespostas({ setor: 'odontologia' });
      const resultado = diagnosticar(respostas);
      const v = verticals.odontologia;

      for (const explicacao of resultado.explicacaoPorAba) {
        // Verifica se a aba existe no setor
        const abaExiste = v.abasFicha.some(a => v.nomesAbas[a] === explicacao.aba);
        expect(abaExiste).toBe(true);

        // Verifica se as sub-abas são chaves reais das abas da ficha
        for (const subAba of explicacao.subAbas) {
          expect(v.abasFicha).toContain(subAba.chave);
          expect(v.nomesAbas[subAba.chave as keyof typeof v.nomesAbas]).toBe(subAba.nome);
        }
      }
    });

    it('setores com abas customizadas (restaurante, padaria, loja) usam nomes corretos', () => {
      // Restaurante: orcamentos → Pedidos
      const respostasRest = baseRespostas({ setor: 'restaurante', doresAtuais: ['sem_followup'] });
      const resultadoRest = diagnosticar(respostasRest);
      const abaPedidos = resultadoRest.explicacaoPorAba.find(e => e.aba === 'Pedidos');
      expect(abaPedidos).toBeDefined();

      // Loja: orcamentos → Pedidos, sem servicos
      const respostasLoja = baseRespostas({ setor: 'loja', doresAtuais: ['sem_followup'] });
      const resultadoLoja = diagnosticar(respostasLoja);
      const abaPedidosLoja = resultadoLoja.explicacaoPorAba.find(e => e.aba === 'Pedidos');
      expect(abaPedidosLoja).toBeDefined();
      const temServicos = resultadoLoja.explicacaoPorAba.some(e => e.aba === 'Serviços');
      expect(temServicos).toBe(false); // Loja não tem aba 'servicos'
    });
  });

  describe('diagnosticar - resumo', () => {
    it('resumo é string não-vazia mencionando módulos e setor', () => {
      const respostas = baseRespostas({
        setor: 'fisioterapia',
        tamanho: '2_a_5',
        doresAtuais: ['demora_responder'],
      });
      const resultado = diagnosticar(respostas);

      expect(resultado.resumo).toBeDefined();
      expect(typeof resultado.resumo).toBe('string');
      expect(resultado.resumo.length).toBeGreaterThan(0);
      expect(resultado.resumo).toContain('Fisioterapia');
      expect(resultado.resumo).toContain('equipe de 2 a 5 pessoas');
    });
  });

  describe('buildSandboxConfig - config determinístico compatível', () => {
    it('(e) devolve id determinístico tipo demo_<setor>', () => {
      for (const setor of ['odontologia', 'psicologia', 'loja', 'restaurante'] as VerticalKey[]) {
        const config = buildSandboxConfig(setor, 'so_eu');
        expect(config.id).toBe(`demo_${setor}`);
      }
    });

    it('id determinístico: mesma entrada sempre mesmo id', () => {
      const config1 = buildSandboxConfig('odontologia', '2_a_5');
      const config2 = buildSandboxConfig('odontologia', '2_a_5');
      expect(config1.id).toBe(config2.id);
    });

    it('todos os campos do BusinessConfig estão presentes e não-vazios', () => {
      const config = buildSandboxConfig('medicina', '6_a_15');

      // Todos os campos obrigatórios do BusinessConfig
      expect(config.id).toBeDefined();
      expect(config.nomeEmpresa).toBeDefined();
      expect(config.nicho).toBeDefined();
      expect(config.icone).toBeDefined();
      expect(config.slogan).toBeDefined();
      expect(config.produtosServicos).toBeDefined();
      expect(config.precos).toBeDefined();
      expect(config.promocoes).toBeDefined();
      expect(config.formasPagamento).toBeDefined();
      expect(config.horarios).toBeDefined();
      expect(config.endereco).toBeDefined();
      expect(config.prazos).toBeDefined();
      expect(config.politicaTroca).toBeDefined();
      expect(config.garantias).toBeDefined();
      expect(config.linkPagamento).toBeDefined();
      expect(config.linkSite).toBeDefined();
      expect(config.whatsapp).toBeDefined();
      expect(config.instagram).toBeDefined();
      expect(config.atendimentoHumano).toBeDefined();
      expect(config.perguntasFrequentes).toBeDefined();
      expect(config.tomDeVoz).toBeDefined();
    });

    it('retorna config completa com todos os campos obrigatórios do BusinessConfig', () => {
      const config = buildSandboxConfig('odontologia', 'so_eu');
      expect(config.id).toBe('demo_odontologia');
      expect(config.nomeEmpresa).toBe('Odontologia (demonstração)');
      expect(config.nicho).toBe('Odontologia');
      expect(config.icone).toBeDefined();
      expect(config.produtosServicos).toBeDefined();
      expect(config.precos).toBeDefined();
      expect(config.promocoes).toBeDefined();
      expect(config.formasPagamento).toBeDefined();
      expect(config.horarios).toBeDefined();
      expect(config.endereco).toBeDefined();
      expect(config.prazos).toBeDefined();
      expect(config.politicaTroca).toBeDefined();
      expect(config.garantias).toBeDefined();
      expect(config.linkPagamento).toBeDefined();
      expect(config.linkSite).toBeDefined();
      expect(config.whatsapp).toBeDefined();
      expect(config.instagram).toBeDefined();
      expect(config.atendimentoHumano).toBeDefined();
      expect(config.perguntasFrequentes).toBeDefined();
      expect(config.tomDeVoz).toBeDefined();
    });

    it('nomeEmpresa inclui "(demonstração)" e nicho usa nome do setor', () => {
      const config = buildSandboxConfig('veterinaria', 'so_eu');
      expect(config.nomeEmpresa).toBe('Veterinária (demonstração)');
      expect(config.nicho).toBe('Veterinária');
    });
  });

  describe('OPCOES_* - listas completas e válidas', () => {
    it('OPCOES_SETOR tem 10 setores iguais a verticalList', () => {
      expect(OPCOES_SETOR).toHaveLength(10);
      const chaves = OPCOES_SETOR.map(o => o.chave).sort();
      const chavesVerticais = Object.keys(verticals).sort();
      expect(chaves).toEqual(chavesVerticais);
    });

    it('OPCOES_TAMANHO tem 4 opções', () => {
      expect(OPCOES_TAMANHO).toHaveLength(4);
      expect(OPCOES_TAMANHO.map(o => o.chave)).toEqual(['so_eu', '2_a_5', '6_a_15', 'mais_de_15']);
    });

    it('OPCOES_DORES_ATUAIS tem 12 opções com chaves únicas', () => {
      expect(OPCOES_DORES_ATUAIS).toHaveLength(12);
      const chaves = OPCOES_DORES_ATUAIS.map(o => o.chave);
      expect(new Set(chaves).size).toBe(12);
    });

    it('OPCOES_DORES_CRESCIMENTO tem 12 opções com chaves únicas', () => {
      expect(OPCOES_DORES_CRESCIMENTO).toHaveLength(12);
      const chaves = OPCOES_DORES_CRESCIMENTO.map(o => o.chave);
      expect(new Set(chaves).size).toBe(12);
    });

    it('novas dores (v2) recomendam os módulos esperados', () => {
      const esperado: Record<string, string[]> = {
        confirmacao_manual: ['agenda', 'mensagens'],
        fichas_papel: ['clientes'],
        caixa_misturado: ['financeiro'],
        sem_campanhas: ['mensagens'],
        fora_horario: ['ia'],
        horarios_vagos: ['agenda', 'mensagens'],
        sem_indicacao: ['mensagens', 'vendas'],
        nao_sabe_lucro: ['financeiro', 'vendas'],
      };
      for (const [dor, mods] of Object.entries(esperado)) {
        const r = diagnosticar({ setor: 'estetica', tamanho: 'so_eu', doresAtuais: [dor], doresCrescimento: [] });
        const chaves = r.modulosRecomendados.map(m => m.chave as string);
        for (const m of mods) expect(chaves, dor).toContain(m);
      }
    });
  });

  describe('segurança - zero fetch, zero Supabase, zero WhatsApp no fluxo', () => {
    const fs = require('node:fs');
    const path = require('node:path');
    const read = (f: string) => fs.readFileSync(path.join(process.cwd(), f), 'utf8');

    const files = [
      'src/demo/quizDiagnostico.ts',
      'src/demo/QuizDiagnosticoUI.tsx',
      'src/demo/ResultadoDiagnostico.tsx',
    ];

    const forbiddenPatterns = [
      'fetch(',
      'localStorage.',
      'sessionStorage.',
      'supabase.',
      'whatsapp.',
      'WhatsApp.',
      '/api/',
      'document.cookie',
      'sendPrompt',
      'generateContent',
      'GoogleGenerativeAI',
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
});