import type { CompanyVertical } from '../types';

export type VerticalKey = CompanyVertical;

/** Partes do sistema que uma vertical pode mostrar ou esconder no menu. */
export type ModuloVertical = 'clientes' | 'agenda' | 'vendas' | 'mensagens' | 'financeiro' | 'ia';

/** Tipo de mapa visual de regiões (usado pela ficha, em etapa futura). */
export type MapaRegioes = 'dental' | 'corpo' | 'animal' | 'veiculo' | 'nenhum';

/** Abas possíveis da ficha do cliente (as telas novas vêm em etapas futuras). */
export type AbaFicha =
  | 'sobre'
  | 'orcamentos'
  | 'servicos'
  | 'questionario'
  | 'imagens'
  | 'documentos'
  | 'debitos'
  | 'agendamentos';

/** Gênero da palavra usada para o agendamento ("a consulta", "o pedido"). */
export type GeneroPalavra = 'm' | 'f';

export interface VerticalDefinition {
  id: VerticalKey;
  nome: string;
  rotulos: {
    // Rótulos que já existiam (plural). Não mudam de nome nem de valor.
    clientes: string;
    agenda: string;
    financeiro: string;
    // Acrescentados nesta etapa.
    cliente: string;
    agendamento: string;
    profissional: string;
    profissionais: string;
    venda: string;
  };
  generoAgendamento: GeneroPalavra;
  modulos: ModuloVertical[];
  mapaRegioes: MapaRegioes;
  abasFicha: AbaFicha[];
  nomesAbas: Record<AbaFicha, string>;
  /** false = agenda por data de retirada, sem hora marcada (Padaria). */
  comHorario: boolean;
}

const TODOS_OS_MODULOS: ModuloVertical[] = ['clientes', 'agenda', 'vendas', 'mensagens', 'financeiro', 'ia'];

const ABAS_COMPLETAS: AbaFicha[] = [
  'sobre',
  'orcamentos',
  'servicos',
  'questionario',
  'imagens',
  'documentos',
  'debitos',
];
const ABAS_PEDIDOS: AbaFicha[] = ['sobre', 'orcamentos', 'debitos'];
const ABAS_LOJA: AbaFicha[] = ['sobre', 'orcamentos', 'documentos', 'debitos'];

const NOMES_BASE_DAS_ABAS: Record<AbaFicha, string> = {
  sobre: 'Sobre',
  orcamentos: 'Orçamentos',
  servicos: 'Serviços',
  questionario: 'Questionário',
  imagens: 'Imagens',
  documentos: 'Documentos',
  debitos: 'Débitos',
  agendamentos: 'Agendamentos',
};

type Rotulos = VerticalDefinition['rotulos'];

type Opcoes = {
  genero: GeneroPalavra;
  mapa?: MapaRegioes;
  modulos?: ModuloVertical[];
  abas?: AbaFicha[];
  nomesAbas?: Partial<Record<AbaFicha, string>>;
  comHorario?: boolean;
};

function definir(id: VerticalKey, nome: string, rotulos: Rotulos, opcoes: Opcoes): VerticalDefinition {
  return {
    id,
    nome,
    rotulos,
    generoAgendamento: opcoes.genero,
    modulos: opcoes.modulos ?? TODOS_OS_MODULOS,
    mapaRegioes: opcoes.mapa ?? 'nenhum',
    abasFicha: opcoes.abas ?? ABAS_COMPLETAS,
    nomesAbas: { ...NOMES_BASE_DAS_ABAS, ...opcoes.nomesAbas },
    comHorario: opcoes.comHorario ?? true,
  };
}

