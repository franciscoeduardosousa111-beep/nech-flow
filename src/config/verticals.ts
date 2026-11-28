import type { CompanyVertical } from '../types';

export type VerticalKey = CompanyVertical;

export interface VerticalDefinition {
  id: VerticalKey;
  nome: string;
  rotulos: {
    clientes: string;
    agenda: string;
    financeiro: string;
  };
}

// As 10 chaves abaixo precisam ser iguais ao CHECK da migração 011 e a
// COMPANY_VERTICALS em server/companySettings.ts.
export const verticals: Record<VerticalKey, VerticalDefinition> = {
  odontologia: {
    id: 'odontologia',
    nome: 'Odontologia',
    rotulos: { clientes: 'Pacientes', agenda: 'Consultas', financeiro: 'Faturamento' },
  },
  medicina: {
    id: 'medicina',
    nome: 'Medicina',
    rotulos: { clientes: 'Pacientes', agenda: 'Consultas', financeiro: 'Faturamento' },
  },
  veterinaria: {
    id: 'veterinaria',
    nome: 'Veterinária',
    rotulos: { clientes: 'Pets e tutores', agenda: 'Consultas', financeiro: 'Faturamento' },
  },
  fisioterapia: {
    id: 'fisioterapia',
    nome: 'Fisioterapia',
    rotulos: { clientes: 'Pacientes', agenda: 'Sessões', financeiro: 'Faturamento' },
  },
  psicologia: {
    id: 'psicologia',
    nome: 'Psicologia',
    rotulos: { clientes: 'Pacientes', agenda: 'Sessões', financeiro: 'Faturamento' },
  },
  estetica: {
    id: 'estetica',
    nome: 'Estética e Beleza',
    rotulos: { clientes: 'Clientes', agenda: 'Agendamentos', financeiro: 'Receitas' },
  },
  restaurante: {
    id: 'restaurante',
    nome: 'Restaurante',
    rotulos: { clientes: 'Clientes', agenda: 'Reservas', financeiro: 'Receitas' },
  },
  padaria: {
    id: 'padaria',
    nome: 'Padaria',
    rotulos: { clientes: 'Clientes', agenda: 'Encomendas', financeiro: 'Receitas' },
  },
  loja: {
    id: 'loja',
    nome: 'Loja',
    rotulos: { clientes: 'Clientes', agenda: 'Pedidos', financeiro: 'Receitas' },
  },
  servicos: {
    id: 'servicos',
    nome: 'Serviços Técnicos',
    rotulos: { clientes: 'Clientes', agenda: 'Ordens de serviço', financeiro: 'Receitas' },
  },
};

export const verticalList: VerticalDefinition[] = Object.values(verticals);

// Usado só no modo demonstração (sem empresa real aberta).
export const DEFAULT_VERTICAL: VerticalKey = 'odontologia';

export function isVerticalKey(value: unknown): value is VerticalKey {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(verticals, value);
}
