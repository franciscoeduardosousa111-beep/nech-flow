/**
 * Testes para modulePreviewData.ts e DemoModulePreviews.tsx
 * Vitest — roda com npm run test:demo-previews
 */

import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import {
  buildModulePreviews,
  formatarReais,
  ETAPAS_FUNIL_VENDAS,
  ModulePreviews,
  VendasPreview,
  MensagensPreview,
  IaPreview,
} from '../src/demo/modulePreviewData';
import {
  verticals,
  verticalList,
  temModulo,
  VerticalKey,
} from '../src/config/verticals';

const read = (f: string) => fs.readFileSync(path.join(process.cwd(), f), 'utf8');

describe('modulePreviewData - formatarReais (reexportado)', () => {
  it('formata centavos como BRL com separadores corretos', () => {
    expect(formatarReais(123456)).toMatch(/R\$\s*1\.234,56/);
    expect(formatarReais(0)).toMatch(/R\$\s*0,00/);
    expect(formatarReais(50)).toMatch(/R\$\s*0,50/);
    expect(formatarReais(1000000)).toMatch(/R\$\s*10\.000,00/);
  });
});

describe('modulePreviewData - ETAPAS_FUNIL_VENDAS', () => {
  it('tem as 4 etapas iguais ao LeadPipeline (FRIO, MORNO, QUENTE, PRONTO)', () => {
    expect(ETAPAS_FUNIL_VENDAS).toEqual(['FRIO', 'MORNO', 'QUENTE', 'PRONTO']);
    expect(ETAPAS_FUNIL_VENDAS).toHaveLength(4);
  });
});

describe('modulePreviewData - buildModulePreviews estrutura básica', () => {
  const setores = verticalList.map((v) => v.id);

  it('todos os 10 setores retornam estrutura ModulePreviews', () => {
    for (const chave of setores) {
      const previews = buildModulePreviews(chave);
      expect(previews).toBeDefined();
      expect(typeof previews).toBe('object');
      expect(previews).toHaveProperty('vendas');
      expect(previews).toHaveProperty('mensagens');
      expect(previews).toHaveProperty('ia');
    }
  });

  it('vendas é null se e somente se o setor não tem módulo vendas', () => {
    for (const v of verticalList) {
      const previews = buildModulePreviews(v.id);
      const temVendas = temModulo(v, 'vendas');
      if (temVendas) {
        expect(previews.vendas).not.toBeNull();
        expect(previews.vendas).toBeDefined();
      } else {
        expect(previews.vendas).toBeNull();
      }
    }
  });

  it('mensagens é null se e somente se o setor não tem módulo mensagens', () => {
    for (const v of verticalList) {
      const previews = buildModulePreviews(v.id);
      const temMensagens = temModulo(v, 'mensagens');
      if (temMensagens) {
        expect(previews.mensagens).not.toBeNull();
        expect(previews.mensagens).toBeDefined();
      } else {
        expect(previews.mensagens).toBeNull();
      }
    }
  });

  it('ia é null se e somente se o setor não tem módulo ia', () => {
    for (const v of verticalList) {
      const previews = buildModulePreviews(v.id);
      const temIa = temModulo(v, 'ia');
      if (temIa) {
        expect(previews.ia).not.toBeNull();
        expect(previews.ia).toBeDefined();
      } else {
        expect(previews.ia).toBeNull();
      }
    }
  });

  it('Psicologia: vendas=null, mensagens!=null, ia!=null', () => {
    const previews = buildModulePreviews('psicologia');
    expect(previews.vendas).toBeNull();
    expect(previews.mensagens).not.toBeNull();
    expect(previews.ia).not.toBeNull();
    expect(temModulo(verticals.psicologia, 'vendas')).toBe(false);
    expect(temModulo(verticals.psicologia, 'mensagens')).toBe(true);
    expect(temModulo(verticals.psicologia, 'ia')).toBe(true);
  });

  it('Loja: vendas!=null, mensagens!=null, ia!=null (tem todos)', () => {
    const previews = buildModulePreviews('loja');
    expect(previews.vendas).not.toBeNull();
    expect(previews.mensagens).not.toBeNull();
    expect(previews.ia).not.toBeNull();
  });
});

