/**
 * Dados de prévia dos módulos Vendas, Mensagens e IA para a página /demonstracao.
 * Puro: sem React, sem chamadas de rede, sem storage, sem API.
 * Valores em CENTAVOS (inteiros).
 * Reaproveita formatarReais de sampleData.ts.
 */

import {
  verticals,
  VerticalKey,
  temModulo,
  VerticalDefinition,
  ModuloVertical,
} from '../config/verticals';
import { formatarReais } from './sampleData';

export type { VerticalKey } from '../config/verticals';

/** Etapas do funil de vendas (iguais às do sistema em LeadPipeline). */
export const ETAPAS_FUNIL_VENDAS = ['FRIO', 'MORNO', 'QUENTE', 'PRONTO'] as const;
export type EtapaFunilVendas = (typeof ETAPAS_FUNIL_VENDAS)[number];

/** Card do Kanban de vendas. */
export interface VendaCard {
  titulo: string;
  cliente: string;
  valorCentavos: number;
}

/** Coluna do Kanban de vendas. */
export interface VendaColumn {
  etapa: EtapaFunilVendas;
  titulo: string;
  cards: VendaCard[];
}

/** Prévia do módulo Vendas. */
export interface VendasPreview {
  colunas: VendaColumn[];
}

/** Conversa de exemplo para Mensagens. */
export interface ConversaExemplo {
  cliente: string;
  ultimaMensagem: string;
  horario: string;
  lida: boolean;
}

/** Prévia do módulo Mensagens. */
export interface MensagensPreview {
  conversas: ConversaExemplo[];
  explicacaoWidget: string;
}

/** Item da base de conhecimento para IA. */
export interface ConhecimentoItem {
  topico: string;
  conteudo: string;
}

/** Exemplo de quebra de objeção para IA. */
export interface ObjecaoExemplo {
  objeccao: string;
  resposta: string;
}

/** Conversa simulada para IA. */
export interface ConversaSimulada {
  perguntaCliente: string;
  respostaRobo: string;
}

/** Prévia do módulo IA. */
export interface IaPreview {
  conversaSimulada: ConversaSimulada;
  baseConhecimento: ConhecimentoItem[];
  quebraObjecao: ObjecaoExemplo;
}

/** Resultado completo das prévias dos módulos. */
export interface ModulePreviews {
  vendas: VendasPreview | null;
  mensagens: MensagensPreview | null;
  ia: IaPreview | null;
}

/** Títulos das etapas do funil para exibição (usados no LeadPipeline). */
const TITULOS_ETAPAS: Record<EtapaFunilVendas, string> = {
  FRIO: 'Leads Frios (Curiosidade)',
  MORNO: 'Leads Mornos (Interesse)',
  QUENTE: 'Leads Quentes (Cotação)',
  PRONTO: 'Prontos para Comprar',
};

/** Gera 2 cards de exemplo por etapa do funil.
 * Títulos usam construções neutras sem adjetivos/particípios flexionados em gênero. */
function buildVendaCards(v: VerticalDefinition, etapa: EtapaFunilVendas): VendaCard[] {
  const clienteLabel = v.rotulos.cliente;
  const vendaLabel = v.rotulos.venda;

  const cardsPorEtapa: Record<EtapaFunilVendas, VendaCard[]> = {
    FRIO: [
      { titulo: `Novo interesse — ${clienteLabel}`, cliente: 'Ana Costa', valorCentavos: 15000 },
      { titulo: `Contato inicial — ${vendaLabel}`, cliente: 'Carlos Oliveira', valorCentavos: 8000 },
    ],
    MORNO: [
      { titulo: `Solicitação de orçamento — ${vendaLabel}`, cliente: 'Maria Silva', valorCentavos: 25000 },
      { titulo: `Aguardando resposta — ${vendaLabel}`, cliente: 'João Santos', valorCentavos: 18000 },
    ],
    QUENTE: [
      { titulo: `Orçamento aprovado — ${vendaLabel}`, cliente: 'Fernanda Rocha', valorCentavos: 45000 },
      { titulo: `Negociação final — ${vendaLabel}`, cliente: 'Paulo Mendes', valorCentavos: 38000 },
    ],
    PRONTO: [
      { titulo: `Fechamento — ${vendaLabel}`, cliente: 'Roberto Lima', valorCentavos: 52000 },
      { titulo: `Pagamento confirmado — ${vendaLabel}`, cliente: 'Juliana Alves', valorCentavos: 30000 },
    ],
  };

  return cardsPorEtapa[etapa];
}

