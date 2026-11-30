import { buildWhatsAppLink } from './appointmentFormat';

/**
 * Constrói um link wa.me a partir de um telefone e mensagem.
 * - Remove tudo que não for número.
 * - Se sobrarem 10 ou 11 dígitos, acrescenta 55 na frente.
 * - Se sobrarem 12 ou 13 dígitos começando com 55, mantém.
 - Qualquer outro caso: retorna null.
 * Para montar o link, reutiliza buildWhatsAppLink de './appointmentFormat'.
 */
export function buildLeadWhatsAppLink(
  phone: string | null | undefined,
  message: string
): string | null {
  if (!phone) return null;

  const digits = phone.replace(/\D/g, '');

  // Se sobrarem 12 ou 13 dígitos começando com 55, mantém
  if (
    (digits.length === 12 || digits.length === 13) &&
    digits.startsWith('55')
  ) {
    return buildWhatsAppLink(digits, message);
  }

  // Se sobrarem 10 ou 11 dígitos, acrescenta 55 na frente
  if (digits.length === 10 || digits.length === 11) {
    return buildWhatsAppLink(`55${digits}`, message);
  }

  // Qualquer outro caso: retorna null
  return null;
}