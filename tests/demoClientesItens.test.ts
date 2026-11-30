/**
 * Testes para correções da Fase 3.1:
 * - Itens do módulo Clientes (Problema 1)
 * - Textos do Kanban sem flexão de gênero (Problema 2)
 * Vitest — roda com npm run test:demo-clientes
 */

import { describe, it, expect } from 'vitest';
import {
  buildSectorOverview,
  listDemoSectors,
  ITENS_CLIENTES_POR_ABA,
} from '../src/demo/demoSectors';
import {
  buildModulePreviews,
  ETAPAS_FUNIL_VENDAS,
} from '../src/demo/modulePreviewData';
import {
  verticals,
  verticalList,
  temModulo,
  VerticalKey,
} from '../src/config/verticals';

describe('Fase 3.1 - Problema 1: Itens do módulo Clientes', () => {
  const setores = verticalList.map((v) => v.id);

  it('para cada setor: item Fotos existe se e só se "imagens" está em abasFicha', () => {
    for (const chave of setores) {
      const v = verticals[chave];
      const overview = buildSectorOverview(chave);
      const moduloClientes = overview.modulos.find((m) => m.chave === 'clientes');
      expect(moduloClientes).toBeDefined();

      const temFotos = moduloClientes!.itens.includes(ITENS_CLIENTES_POR_ABA.imagens.itemBase);
      const temAbaImagens = v.abasFicha.includes('imagens');
      expect(temFotos).toBe(temAbaImagens);
    }
  });

  it('para cada setor: item Questionários existe se e só se "questionario" está em abasFicha', () => {
    for (const chave of setores) {
      const v = verticals[chave];
      const overview = buildSectorOverview(chave);
      const moduloClientes = overview.modulos.find((m) => m.chave === 'clientes');
      expect(moduloClientes).toBeDefined();

      const temQuestionarios = moduloClientes!.itens.includes(ITENS_CLIENTES_POR_ABA.questionario.itemBase);
      const temAbaQuestionario = v.abasFicha.includes('questionario');
      expect(temQuestionarios).toBe(temAbaQuestionario);
    }
  });

  it('para cada setor: item Documentos existe se e só se "documentos" está em abasFicha', () => {
    for (const chave of setores) {
      const v = verticals[chave];
      const overview = buildSectorOverview(chave);
      const moduloClientes = overview.modulos.find((m) => m.chave === 'clientes');
      expect(moduloClientes).toBeDefined();

      const temDocumentos = moduloClientes!.itens.includes(ITENS_CLIENTES_POR_ABA.documentos.itemBase);
      const temAbaDocumentos = v.abasFicha.includes('documentos');
      expect(temDocumentos).toBe(temAbaDocumentos);
    }
  });

  it('para cada setor: item de orçamentos usa v.nomesAbas.orcamentos', () => {
    for (const chave of setores) {
      const v = verticals[chave];
      const overview = buildSectorOverview(chave);
      const moduloClientes = overview.modulos.find((m) => m.chave === 'clientes');
      expect(moduloClientes).toBeDefined();

      // O item de orçamentos deve ser o nome customizado da aba (se houver) ou "Orçamentos"
      const itemOrcamentosEsperado = v.nomesAbas.orcamentos || ITENS_CLIENTES_POR_ABA.orcamentos.itemBase;
      expect(moduloClientes!.itens).toContain(itemOrcamentosEsperado);
    }
  });

  it('"Cadastro e histórico" sempre existe no módulo Clientes', () => {
    for (const chave of setores) {
      const overview = buildSectorOverview(chave);
      const moduloClientes = overview.modulos.find((m) => m.chave === 'clientes');
      expect(moduloClientes).toBeDefined();
      expect(moduloClientes!.itens).toContain('Cadastro e histórico');
    }
  });

  it('textos dos itens de Fotos, Questionários e Documentos são exatamente os de ITENS_CLIENTES_POR_ABA.itemBase', () => {
    for (const chave of setores) {
      const v = verticals[chave];
      const overview = buildSectorOverview(chave);
      const moduloClientes = overview.modulos.find((m) => m.chave === 'clientes');
      expect(moduloClientes).toBeDefined();

      const itens = moduloClientes!.itens;

      // Fotos
      if (v.abasFicha.includes('imagens')) {
        expect(itens).toContain(ITENS_CLIENTES_POR_ABA.imagens.itemBase);
      }

      // Questionários
      if (v.abasFicha.includes('questionario')) {
        expect(itens).toContain(ITENS_CLIENTES_POR_ABA.questionario.itemBase);
      }

      // Documentos
      if (v.abasFicha.includes('documentos')) {
        expect(itens).toContain(ITENS_CLIENTES_POR_ABA.documentos.itemBase);
      }
    }
  });

  it('Restaurante e Padaria não têm Fotos/Questionários/Documentos', () => {
    for (const chave of ['restaurante', 'padaria'] as VerticalKey[]) {
      const v = verticals[chave];
      const overview = buildSectorOverview(chave);
      const moduloClientes = overview.modulos.find((m) => m.chave === 'clientes');
      expect(moduloClientes).toBeDefined();

      const itens = moduloClientes!.itens;
      expect(itens).not.toContain(ITENS_CLIENTES_POR_ABA.imagens.itemBase);
      expect(itens).not.toContain(ITENS_CLIENTES_POR_ABA.questionario.itemBase);
      expect(itens).not.toContain(ITENS_CLIENTES_POR_ABA.documentos.itemBase);

      // Mas têm "Pedidos" (nome customizado de orçamentos)
      expect(itens).toContain('Pedidos');
    }
  });

  it('Loja tem Documentos e não tem Fotos/Questionários', () => {
    const chave: VerticalKey = 'loja';
    const v = verticals[chave];
    const overview = buildSectorOverview(chave);
    const moduloClientes = overview.modulos.find((m) => m.chave === 'clientes');
    expect(moduloClientes).toBeDefined();

    const itens = moduloClientes!.itens;
    expect(itens).toContain(ITENS_CLIENTES_POR_ABA.documentos.itemBase);
    expect(itens).not.toContain(ITENS_CLIENTES_POR_ABA.imagens.itemBase);
    expect(itens).not.toContain(ITENS_CLIENTES_POR_ABA.questionario.itemBase);

    // Loja também usa "Pedidos" para orçamentos
    expect(itens).toContain('Pedidos');
  });
});