describe('modulePreviewData - Vendas (Kanban) conteúdo', () => {
  it('cada setor com vendas tem 4 colunas (uma por etapa)', () => {
    const setoresComVendas = verticalList.filter((v) => temModulo(v, 'vendas'));
    for (const v of setoresComVendas) {
      const previews = buildModulePreviews(v.id);
      expect(previews.vendas).not.toBeNull();
      expect(previews.vendas!.colunas).toHaveLength(4);
    }
  });

  it('colunas têm etapas na ordem correta: FRIO, MORNO, QUENTE, PRONTO', () => {
    const previews = buildModulePreviews('odontologia');
    const etapas = previews.vendas!.colunas.map((c) => c.etapa);
    expect(etapas).toEqual(['FRIO', 'MORNO', 'QUENTE', 'PRONTO']);
  });

  it('cada coluna tem exatamente 2 cards', () => {
    const setoresComVendas = verticalList.filter((v) => temModulo(v, 'vendas'));
    for (const v of setoresComVendas) {
      const previews = buildModulePreviews(v.id);
      for (const coluna of previews.vendas!.colunas) {
        expect(coluna.cards).toHaveLength(2);
      }
    }
  });

  it('cada card tem título, cliente e valorCentavos (inteiro > 0)', () => {
    const previews = buildModulePreviews('odontologia');
    for (const coluna of previews.vendas!.colunas) {
      for (const card of coluna.cards) {
        expect(typeof card.titulo).toBe('string');
        expect(card.titulo.length).toBeGreaterThan(0);
        expect(typeof card.cliente).toBe('string');
        expect(card.cliente.length).toBeGreaterThan(0);
        expect(Number.isInteger(card.valorCentavos)).toBe(true);
        expect(card.valorCentavos).toBeGreaterThan(0);
      }
    }
  });

  it('títulos das colunas usam os nomes reais do LeadPipeline', () => {
    const previews = buildModulePreviews('odontologia');
    expect(previews.vendas!.colunas[0].titulo).toBe('Leads Frios (Curiosidade)');
    expect(previews.vendas!.colunas[1].titulo).toBe('Leads Mornos (Interesse)');
    expect(previews.vendas!.colunas[2].titulo).toBe('Leads Quentes (Cotação)');
    expect(previews.vendas!.colunas[3].titulo).toBe('Prontos para Comprar');
  });

  it('vocabulário do setor aparece nos títulos dos cards (ex.: "venda", "cliente")', () => {
    const previewsOdonto = buildModulePreviews('odontologia');
    const previewsRestaurante = buildModulePreviews('restaurante');
    const previewsLoja = buildModulePreviews('loja');

    // Odontologia usa "Venda" e "Paciente"
    const cardsOdonto = previewsOdonto.vendas!.colunas.flatMap((c) => c.cards);
    expect(cardsOdonto.some((c) => c.titulo.includes('Venda') || c.titulo.includes('venda'))).toBe(true);

    // Restaurante usa "Pedido" e "Cliente"
    const cardsRest = previewsRestaurante.vendas!.colunas.flatMap((c) => c.cards);
    expect(cardsRest.some((c) => c.titulo.includes('Pedido') || c.titulo.includes('pedido'))).toBe(true);

    // Loja usa "Venda" e "Cliente"
    const cardsLoja = previewsLoja.vendas!.colunas.flatMap((c) => c.cards);
    expect(cardsLoja.some((c) => c.titulo.includes('Venda') || c.titulo.includes('venda'))).toBe(true);
  });
});

