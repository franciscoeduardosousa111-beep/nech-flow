export interface Client {
  id: string;
  name: string;
  email: string;
  phone: string;
  document: string;
  birthDate: string;
  status: 'active' | 'inactive';
  tags: string[];
}

export const clientsData: Client[] = [
  {
    id: '1',
    name: 'Maria Silva',
    email: 'maria.silva@email.com',
    phone: '(11) 98765-4321',
    document: '123.456.789-00',
    birthDate: '1980-05-15',
    status: 'active',
    tags: ['cliente-vip', 'primeira-compra'],
  },
  {
    id: '2',
    name: 'João Santos',
    email: 'joao.santos@email.com',
    phone: '(11) 91234-5678',
    document: '987.654.321-00',
    birthDate: '1975-08-22',
    status: 'active',
    tags: [],
  },
  {
    id: '3',
    name: 'Ana Costa',
    email: 'ana.costa@email.com',
    phone: '(21) 95678-1234',
    document: '111.222.333-44',
    birthDate: '1990-11-10',
    status: 'inactive',
    tags: ['potencial'],
  },
  {
    id: '4',
    name: 'Pedro Oliveira',
    email: 'pedro.oliveira@email.com',
    phone: '(31) 94567-8901',
    document: '444.555.666-77',
    birthDate: '1985-03-30',
    status: 'active',
    tags: ['cliente-recorrente'],
  },
  {
    id: '5',
    name: 'Carla Reis',
    email: 'carla.reis@email.com',
    phone: '(11) 93456-7890',
    document: '777.888.999-00',
    birthDate: '1992-07-25',
    status: 'active',
    tags: ['nova-conta'],
  },
];