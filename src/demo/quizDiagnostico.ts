/**
 * Lógica pura do quiz-diagnóstico da página /demonstracao.
 * Sem React, sem efeitos colaterais, sem I/O, sem IA externa.
 * Regras fixas baseadas no mapa dor → módulo e restrições por setor.
 */

import {
  verticals,
  VerticalKey,
  ModuloVertical,
  temModulo,
  MODULOS_DISPONIVEIS,
} from '../config/verticals';
import { MODULO_DESCRICOES, ModuloChave, getModuloDescricao } from './moduleDescriptions';
import { NICHE_PRESETS } from '../data/presets';
import type { BusinessConfig } from '../types';

/** Identificador das perguntas do quiz (ordem fixa). */
export const QUIZ_PERGUNTAS = [
  'setor',
  'tamanho',
  'doresAtuais',
  'doresCrescimento',
] as const;

/** Opções de setor (chave = VerticalKey). */
export const OPCOES_SETOR: Array<{ chave: VerticalKey; nome: string }> = [
  { chave: 'odontologia', nome: 'Odontologia' },
  { chave: 'medicina', nome: 'Medicina / Clínica' },
  { chave: 'veterinaria', nome: 'Veterinária' },
  { chave: 'fisioterapia', nome: 'Fisioterapia' },
  { chave: 'psicologia', nome: 'Psicologia' },
  { chave: 'estetica', nome: 'Estética e Beleza' },
  { chave: 'restaurante', nome: 'Restaurante' },
  { chave: 'padaria', nome: 'Padaria' },
  { chave: 'loja', nome: 'Loja' },
  { chave: 'servicos', nome: 'Serviços Técnicos' },
];

/** Opções de tamanho do negócio. */
export const OPCOES_TAMANHO: Array<{ chave: string; nome: string }> = [
  { chave: 'so_eu', nome: 'Sou só eu' },
  { chave: '2_a_5', nome: '2 a 5 pessoas' },
  { chave: '6_a_15', nome: '6 a 15' },
  { chave: 'mais_de_15', nome: 'Mais de 15' },
];

/** Opções de dores atuais (P3). */
export const OPCOES_DORES_ATUAIS: Array<{ chave: string; texto: string }> = [
  { chave: 'demora_responder', texto: 'Perco clientes porque demoro pra responder' },
  { chave: 'sem_followup', texto: 'Não lembro de retornar/fazer follow-up de orçamentos' },
  { chave: 'agenda_baguncada', texto: 'Agenda bagunçada / faltas e remarcações' },
  { chave: 'nao_sei_quem_deve', texto: 'Não sei quem me deve / pagamentos atrasados' },
  { chave: 'perde_controle_estoque', texto: 'Perco controle de estoque/material' },
  { chave: 'sem_visao_vendas', texto: 'Não tenho visão de vendas/meta do mês' },
  { chave: 'clientes_somem', texto: 'Clientes somem e não voltam' },
  { chave: 'mesmas_duvidas', texto: 'Passo tempo demais respondendo as mesmas dúvidas' },
  { chave: 'confirmacao_manual', texto: 'Confirmo horários um por um, na mão, pelo WhatsApp' },
  { chave: 'fichas_papel', texto: 'Informações de clientes ficam em papel, caderno ou planilhas soltas' },
  { chave: 'caixa_misturado', texto: 'Dinheiro do negócio e pessoal ficam misturados' },
  { chave: 'sem_campanhas', texto: 'Não mando promoções, lembretes ou mensagens de aniversário' },
];