describe('modulePreviewData - Mensagens conteúdo', () => {
  const setoresComMensagens = verticalList.filter((v) => temModulo(v, 'mensagens'));

  it('todos os setores (exceto nenhum — todos têm mensagens) têm prévia', () => {
    for (const v of setoresComMensagens) {
      const previews = buildModulePreviews(v.id);
      expect(previews.mensagens).not.toBeNull();
      expect(previews.mensagens).toBeDefined();
    }
  });

  it('cada prévia tem exatamente 3 conversas', () => {
    for (const v of setoresComMensagens) {
      const previews = buildModulePreviews(v.id);
      expect(previews.mensagens!.conversas).toHaveLength(3);
    }
  });

  it('cada conversa tem cliente, ultimaMensagem, horario, lida (boolean)', () => {
    const previews = buildModulePreviews('odontologia');
    for (const conversa of previews.mensagens!.conversas) {
      expect(typeof conversa.cliente).toBe('string');
      expect(conversa.cliente.length).toBeGreaterThan(0);
      expect(typeof conversa.ultimaMensagem).toBe('string');
      expect(conversa.ultimaMensagem.length).toBeGreaterThan(0);
      expect(typeof conversa.horario).toBe('string');
      expect(conversa.horario).toMatch(/^\d{2}:\d{2}$/);
      expect(typeof conversa.lida).toBe('boolean');
    }
  });

  it('pelo menos uma conversa é lida e uma não lida', () => {
    const previews = buildModulePreviews('odontologia');
    const lidas = previews.mensagens!.conversas.filter((c) => c.lida);
    const naoLidas = previews.mensagens!.conversas.filter((c) => !c.lida);
    expect(lidas.length).toBeGreaterThan(0);
    expect(naoLidas.length).toBeGreaterThan(0);
  });

  it('explicacaoWidget existe e menciona "widget do site" e "caixa de entrada"', () => {
    const previews = buildModulePreviews('odontologia');
    expect(typeof previews.mensagens!.explicacaoWidget).toBe('string');
    expect(previews.mensagens!.explicacaoWidget.length).toBeGreaterThan(0);
    expect(previews.mensagens!.explicacaoWidget.toLowerCase()).toContain('widget do site');
    expect(previews.mensagens!.explicacaoWidget.toLowerCase()).toContain('caixa de entrada');
  });

  it('vocabulário do setor aparece nas conversas (cliente, agendamento)', () => {
    const previewsOdonto = buildModulePreviews('odontologia');
    const previewsRestaurante = buildModulePreviews('restaurante');

    // Odontologia: "Paciente", "Consulta"
    const conversasOdonto = previewsOdonto.mensagens!.conversas;
    expect(conversasOdonto.some((c) => c.cliente.includes('Paciente'))).toBe(true);
    expect(conversasOdonto.some((c) => c.ultimaMensagem.toLowerCase().includes('consulta'))).toBe(true);

    // Restaurante: "Cliente", "Reserva"
    const conversasRest = previewsRestaurante.mensagens!.conversas;
    expect(conversasRest.some((c) => c.cliente.includes('Cliente'))).toBe(true);
    expect(conversasRest.some((c) => c.ultimaMensagem.toLowerCase().includes('reserva'))).toBe(true);
  });
});