describe('Fase 3.1 - Problema 2: Textos do Kanban sem flexão de gênero', () => {
  const setoresComVendas = verticalList.filter((v) => temModulo(v, 'vendas')).map((v) => v.id);

  it('nenhum título de card do Kanban termina com "fechada"', () => {
    for (const chave of setoresComVendas) {
      const previews = buildModulePreviews(chave);
      expect(previews.vendas).not.toBeNull();

      const todosTitulos = previews.vendas!.colunas.flatMap((c) => c.cards.map((card) => card.titulo));

      for (const titulo of todosTitulos) {
        expect(titulo.toLowerCase()).not.toMatch(/fechada$/);
      }
    }
  });

  it('nenhum título de card do Kanban contém "interessado" como palavra final flexionada', () => {
    for (const chave of setoresComVendas) {
      const previews = buildModulePreviews(chave);
      expect(previews.vendas).not.toBeNull();

      const todosTitulos = previews.vendas!.colunas.flatMap((c) => c.cards.map((card) => card.titulo));

      for (const titulo of todosTitulos) {
        // "interessado" como palavra isolada no final (masculino) ou "interessada" (feminino)
        // Não deve aparecer como adjetivo flexionado
        expect(titulo.toLowerCase()).not.toMatch(/\binteressad[oa]\b/);
      }
    }
  });

  it('Restaurante: nenhum título contém "Pedido fechada" nem "Pedido interessado"', () => {
    const previews = buildModulePreviews('restaurante');
    expect(previews.vendas).not.toBeNull();

    const todosTitulos = previews.vendas!.colunas.flatMap((c) => c.cards.map((card) => card.titulo));

    for (const titulo of todosTitulos) {
      expect(titulo.toLowerCase()).not.toContain('pedido fechada');
      expect(titulo.toLowerCase()).not.toContain('pedido interessado');
      expect(titulo.toLowerCase()).not.toContain('pedido interessada');
    }
  });

  it('títulos usam construções neutras: "Fechamento —", "Pagamento confirmado —", "Novo interesse —", "Solicitação de orçamento —"', () => {
    for (const chave of setoresComVendas) {
      const previews = buildModulePreviews(chave);
      expect(previews.vendas).not.toBeNull();

      const todosTitulos = previews.vendas!.colunas.flatMap((c) => c.cards.map((card) => card.titulo));

      // Verifica que os padrões neutros estão presentes
      const temFechamento = todosTitulos.some((t) => t.includes('Fechamento —'));
      const temPagamentoConfirmado = todosTitulos.some((t) => t.includes('Pagamento confirmado —'));
      const temNovoInteresse = todosTitulos.some((t) => t.includes('Novo interesse —'));
      const temSolicitacaoOrcamento = todosTitulos.some((t) => t.includes('Solicitação de orçamento —'));

      expect(temFechamento).toBe(true);
      expect(temPagamentoConfirmado).toBe(true);
      expect(temNovoInteresse).toBe(true);
      expect(temSolicitacaoOrcamento).toBe(true);
    }
  });

  it('vocabulário do setor ainda aparece nos títulos (ex.: "Pedido", "Venda", "Paciente")', () => {
    const previewsRestaurante = buildModulePreviews('restaurante');
    const previewsOdonto = buildModulePreviews('odontologia');
    const previewsLoja = buildModulePreviews('loja');

    const titulosRest = previewsRestaurante.vendas!.colunas.flatMap((c) => c.cards.map((card) => card.titulo));
    const titulosOdonto = previewsOdonto.vendas!.colunas.flatMap((c) => c.cards.map((card) => card.titulo));
    const titulosLoja = previewsLoja.vendas!.colunas.flatMap((c) => c.cards.map((card) => card.titulo));

    // Restaurante usa "Pedido"
    expect(titulosRest.some((t) => t.includes('Pedido'))).toBe(true);

    // Odontologia usa "Venda"
    expect(titulosOdonto.some((t) => t.includes('Venda'))).toBe(true);

    // Loja usa "Venda"
    expect(titulosLoja.some((t) => t.includes('Venda'))).toBe(true);
  });
});