/** Opções de dores de crescimento (P4). */
export const OPCOES_DORES_CRESCIMENTO: Array<{ chave: string; texto: string }> = [
  { chave: 'perde_vendas_resposta', texto: 'Perco vendas porque demoro pra responder quem me procura' },
  { chave: 'orcamento_somem', texto: 'Clientes pedem orçamento e somem — não faço follow-up' },
  { chave: 'faltas_remarcacoes', texto: 'Faltas e remarcações me fazem perder tempo e dinheiro' },
  { chave: 'nao_sabe_entra_sai', texto: 'Não sei quem me deve nem quanto entra/sai de verdade' },
  { chave: 'compra_demais_falta', texto: 'Compro material demais (ou falta) porque não controlo estoque' },
  { chave: 'trabalha_muito_nao_cresce', texto: 'Trabalho muito mas não vejo o negócio crescer' },
  { chave: 'clientes_nao_voltam', texto: 'Meus clientes não voltam / não recompram' },
  { chave: 'horas_whatsapp', texto: 'Perco horas do dia respondendo as mesmas dúvidas no WhatsApp' },
  { chave: 'fora_horario', texto: 'Chegam mensagens à noite e no fim de semana e ninguém responde' },
  { chave: 'horarios_vagos', texto: 'Tenho horários vagos na agenda que poderiam estar ocupados' },
  { chave: 'sem_indicacao', texto: 'Não tenho um jeito de gerar indicações e avaliações' },
  { chave: 'nao_sabe_lucro', texto: 'Não sei qual serviço/produto dá mais lucro' },
];

/** Respostas do quiz. */
export interface RespostasQuiz {
  setor: VerticalKey;
  tamanho: string;
  doresAtuais: string[];
  doresCrescimento: string[];
}

/** Sub-aba real de um setor (para explicação). */
export interface SubAbaExplicacao {
  chave: string;
  nome: string;
}

/** Explicação por aba recomendada. */
export interface ExplicacaoPorAba {
  aba: string;
  subAbas: SubAbaExplicacao[];
  comoResolveDor: string;
}

/** Módulo recomendado com descrição. */
export interface ModuloRecomendado {
  chave: ModuloChave;
  rotulo: string;
  descricao: string;
}

/** Resultado completo do diagnóstico. */
export interface ResultadoDiagnostico {
  modulosRecomendados: ModuloRecomendado[];
  explicacaoPorAba: ExplicacaoPorAba[];
  resumo: string;
}

/** Mapa dor (chave) → módulos que resolvem. */
const MAPA_DOR_PARA_MODULO: Record<string, ModuloChave[]> = {
  // Dores de resposta / mesmas dúvidas → IA
  demora_responder: ['ia'],
  mesmas_duvidas: ['ia'],
  perde_vendas_resposta: ['ia'],
  horas_whatsapp: ['ia'],

  // Follow-up / clientes somem / não voltam → Mensagens (+ Vendas para orçamentos)
  sem_followup: ['mensagens', 'vendas'],
  orcamento_somem: ['mensagens', 'vendas'],
  clientes_somem: ['mensagens', 'vendas'],
  clientes_nao_voltam: ['mensagens', 'vendas'],

  // Agenda / faltas → Agenda
  agenda_baguncada: ['agenda'],
  faltas_remarcacoes: ['agenda'],

  // Quem me deve / pagamentos / visão de vendas → Financeiro (+ Vendas)
  nao_sei_quem_deve: ['financeiro', 'vendas'],
  nao_sabe_entra_sai: ['financeiro', 'vendas'],
  sem_visao_vendas: ['financeiro', 'vendas'],
  trabalha_muito_nao_cresce: ['financeiro', 'vendas'],

  // Estoque / material → Financeiro (Estoque)
  perde_controle_estoque: ['financeiro'],
  compra_demais_falta: ['financeiro'],

  // Novas dores (v2 do questionário)
  confirmacao_manual: ['agenda', 'mensagens'],
  fichas_papel: ['clientes'],
  caixa_misturado: ['financeiro'],
  sem_campanhas: ['mensagens'],
  fora_horario: ['ia'],
  horarios_vagos: ['agenda', 'mensagens'],
  sem_indicacao: ['mensagens', 'vendas'],
  nao_sabe_lucro: ['financeiro', 'vendas'],
};

/** Setores que NÃO têm o módulo Vendas. */
const SETORES_SEM_VENDAS: VerticalKey[] = ['psicologia'];

/** Setores que NÃO têm o módulo Agenda. */
const SETORES_SEM_AGENDA: VerticalKey[] = ['loja'];

