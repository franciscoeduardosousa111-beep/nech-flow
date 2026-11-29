import type { VerticalDefinition } from '../config/verticals';

/**
 * Textos das telas que dependem da palavra usada para o agendamento na vertical.
 * Cuida do gênero: "Nova consulta", "Novo pedido", "Nenhuma sessão", "Nenhum agendamento".
 * Função pura, sem rede e sem estado.
 */
export interface TextosVertical {
  /** "consulta", "ordem de serviço"… (singular, minúsculo) */
  singular: string;
  /** "consultas", "ordens de serviço"… (plural, minúsculo) */
  plural: string;
  /** "a" ou "o" */
  artigo: 'a' | 'o';
  /** "da" ou "do" */
  deArtigo: 'da' | 'do';
  /** "Nova consulta" / "Novo pedido" */
  novo: string;
  /** "Nenhuma consulta" / "Nenhum pedido" */
  nenhum: string;
  /** "Próxima consulta" / "Próximo pedido" */
  proximo: string;
  /** "futura" / "futuro" */
  futuro: string;
  /** "Paciente", "Tutor", "Cliente" (singular, como cadastrado) */
  cliente: string;
  /** o mesmo, em minúsculo */
  clienteMin: string;
  /** "Dentista", "Técnico"… (singular, como cadastrado) */
  profissional: string;
}

export function textosVertical(vertical: VerticalDefinition): TextosVertical {
  const feminino = vertical.generoAgendamento === 'f';
  const singular = vertical.rotulos.agendamento.toLowerCase();
  return {
    singular,
    plural: vertical.rotulos.agenda.toLowerCase(),
    artigo: feminino ? 'a' : 'o',
    deArtigo: feminino ? 'da' : 'do',
    novo: `${feminino ? 'Nova' : 'Novo'} ${singular}`,
    nenhum: `${feminino ? 'Nenhuma' : 'Nenhum'} ${singular}`,
    proximo: `${feminino ? 'Próxima' : 'Próximo'} ${singular}`,
    futuro: feminino ? 'futura' : 'futuro',
    cliente: vertical.rotulos.cliente,
    clienteMin: vertical.rotulos.cliente.toLowerCase(),
    profissional: vertical.rotulos.profissional,
  };
}
