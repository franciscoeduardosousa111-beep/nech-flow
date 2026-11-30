export interface FinanceEntry {
  id: string;
  description: string;
  amount: number; // em centavos
  type: 'receita' | 'despesa';
  category: string;
  date: string;
  vertical?: string;
}

export const financeiroData: FinanceEntry[] = [
  {
    id: '1',
    description: 'Consulta odontológica',
    amount: 25000,
    type: 'receita',
    category: 'consultas',
    date: '2024-01-15',
    vertical: 'odontologia',
  },
  {
    id: '2',
    description: 'Venda de produto',
    amount: 15000,
    type: 'receita',
    category: 'vendas',
    date: '2024-01-16',
    vertical: 'odontologia',
  },
  {
    id: '3',
    description: 'Material de escritório',
    amount: 8900,
    type: 'despesa',
    category: 'operacional',
    date: '2024-01-17',
    vertical: 'odontologia',
  },
  {
    id: '4',
    description: 'Plano de saúde',
    amount: 35000,
    type: 'despesa',
    category: 'beneficios',
    date: '2024-01-18',
    vertical: 'medicina',
  },
  {
    id: '5',
    description: 'Consulta veterinária',
    amount: 18000,
    type: 'receita',
    category: 'consultas',
    date: '2024-01-19',
    vertical: 'veterinaria',
  },
  {
    id: '6',
    description: 'Sessão de fisioterapia',
    amount: 12000,
    type: 'receita',
    category: 'sessoes',
    date: '2024-01-20',
    vertical: 'fisioterapia',
  },
];