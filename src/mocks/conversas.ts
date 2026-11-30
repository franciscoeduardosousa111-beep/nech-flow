export interface Conversa {
  id: string;
  participant: string;
  lastMessage: string;
  timestamp: string;
  unread: boolean;
  vertical?: string;
}

export const conversasData: Conversa[] = [
  {
    id: '1',
    participant: 'Maria Silva',
    lastMessage: 'Olá, gostaria de agendar uma consulta',
    timestamp: '2024-01-21 10:30',
    unread: true,
    vertical: 'odontologia',
  },
  {
    id: '2',
    participant: 'João Santos',
    lastMessage: 'Confirmando horário para quarta-feira',
    timestamp: '2024-01-20 16:45',
    unread: false,
    vertical: 'odontologia',
  },
  {
    id: '3',
    participant: 'Cliente Anônimo',
    lastMessage: 'Qual o preço do tratamento?',
    timestamp: '2024-01-19 14:20',
    unread: true,
  },
  {
    id: '4',
    participant: 'Dra. Ana',
    lastMessage: 'Próxima disponível em 2 dias',
    timestamp: '2024-01-18 09:10',
    unread: false,
    vertical: 'medicina',
  },
  {
    id: '5',
    participant: 'Pedro Oliveira',
    lastMessage: 'Remarcando consulta para próxima semana',
    timestamp: '2024-01-17 15:55',
    unread: false,
    vertical: 'odontologia',
  },
];