/** Constrói a prévia do módulo Vendas. */
function buildVendasPreview(v: VerticalDefinition): VendasPreview {
  const colunas: VendaColumn[] = ETAPAS_FUNIL_VENDAS.map((etapa) => ({
    etapa,
    titulo: TITULOS_ETAPAS[etapa],
    cards: buildVendaCards(v, etapa),
  }));

  return { colunas };
}

/** Constrói a prévia do módulo Mensagens. */
function buildMensagensPreview(v: VerticalDefinition): MensagensPreview {
  const clienteLabel = v.rotulos.cliente;
  const agendamentoLabel = v.rotulos.agendamento;

  const conversas: ConversaExemplo[] = [
    {
      cliente: `${clienteLabel} Maria Silva`,
      ultimaMensagem: `Gostaria de agendar ${agendamentoLabel.toLowerCase()} para amanhã de manhã.`,
      horario: '10:30',
      lida: false,
    },
    {
      cliente: `${clienteLabel} João Santos`,
      ultimaMensagem: 'Obrigado pelo orçamento! Vou analisar e retorno.',
      horario: '09:15',
      lida: true,
    },
    {
      cliente: `${clienteLabel} Ana Costa`,
      ultimaMensagem: 'O produto chegou! Está tudo certo.',
      horario: '16:45',
      lida: true,
    },
  ];

  const explicacaoWidget = `O widget do site é um chat que a empresa coloca no site dela: o visitante conversa e a conversa chega na caixa de entrada. Uma pessoa da equipe assume a conversa quando precisar.`;

  return { conversas, explicacaoWidget };
}

/** Constrói a prévia do módulo IA. */
function buildIaPreview(v: VerticalDefinition): IaPreview {
  const clienteLabel = v.rotulos.cliente;
  const agendamentoLabel = v.rotulos.agendamento;
  const profissionalLabel = v.rotulos.profissional;
  const nicho = v.nome;

  const conversaSimulada: ConversaSimulada = {
    perguntaCliente: `Olá, gostaria de saber como funciona o ${agendamentoLabel.toLowerCase()} e quais são os valores.`,
    respostaRobo: `Olá! No ${nicho} nós oferecemos ${agendamentoLabel.toLowerCase()} com ${profissionalLabel.toLowerCase()}s especializados. Os valores variam conforme o tipo de atendimento. Posso te passar mais detalhes ou agendar uma conversa com a equipe?`,
  };

  const baseConhecimento: ConhecimentoItem[] = [
    {
      topico: 'Horários de atendimento',
      conteudo: `Atendemos de segunda a sexta, das 8h às 18h. ${agendamentoLabel}s aos sábados sob consulta.`,
    },
    {
      topico: 'Formas de pagamento',
      conteudo: 'Aceitamos PIX, cartão de crédito/débito e boleto. Parcelamento em até 12x no cartão.',
    },
    {
      topico: 'Cancelamento e reagendamento',
      conteudo: `Pedimos aviso de 24h para cancelar ou reagendar ${agendamentoLabel.toLowerCase()}s sem custo.`,
    },
  ];

  const quebraObjecao: ObjecaoExemplo = {
    objeccao: 'Está muito caro, não tenho orçamento agora.',
    resposta: `Entendo. Muitos ${clienteLabel.toLowerCase()}s sentem isso no começo. O que inclui no ${agendamentoLabel.toLowerCase()} é [detalhes do que está incluso]. Além disso, temos opções de parcelamento. Que tal a gente ver o que cabe no seu bolso?`,
  };

  return { conversaSimulada, baseConhecimento, quebraObjecao };
}

/** Função principal: devolve prévias dos módulos para um setor. */
export function buildModulePreviews(chave: VerticalKey): ModulePreviews {
  const v = verticals[chave];

  return {
    vendas: temModulo(v, 'vendas') ? buildVendasPreview(v) : null,
    mensagens: temModulo(v, 'mensagens') ? buildMensagensPreview(v) : null,
    ia: temModulo(v, 'ia') ? buildIaPreview(v) : null,
  };
}

/** Reexporta formatarReais para uso nos componentes. */
export { formatarReais } from './sampleData';