// As 10 chaves abaixo precisam ser iguais ao CHECK da migração 011 e a
// COMPANY_VERTICALS em server/companySettings.ts.
export const verticals: Record<VerticalKey, VerticalDefinition> = {
  odontologia: definir(
    'odontologia',
    'Odontologia',
    {
      clientes: 'Pacientes',
      agenda: 'Consultas',
      financeiro: 'Faturamento',
      cliente: 'Paciente',
      agendamento: 'Consulta',
      profissional: 'Dentista',
      profissionais: 'Dentistas',
      venda: 'Venda',
    },
    { genero: 'f', mapa: 'dental', nomesAbas: { servicos: 'Tratamentos', questionario: 'Anamnese', agendamentos: 'Consultas' } }
  ),
  medicina: definir(
    'medicina',
    'Medicina',
    {
      clientes: 'Pacientes',
      agenda: 'Consultas',
      financeiro: 'Faturamento',
      cliente: 'Paciente',
      agendamento: 'Consulta',
      profissional: 'Médico',
      profissionais: 'Médicos',
      venda: 'Venda',
    },
    { genero: 'f', mapa: 'corpo', nomesAbas: { servicos: 'Atendimentos', questionario: 'Anamnese', agendamentos: 'Consultas' } }
  ),
  veterinaria: definir(
    'veterinaria',
    'Veterinária',
    {
      clientes: 'Pets e tutores',
      agenda: 'Consultas',
      financeiro: 'Faturamento',
      cliente: 'Tutor',
      agendamento: 'Consulta',
      profissional: 'Veterinário',
      profissionais: 'Veterinários',
      venda: 'Venda',
    },
    { genero: 'f', mapa: 'animal', nomesAbas: { servicos: 'Procedimentos', questionario: 'Anamnese', agendamentos: 'Consultas' } }
  ),
  fisioterapia: definir(
    'fisioterapia',
    'Fisioterapia',
    {
      clientes: 'Pacientes',
      agenda: 'Sessões',
      financeiro: 'Faturamento',
      cliente: 'Paciente',
      agendamento: 'Sessão',
      profissional: 'Fisioterapeuta',
      profissionais: 'Fisioterapeutas',
      venda: 'Venda',
    },
    { genero: 'f', mapa: 'corpo', nomesAbas: { servicos: 'Sessões', questionario: 'Avaliação', agendamentos: 'Sessões' } }
  ),
  psicologia: definir(
    'psicologia',
    'Psicologia',
    {
      clientes: 'Pacientes',
      agenda: 'Sessões',
      financeiro: 'Faturamento',
      cliente: 'Paciente',
      agendamento: 'Sessão',
      profissional: 'Psicólogo',
      profissionais: 'Psicólogos',
      venda: 'Venda',
    },
    {
      genero: 'f',
      mapa: 'corpo',
      // Sem o módulo Vendas no menu.
      modulos: ['clientes', 'agenda', 'mensagens', 'financeiro', 'ia'],
      nomesAbas: { servicos: 'Sessões', questionario: 'Anamnese', agendamentos: 'Sessões' },
    }
  ),
  estetica: definir(
    'estetica',
    'Estética e Beleza',
    {
      clientes: 'Clientes',
      agenda: 'Agendamentos',
      financeiro: 'Receitas',
      cliente: 'Cliente',
      agendamento: 'Agendamento',
      profissional: 'Profissional',
      profissionais: 'Profissionais',
      venda: 'Venda',
    },
    { genero: 'm', mapa: 'corpo', nomesAbas: { servicos: 'Procedimentos', questionario: 'Ficha de avaliação', agendamentos: 'Agendamentos' } }
  ),
  restaurante: definir(
    'restaurante',
    'Restaurante',
    {
      clientes: 'Clientes',
      agenda: 'Reservas',
      financeiro: 'Receitas',
      cliente: 'Cliente',
      agendamento: 'Reserva',
      profissional: 'Recurso',
      profissionais: 'Recursos',
      venda: 'Pedido',
    },
    { genero: 'f', abas: ABAS_PEDIDOS, nomesAbas: { orcamentos: 'Pedidos', agendamentos: 'Reservas' } }
  ),
  padaria: definir(
    'padaria',
    'Padaria',
    {
      clientes: 'Clientes',
      agenda: 'Encomendas',
      financeiro: 'Receitas',
      cliente: 'Cliente',
      agendamento: 'Encomenda',
      profissional: 'Responsável',
      profissionais: 'Responsáveis',
      venda: 'Encomenda',
    },
    { genero: 'f', abas: ABAS_PEDIDOS, nomesAbas: { orcamentos: 'Pedidos', agendamentos: 'Encomendas' }, comHorario: false }
  ),
  loja: definir(
    'loja',
    'Loja',
    {
      clientes: 'Clientes',
      agenda: 'Pedidos',
      financeiro: 'Receitas',
      cliente: 'Cliente',
      agendamento: 'Pedido',
      profissional: 'Vendedor',
      profissionais: 'Vendedores',
      venda: 'Venda',
    },
    {
      genero: 'm',
      // Sem o módulo Agenda no menu.
      modulos: ['clientes', 'vendas', 'mensagens', 'financeiro', 'ia'],
      abas: ABAS_LOJA,
      nomesAbas: { orcamentos: 'Pedidos', agendamentos: 'Pedidos' },
    }
  ),
  servicos: definir(
    'servicos',
    'Serviços Técnicos',
    {
      clientes: 'Clientes',
      agenda: 'Ordens de serviço',
      financeiro: 'Receitas',
      cliente: 'Cliente',
      agendamento: 'Ordem de serviço',
      profissional: 'Técnico',
      profissionais: 'Técnicos',
      venda: 'Venda',
    },
    { genero: 'f', mapa: 'veiculo', nomesAbas: { questionario: 'Checklist', agendamentos: 'Ordens de serviço' } }
  ),
};

export const verticalList: VerticalDefinition[] = Object.values(verticals);

// Usado só no modo demonstração (sem empresa real aberta).
export const DEFAULT_VERTICAL: VerticalKey = 'odontologia';

export function isVerticalKey(value: unknown): value is VerticalKey {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(verticals, value);
}

/** A vertical mostra este módulo no menu? */
export function temModulo(vertical: VerticalDefinition, modulo: ModuloVertical): boolean {
  return vertical.modulos.includes(modulo);
}

/** Todos os módulos que a plataforma pode ligar ou desligar por empresa. */
export const MODULOS_DISPONIVEIS: ModuloVertical[] = [...TODOS_OS_MODULOS];

export const ROTULOS_DOS_MODULOS: Record<ModuloVertical, string> = {
  clientes: 'Clientes',
  agenda: 'Agenda',
  vendas: 'Vendas (funil)',
  mensagens: 'Mensagens e canais',
  financeiro: 'Financeiro e estoque',
  ia: 'Atendente IA',
};

/**
 * Módulos que a empresa realmente usa.
 * Lista da empresa válida -> vale a lista dela. Vazia, ausente ou inválida -> padrão do setor.
 */
export function modulosEfetivos(vertical: VerticalDefinition, ativados: unknown): ModuloVertical[] {
  if (!Array.isArray(ativados)) return vertical.modulos;
  const validos = MODULOS_DISPONIVEIS.filter((modulo) => ativados.includes(modulo));
  return validos.length > 0 ? validos : vertical.modulos;
}

/** A mesma vertical, com os módulos da empresa no lugar dos do setor. */
export function comModulosDaEmpresa(vertical: VerticalDefinition, ativados: unknown): VerticalDefinition {
  if (!Array.isArray(ativados)) return vertical;
  return { ...vertical, modulos: modulosEfetivos(vertical, ativados) };
}
