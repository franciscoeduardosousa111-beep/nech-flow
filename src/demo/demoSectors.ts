/**
 * Lógica pura da página de demonstração (/demonstracao).
 * Deriva tudo de src/config/verticals.ts — não duplica listas.
 * Sem React, sem efeitos colaterais, sem I/O.
 */

import {
  verticals,
  verticalList,
  VerticalKey,
  VerticalDefinition,
  MODULOS_DISPONIVEIS,
  ModuloVertical,
  ROTULOS_DOS_MODULOS,
  temModulo,
  isVerticalKey,
  AbaFicha,
} from '../config/verticals';
import { MODULO_DESCRICOES, ModuloChave, getModuloDescricao } from './moduleDescriptions';

/** Módulos vendidos à parte (decisão comercial; revisar com a Emylle). */
export const MODULOS_EXTRA_NA_VENDA: ModuloVertical[] = ['financeiro']; // decisão comercial; revisar com a Emylle

/**
 * Mapa dos itens do módulo Clientes para as abas da ficha que os sustentam.
 * Cada item depende da existência da respectiva aba em v.abasFicha.
 */
export const ITENS_CLIENTES_POR_ABA: Record<string, { aba: AbaFicha; itemBase: string }> = {
  orcamentos: { aba: 'orcamentos', itemBase: 'Orçamentos' },
  documentos: { aba: 'documentos', itemBase: 'Documentos com modelos para imprimir ou salvar em PDF' },
  imagens: { aba: 'imagens', itemBase: 'Fotos de antes e depois' },
  questionario: { aba: 'questionario', itemBase: 'Questionários' },
};

/** Mapa de ícones Lucide por setor (chave do vertical). */
const ICONES_SETOR: Record<VerticalKey, string> = {
  odontologia: 'Tooth',
  medicina: 'HeartPulse',
  veterinaria: 'PawPrint',
  fisioterapia: 'Activity',
  psicologia: 'Brain',
  estetica: 'Sparkles',
  restaurante: 'UtensilsCrossed',
  padaria: 'Wheat',
  loja: 'ShoppingBag',
  servicos: 'Wrench',
};

/** Tradução simples do mapa de regiões para texto legível. */
function mapaRegioesTexto(mapa: VerticalDefinition['mapaRegioes']): string {
  switch (mapa) {
    case 'dental':
      return 'odontograma';
    case 'corpo':
      return 'mapa do corpo';
    case 'animal':
      return 'mapa do animal';
    case 'veiculo':
      return 'mapa do veículo';
    case 'nenhum':
      return 'sem mapa';
    default:
      return 'sem mapa';
  }
}

/** Vocabulário do setor formatado para exibição. */
function buildVocabulario(v: VerticalDefinition) {
  return {
    cliente: v.rotulos.cliente,
    agenda: v.rotulos.agenda,
    profissional: v.rotulos.profissional,
    agendamento: v.rotulos.agendamento,
  };
}

/** Abas da ficha formatadas para exibição. */
function buildAbasDaFicha(v: VerticalDefinition) {
  return v.abasFicha.map((aba) => ({
    chave: aba,
    nome: v.nomesAbas[aba],
  }));
}

/** Overview completo de um setor para a página de demonstração. */
export interface SectorOverview {
  chave: VerticalKey;
  nome: string;
  icone: string;
  vocabulario: ReturnType<typeof buildVocabulario>;
  mapaRegioes: string;
  abasDaFicha: ReturnType<typeof buildAbasDaFicha>;
  modulos: Array<{
    chave: ModuloChave;
    rotulo: string;
    incluido: boolean;
    tag?: string;
    descricao: string;
    itens: string[];
  }>;
}

/** Constrói os itens do módulo Clientes derivados das abas da ficha do setor. */
function buildItensClientes(v: VerticalDefinition): string[] {
  const itens: string[] = ['Cadastro e histórico'];
  const abas = new Set(v.abasFicha);

  for (const [chave, { aba, itemBase }] of Object.entries(ITENS_CLIENTES_POR_ABA)) {
    if (abas.has(aba)) {
      // Só o item de orçamentos usa o nome customizado da aba (ex.: "Pedidos" em Restaurante/Padaria)
      // Os demais itens (imagens, questionario, documentos) mantêm o texto base
      const nomeAba = chave === 'orcamentos' ? v.nomesAbas[aba] : undefined;
      itens.push(nomeAba || itemBase);
    }
  }
  return itens;
}

/** Lista todos os setores disponíveis para a demonstração. */
export function listDemoSectors(): Array<{ chave: VerticalKey; nome: string; icone: string }> {
  return verticalList.map((v) => ({
    chave: v.id,
    nome: v.nome,
    icone: ICONES_SETOR[v.id],
  }));
}

/** Constrói o overview completo de um setor. */
export function buildSectorOverview(chave: VerticalKey): SectorOverview {
  const v = verticals[chave];

  const modulos = MODULOS_DISPONIVEIS.map((modulo): SectorOverview['modulos'][0] => {
    const descricao = getModuloDescricao(modulo);
    const incluido = temModulo(v, modulo);
    const tag = MODULOS_EXTRA_NA_VENDA.includes(modulo) ? 'Módulo extra' : undefined;

    // Para o módulo Clientes, deriva os itens das abas da ficha do setor
    let itens = descricao.itens;
    if (modulo === 'clientes') {
      itens = buildItensClientes(v);
    }

    return {
      chave: modulo,
      rotulo: ROTULOS_DOS_MODULOS[modulo],
      incluido,
      tag,
      descricao: descricao.frase,
      itens,
    };
  });

  return {
    chave: v.id,
    nome: v.nome,
    icone: ICONES_SETOR[v.id],
    vocabulario: buildVocabulario(v),
    mapaRegioes: mapaRegioesTexto(v.mapaRegioes),
    abasDaFicha: buildAbasDaFicha(v),
    modulos,
  };
}

/** Parseia e valida o parâmetro ?setor= da URL. */
export function parseDemoSector(valor: unknown): VerticalKey {
  if (isVerticalKey(valor)) {
    return valor;
  }
  // Retorna o primeiro setor da lista como fallback
  return verticalList[0].id;
}