export interface RoboData {
  id: string;
  name: string;
  type: 'ia' | 'humano';
  status: 'ativo' | 'inativo' | 'ocupado';
  lastInteraction: string;
  conversationId?: string;
}

export const roboData: RoboData[] = [
  {
    id: '1',
    name: 'Assistente IA',
    type: 'ia',
    status: 'ativo',
    lastInteraction: '2024-01-20 14:30',
    conversationId: 'conv-1',
  },
  {
    id: '2',
    name: 'Atendente Human',
    type: 'humano',
    status: 'ativo',
    lastInteraction: '2024-01-19 16:45',
    conversationId: 'conv-2',
  },
  {
    id: '3',
    name: 'Bot Suporte',
    type: 'ia',
    status: 'inativo',
    lastInteraction: '2024-01-15 09:15',
  },
  {
    id: '4',
    name: 'Assistente II',
    type: 'ia',
    status: 'ocupado',
    lastInteraction: '2024-01-21 11:20',
    conversationId: 'conv-4',
  },
];