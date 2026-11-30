export interface PlataformaItem {
  id: string;
  name: string;
  type: 'channel' | 'integration';
  status: 'ativo' | 'inativo' | 'pendente';
  config?: Record<string, any>;
}

export const plataformaData: PlataformaItem[] = [
  {
    id: '1',
    name: 'WhatsApp',
    type: 'channel',
    status: 'ativo',
    config: { number: '+55 11 98765-4321' },
  },
  {
    id: '2',
    name: 'E-mail',
    type: 'channel',
    status: 'ativo',
    config: { address: 'contato@exemplo.com' },
  },
  {
    id: '3',
    name: 'Integração Supabase',
    type: 'integration',
    status: 'ativo',
    config: { projectId: 'abc123' },
  },
  {
    id: '4',
    name: 'Google GenAI',
    type: 'integration',
    status: 'ativo',
    config: { model: 'gemini-1.5-flash' },
  },
  {
    id: '5',
    name: 'Channel SDK',
    type: 'integration',
    status: 'pendente',
    config: { apiKey: 'sk-test123' },
  },
];