/** Verifica se o setor tem um módulo específico. */
function setorTemModulo(setor: VerticalKey, modulo: ModuloVertical): boolean {
  const v = verticals[setor];
  return temModulo(v, modulo);
}

/** Gera vocabulário do setor para textos personalizados. */
function getVocabularioSetor(setor: VerticalKey) {
  const v = verticals[setor];
  return {
    cliente: v.rotulos.cliente,
    agendamento: v.rotulos.agendamento,
    profissional: v.rotulos.profissional,
    venda: v.rotulos.venda,
  };
}

/** Gera as sub-abas reais de um setor para uma aba específica. */
function getSubAbasReais(setor: VerticalKey, abaChave: string): SubAbaExplicacao[] {
  const v = verticals[setor];
  if (!v.abasFicha.includes(abaChave as any)) {
    return [];
  }
  return [{
    chave: abaChave,
    nome: v.nomesAbas[abaChave as any],
  }];
}

/** Gera explicação por aba baseada nos módulos recomendados e vocabulário do setor. */
function buildExplicacaoPorAba(
  setor: VerticalKey,
  modulosRecomendados: ModuloChave[],
  doresTodas: string[]
): ExplicacaoPorAba[] {
  const vocab = getVocabularioSetor(setor);
  const v = verticals[setor];
  const explicacoes: ExplicacaoPorAba[] = [];

  // Mapeia módulos → abas principais que eles usam
  const modulosParaAbas: Record<ModuloChave, string[]> = {
    clientes: ['sobre', 'orcamentos', 'documentos', 'imagens', 'questionario'],
    agenda: ['sobre', 'orcamentos'],
    vendas: ['sobre', 'orcamentos'],
    mensagens: ['sobre'],
    financeiro: ['sobre', 'debitos'],
    ia: ['sobre'],
  };

  const abasJaAdicionadas = new Set<string>();

  for (const modulo of modulosRecomendados) {
    const abasDoModulo = modulosParaAbas[modulo] || [];
    for (const abaChave of abasDoModulo) {
      if (abasJaAdicionadas.has(abaChave)) continue;
      if (!v.abasFicha.includes(abaChave as any)) continue;

      const subAbas = getSubAbasReais(setor, abaChave);
      if (subAbas.length === 0) continue;

      // Gera texto "como resolve" baseado no módulo e vocabulário
      let comoResolve = '';
      switch (modulo) {
        case 'ia':
          comoResolve = `O Atendente IA responde seus ${vocab.cliente.toLowerCase()}s instantaneamente, 24/7, tirando dúvidas frequentes e qualificando leads antes de passar para a equipe.`;
          break;
        case 'mensagens':
          comoResolve = `Todas as conversas (WhatsApp, site, Instagram) chegam numa caixa de entrada única. A equipe assume quando precisa e nada cai no esquecimento.`;
          break;
        case 'vendas':
          comoResolve = `O funil de ${vocab.venda.toLowerCase()}s (Kanban) mostra cada oportunidade: você arrasta os contatos de etapa, vê orçamentos pendentes e faz follow-up automático.`;
          break;
        case 'agenda':
          comoResolve = `A ${vocab.agendamento.toLowerCase()} organiza o dia: evita choques de horário, lembra os ${vocab.cliente.toLowerCase()}s e baixa automaticamente quando o ${vocab.profissional.toLowerCase()} atende.`;
          break;
        case 'financeiro':
          comoResolve = `Receitas, despesas, fluxo de caixa e estoque num só lugar. Você sabe quem deve, o que entra/sai e recebe alerta de estoque baixo.`;
          break;
        case 'clientes':
          comoResolve = `Ficha completa de cada ${vocab.cliente.toLowerCase()}: histórico, orçamentos, documentos, fotos e questionários — tudo acessível na hora do atendimento.`;
          break;
      }

      // Personaliza se houver dor específica relacionada
      const doresRelacionadas = doresTodas.filter(d => MAPA_DOR_PARA_MODULO[d]?.includes(modulo));
      if (doresRelacionadas.length > 0 && modulo === 'mensagens') {
        comoResolve = `Caixa de entrada única com follow-up automático: orçamentos enviados viram tarefas, ${vocab.cliente.toLowerCase()}s que somem recebem régua de recuperação e nada escapa.`;
      } else if (doresRelacionadas.length > 0 && modulo === 'vendas') {
        comoResolve = `Funil visual de ${vocab.venda.toLowerCase()}s: você vê cada orçamento em que etapa está, recebe lembrete de follow-up e converte mais sem perder o controle.`;
      } else if (doresRelacionadas.length > 0 && modulo === 'agenda') {
        comoResolve = `Agenda inteligente: confirmações automáticas reduzem faltas, lista de espera preenche buracos e o ${vocab.profissional.toLowerCase()} vê só o que é dele.`;
      } else if (doresRelacionadas.length > 0 && modulo === 'financeiro') {
        comoResolve = `Controle financeiro completo: contas a receber/pagar, fechamento de caixa diário, meta de vendas e estoque com alerta de mínimo — você para de "achar" e passa a saber.`;
      } else if (doresRelacionadas.length > 0 && modulo === 'ia') {
        comoResolve = `Atendente IA treinado no seu negócio: responde na hora, qualifica o lead, quebra objeções comuns e só chama a equipe quando realmente precisa.`;
      }

      explicacoes.push({
        aba: v.nomesAbas[abaChave as any],
        subAbas,
        comoResolveDor: comoResolve,
      });
      abasJaAdicionadas.add(abaChave);
    }
  }

  // Garante que as abas principais do setor apareçam mesmo se não mapeadas acima
  const abasPrincipaisSetor = ['sobre', 'orcamentos', 'servicos'].filter(a => v.abasFicha.includes(a as any));
  for (const abaChave of abasPrincipaisSetor) {
    if (abasJaAdicionadas.has(abaChave)) continue;
    const subAbas = getSubAbasReais(setor, abaChave);
    if (subAbas.length === 0) continue;

    let comoResolve = `A aba "${v.nomesAbas[abaChave as any]}" centraliza as informações essenciais do ${vocab.cliente.toLowerCase()} para atendimento rápido e completo.`;

    explicacoes.push({
      aba: v.nomesAbas[abaChave as any],
      subAbas,
      comoResolveDor: comoResolve,
    });
    abasJaAdicionadas.add(abaChave);
  }

  return explicacoes;
}

