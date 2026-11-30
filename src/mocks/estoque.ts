export interface StockItem {
  id: string;
  name: string;
  quantity: number;
  minimum: number;
  unit: string;
  location?: string;
}

export const estoqueData: StockItem[] = [
  {
    id: '1',
    name: 'Algodão Dental',
    quantity: 150,
    minimum: 50,
    unit: 'un',
    location: 'Gaveta A-01',
  },
  {
    id: '2',
    name: 'Anestésico Local',
    quantity: 30,
    minimum: 20,
    unit: 'ml',
    location: 'Gaveta B-02',
  },
  {
    id: '3',
    name: 'Pontas de Régua',
    quantity: 200,
    minimum: 100,
    unit: 'un',
    location: 'Gaveta C-03',
  },
  {
    id: '4',
    name: 'Protetor Bucal',
    quantity: 50,
    minimum: 30,
    unit: 'un',
    location: 'Gaveta D-01',
  },
  {
    id: '5',
    name: 'Seringas',
    quantity: 100,
    minimum: 50,
    unit: 'un',
    location: 'Gaveta E-02',
  },
];