export interface SettingItem {
  id: string;
  key: string;
  value: string | number | boolean;
  description: string;
  vertical?: string;
}

export const ajustesData: SettingItem[] = [
  {
    id: '1',
    key: 'timezone',
    value: 'America/Sao_Paulo',
    description: 'Fuso horário padrão',
    vertical: 'odontologia',
  },
  {
    id: '2',
    key: 'moeda',
    value: 'BRL',
    description: 'Moeda padrão',
    vertical: 'odontologia',
  },
  {
    id: '3',
    key: 'horario-trabalho-inicio',
    value: '08:00',
    description: 'Horário de início do expediente',
    vertical: 'odontologia',
  },
  {
    id: '4',
    key: 'horario-trabalho-fim',
    value: '18:00',
    description: 'Horário de fim do expediente',
    vertical: 'odontologia',
  },
  {
    id: '5',
    key: 'max-concurrent-consultas',
    value: 4,
    description: 'Número máximo de consultas simultâneas',
    vertical: 'odontologia',
  },
  {
    id: '6',
    key: 'rate-limit-ia',
    value: 60,
    description: 'Limite de requisições IA por minuto',
    vertical: 'odontologia',
  },
];