/** Função principal de diagnóstico. */
export function diagnosticar(respostas: RespostasQuiz): ResultadoDiagnostico {
  const { setor, doresAtuais, doresCrescimento } = respostas;
  const v = verticals[setor];
  const doresTodas = [...doresAtuais, ...doresCrescimento];

  // Coleta módulos únicos recomendados pelas dores
  const modulosSet = new Set<ModuloChave>();
  for (const dor of doresTodas) {
    const modulos = MAPA_DOR_PARA_MODULO[dor];
    if (modulos) {
      for (const m of modulos) {
        modulosSet.add(m);
      }
    }
  }

  // Aplica restrições do setor
  if (SETORES_SEM_VENDAS.includes(setor)) {
    modulosSet.delete('vendas');
  }
  if (SETORES_SEM_AGENDA.includes(setor)) {
    modulosSet.delete('agenda');
  }

  // Filtra apenas módulos que o setor realmente tem
  const modulosValidos = Array.from(modulosSet).filter(m => setorTemModulo(setor, m));

  // Sempre inclui Clientes (base de tudo)
  if (setorTemModulo(setor, 'clientes')) {
    modulosValidos.unshift('clientes');
  }

  // Remove duplicatas mantendo ordem
  const modulosUnicos = Array.from(new Set(modulosValidos));

  // Constrói objetos de módulos recomendados
  const modulosRecomendados: ModuloRecomendado[] = modulosUnicos.map(chave => {
    const desc = getModuloDescricao(chave);
    return {
      chave,
      rotulo: desc.rotulo,
      descricao: desc.frase,
    };
  });

  // Explicação por aba
  const explicacaoPorAba = buildExplicacaoPorAba(setor, modulosUnicos, doresTodas);

  // Resumo textual
  const nomesModulos = modulosRecomendados.map(m => m.rotulo).join(', ');
  const formatarTamanho = (t: string) => {
    if (t === 'so_eu') return 'negócio individual';
    if (t === '2_a_5') return 'equipe de 2 a 5 pessoas';
    if (t === '6_a_15') return 'equipe de 6 a 15 pessoas';
    if (t === 'mais_de_15') return 'equipe de mais de 15 pessoas';
    return t;
  };
  const resumo = `Para ${v.nome} (${formatarTamanho(respostas.tamanho)}), os módulos ideais são: ${nomesModulos}. Eles resolvem suas dores de ${doresTodas.slice(0, 2).map(d => OPCOES_DORES_ATUAIS.find(o => o.chave === d)?.texto || OPCOES_DORES_CRESCIMENTO.find(o => o.chave === d)?.texto).join(' e ')} ${doresTodas.length > 2 ? 'e outras' : ''}.`;

  return {
    modulosRecomendados,
    explicacaoPorAba,
    resumo,
  };
}

