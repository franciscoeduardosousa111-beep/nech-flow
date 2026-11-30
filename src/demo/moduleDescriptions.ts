/**
 * Descrições puras dos 6 módulos da plataforma.
 * Usadas apenas na página pública /demonstracao.
 * Sem React, sem efeitos colaterais.
 */

export type ModuloChave = 'clientes' | 'agenda' | 'vendas' | 'mensagens' | 'financeiro' | 'ia';

export interface ModuloDescricao {
  chave: ModuloChave;
  rotulo: string;
  frase: string;
  itens: string[];
}

/** Ordem de exibição fixa. */
export const MODULOS_ORDEM: ModuloChave[] = ['clientes', 'agenda', 'vendas', 'mensagens', 'financeiro', 'ia'];

export const MODULO_DESCRICOES: Record<ModuloChave, ModuloDescricao> = {
  clientes: {
    chave: 'clientes',
    rotulo: 'Clientes',
    frase: 'Ficha completa de cada cliente com histórico.',
    itens: [
      'Cadastro e histórico',
      'Orçamentos',
      'Documentos com modelos para imprimir ou salvar em PDF',
      'Fotos de antes e depois',
      'Questionários',
    ],
  },
  agenda: {
    chave: 'agenda',
    rotulo: 'Agenda',
    frase: 'Organize os atendimentos do dia a dia.',
    itens: [
      'Agenda dos atendimentos',
      'Pedidos de agendamento',
      'Funil de agendamentos em quadro (Kanban)',
      'Confirmação e baixa',
    ],
  },
  vendas: {
    chave: 'vendas',
    rotulo: 'Vendas (funil)',
    frase: 'Acompanhe cada oportunidade até fechar.',
    itens: [
      'Funil de vendas em quadro (Kanban), arrastando os contatos de etapa',
      'Contatos capturados pelo robô e pelo site',
    ],
  },
  mensagens: {
    chave: 'mensagens',
    rotulo: 'Mensagens e canais',
    frase: 'Todas as conversas em um só lugar.',
    itens: [
      'Caixa de entrada única',
      'Uma pessoa da equipe assume a conversa quando precisar',
      'Widget do site (um chat que a empresa coloca no site dela: o visitante conversa e a conversa chega na caixa de entrada)',
    ],
  },
  financeiro: {
    chave: 'financeiro',
    rotulo: 'Financeiro e estoque',
    frase: 'Controle de dinheiro e estoque.',
    itens: [
      'Receitas e despesas com fluxo de caixa',
      'Contas e fechamento de caixa',
      'Meta de vendas',
      'Estoque com entradas e saídas',
    ],
  },
  ia: {
    chave: 'ia',
    rotulo: 'Atendente IA',
    frase: 'Um atendente virtual que conhece o seu negócio.',
    itens: [
      'Responde os clientes pelo negócio',
      'Base de conhecimento da empresa',
      'Quebra de objeções',
      'Simulador para testar antes de ligar',
      'Passa a conversa para uma pessoa quando necessário',
    ],
  },
};

/** Retorna a descrição de um módulo (garante que existe). */
export function getModuloDescricao(chave: ModuloChave): ModuloDescricao {
  return MODULO_DESCRICOES[chave];
}

/** Verifica se uma chave é um módulo válido. */
export function isModuloChave(value: unknown): value is ModuloChave {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(MODULO_DESCRICOES, value);
}