describe('modulePreviewData - IA conteúdo', () => {
  const setoresComIa = verticalList.filter((v) => temModulo(v, 'ia'));

  it('todos os setores (exceto nenhum — todos têm ia) têm prévia', () => {
    for (const v of setoresComIa) {
      const previews = buildModulePreviews(v.id);
      expect(previews.ia).not.toBeNull();
      expect(previews.ia).toBeDefined();
    }
  });

  it('conversaSimulada tem perguntaCliente e respostaRobo (strings não vazias)', () => {
    const previews = buildModulePreviews('odontologia');
    expect(typeof previews.ia!.conversaSimulada.perguntaCliente).toBe('string');
    expect(previews.ia!.conversaSimulada.perguntaCliente.length).toBeGreaterThan(0);
    expect(typeof previews.ia!.conversaSimulada.respostaRobo).toBe('string');
    expect(previews.ia!.conversaSimulada.respostaRobo.length).toBeGreaterThan(0);
  });

  it('baseConhecimento tem 3 itens com topico e conteudo', () => {
    const previews = buildModulePreviews('odontologia');
    expect(previews.ia!.baseConhecimento).toHaveLength(3);
    for (const item of previews.ia!.baseConhecimento) {
      expect(typeof item.topico).toBe('string');
      expect(item.topico.length).toBeGreaterThan(0);
      expect(typeof item.conteudo).toBe('string');
      expect(item.conteudo.length).toBeGreaterThan(0);
    }
  });

  it('quebraObjecao tem objeccao e resposta (strings não vazias)', () => {
    const previews = buildModulePreviews('odontologia');
    expect(typeof previews.ia!.quebraObjecao.objeccao).toBe('string');
    expect(previews.ia!.quebraObjecao.objeccao.length).toBeGreaterThan(0);
    expect(typeof previews.ia!.quebraObjecao.resposta).toBe('string');
    expect(previews.ia!.quebraObjecao.resposta.length).toBeGreaterThan(0);
  });

  it('vocabulário do setor aparece na conversa simulada e base de conhecimento', () => {
    const previewsOdonto = buildModulePreviews('odontologia');
    const previewsRestaurante = buildModulePreviews('restaurante');

    // Odontologia: "Paciente", "Consulta", "Dentista"
    const conversaOdonto = previewsOdonto.ia!.conversaSimulada;
    expect(conversaOdonto.perguntaCliente.toLowerCase()).toContain('consulta');
    expect(conversaOdonto.respostaRobo.toLowerCase()).toContain('dentista');

    // Restaurante: "Cliente", "Reserva", "Recurso"
    const conversaRest = previewsRestaurante.ia!.conversaSimulada;
    expect(conversaRest.perguntaCliente.toLowerCase()).toContain('reserva');
    expect(conversaRest.respostaRobo.toLowerCase()).toContain('recurso');
  });

  it('não usa markdown cru nem asteriscos soltos nos textos', () => {
    const previews = buildModulePreviews('odontologia');
    const allText = [
      previews.ia!.conversaSimulada.perguntaCliente,
      previews.ia!.conversaSimulada.respostaRobo,
      ...previews.ia!.baseConhecimento.map((i) => i.conteudo),
      previews.ia!.quebraObjecao.objeccao,
      previews.ia!.quebraObjecao.resposta,
    ].join(' ');

    // Não deve ter markdown cru como **negrito** ou *itálico* (asteriscos soltos)
    expect(allText).not.toMatch(/\*\*[^*]+\*\*/);
    expect(allText).not.toMatch(/\*[^*]+\*/);
    // Não deve ter cabeçalhos markdown
    expect(allText).not.toMatch(/^#+\s/m);
  });
});

describe('modulePreviewData - varredura de segurança (sem rede, storage, API, R$ literal, setInterval)', () => {
  const files = ['src/demo/modulePreviewData.ts', 'src/demo/DemoModulePreviews.tsx'];
  const forbiddenPatterns = [
    'fetch(',
    'localStorage',
    'sessionStorage',
    'useSession',
    '/api/',
    'document.cookie',
    'setInterval',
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

describe('DemoModulePreviews.tsx - estrutura básica', () => {
  const content = read('src/demo/DemoModulePreviews.tsx');

  it('exporta componente DemoModulePreviews', () => {
    expect(content).toContain('export function DemoModulePreviews');
  });

  it('importa buildModulePreviews e formatarReais de modulePreviewData', () => {
    expect(content).toContain("from './modulePreviewData'");
    expect(content).toContain('buildModulePreviews');
    expect(content).toContain('formatarReais');
  });

  it('usa ExemploFicticioBadge (selo "Exemplo fictício")', () => {
    expect(content).toContain('Exemplo fictício');
    expect(content).toContain('AlertTriangle');
  });

  it('não tem botões que gravam (sem onClick, sem type="submit")', () => {
    expect(content).not.toContain('onClick');
    expect(content).not.toContain('type="submit"');
  });

  it('renderiza Vendas, Mensagens, IA condicionalmente', () => {
    expect(content).toContain('previews.vendas &&');
    expect(content).toContain('previews.mensagens &&');
    expect(content).toContain('previews.ia &&');
  });

  it('usa listas semânticas (ul/li) para conversas', () => {
    expect(content).toContain('<ul');
    expect(content).toContain('<li');
    expect(content).toContain('role="list"');
  });

  it('mostra "Lida" e "Não lida" em TEXTO (não só cor)', () => {
    expect(content).toContain('Lida');
    expect(content).toContain('Não lida');
  });

  it('Kanban tem scroll horizontal (overflow-x-auto) para mobile', () => {
    expect(content).toContain('overflow-x-auto');
  });

  it('reaproveita PreviewCard e ExemploFicticioBadge do DemoPreview (não duplica)', () => {
    // Verifica que a estrutura do cartão e badge são iguais
    expect(content).toContain('PreviewCard');
    expect(content).toContain('ExemploFicticioBadge');
  });
});