/** Mapeia tamanho do quiz para tamanhoEquipe do BusinessConfig. */
function mapTamanhoParaEquipe(tamanho: string): string {
  switch (tamanho) {
    case 'so_eu': return '1';
    case '2_a_5': return '2-5';
    case '6_a_15': return '6-15';
    case 'mais_de_15': return '15+';
    default: return '1';
  }
}

/** Busca um preset base para usar como modelo dos textos. */
function getPresetForSetor(setor: VerticalKey): BusinessConfig | undefined {
  // Tenta encontrar um preset com nicho correspondente
  for (const preset of NICHE_PRESETS) {
    if (preset.nicho.toLowerCase().includes(setor) || setor.includes(preset.nicho.toLowerCase().split('&')[0].trim())) {
      return preset;
    }
  }
  // Fallback: primeiro preset
  return NICHE_PRESETS[0];
}

/** Constrói config de sandbox determinístico para o setor/tamanho escolhidos. */
export function buildSandboxConfig(setor: VerticalKey, tamanho: string): BusinessConfig {
  const v = verticals[setor];
  const id = `demo_${setor}`;
  const preset = getPresetForSetor(setor);

  // Usa o preset como base e sobrescreve com valores específicos do setor
  const base: BusinessConfig = {
    id,
    nomeEmpresa: `${v.nome} (demonstração)`,
    nicho: v.nome,
    icone: preset?.icone || 'Building2',
    avatarUrl: preset?.avatarUrl,
    slogan: preset?.slogan || `Solução completa para ${v.nome.toLowerCase()}`,
    produtosServicos: preset?.produtosServicos || `Serviços e produtos para ${v.nome.toLowerCase()}`,
    precos: preset?.precos || 'Preços sob consulta',
    promocoes: preset?.promocoes || 'Consulte nossas ofertas especiais',
    formasPagamento: preset?.formasPagamento || 'PIX, Cartão, Boleto',
    horarios: preset?.horarios || 'Segunda a Sexta, 8h às 18h',
    endereco: preset?.endereco || 'Rua Demo, 123 - São Paulo/SP',
    prazos: preset?.prazos || 'Prazos sob consulta',
    politicaTroca: preset?.politicaTroca || 'Política de troca padrão',
    garantias: preset?.garantias || 'Garantia padrão',
    linkPagamento: preset?.linkPagamento || '#',
    linkSite: preset?.linkSite || '#',
    whatsapp: preset?.whatsapp || '(11) 99999-9999',
    instagram: preset?.instagram || '@demo',
    atendimentoHumano: preset?.atendimentoHumano || 'Equipe de atendimento disponível',
    perguntasFrequentes: preset?.perguntasFrequentes || 'Perguntas frequentes disponíveis no site',
    tomDeVoz: preset?.tomDeVoz || 'Profissional e acolhedor',
  };

  return base;
}