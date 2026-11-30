// Exibição da agenda: status com cores e confirmação manual pelo WhatsApp.
// Funções puras. Nada aqui envia mensagem sozinho: o botão só abre o WhatsApp
// com o texto pronto, e a pessoa decide se envia.

import type { Appointment, AppointmentStatus } from '../types';
import { dateInZone, formatDateBr, timeInZone } from './zonedTime';

export const APPOINTMENT_STATUS_ORDER: AppointmentStatus[] = [
  'scheduled',
  'confirmed',
  'completed',
  'no_show',
  'cancelled',
  'rescheduled',
];

// Classes escritas por extenso para o Tailwind encontrá-las no código.
export const APPOINTMENT_STATUS_META: Record<
  AppointmentStatus,
  { label: string; badge: string; bar: string }
> = {
  scheduled: { label: 'Agendado', badge: 'bg-blue-100 text-blue-800', bar: 'border-l-blue-500' },
  confirmed: { label: 'Confirmado', badge: 'bg-green-100 text-green-800', bar: 'border-l-green-500' },
  completed: { label: 'Concluído', badge: 'bg-gray-200 text-gray-700', bar: 'border-l-gray-400' },
  no_show: { label: 'Faltou', badge: 'bg-orange-100 text-orange-800', bar: 'border-l-orange-500' },
  cancelled: { label: 'Cancelado', badge: 'bg-red-100 text-red-800', bar: 'border-l-red-500' },
  rescheduled: { label: 'Reagendado', badge: 'bg-amber-100 text-amber-800', bar: 'border-l-amber-500' },
};

export const DEFAULT_CONFIRMATION_TEMPLATE =
  'Olá, {nome}! Passando para confirmar seu horário com {profissional} no dia {data} às {hora}. ' +
  'Responda SIM para confirmar ou NÃO se precisar remarcar. Obrigado!';

export const CONFIRMATION_MESSAGE_MAX = 1000;

/** Primeiro nome de um cadastro ("Maria da Silva" -> "Maria"). */
export function firstName(name: string | null | undefined): string {
  if (!name) return '';
  return name.trim().split(/\s+/)[0] || '';
}

export type ConfirmationVars = {
  nome: string;
  profissional: string;
  data: string;
  hora: string;
};

/** Troca {nome}, {profissional}, {data} e {hora} no modelo. Texto livre do usuário passa como está. */
export function fillConfirmationTemplate(template: string, vars: ConfirmationVars): string {
  return template.replace(/\{(nome|profissional|data|hora)\}/g, (_m, key: keyof ConfirmationVars) => vars[key]);
}

/** Variáveis do modelo para um agendamento, com data e hora no fuso da empresa. */
export function confirmationVarsFor(appointment: Appointment, tz: string): ConfirmationVars {
  return {
    nome: firstName(appointment.customer?.name) || 'tudo bem',
    profissional: appointment.professional_name || 'nossa equipe',
    data: formatDateBr(dateInZone(appointment.starts_at, tz)),
    hora: timeInZone(appointment.starts_at, tz),
  };
}

/**
 * Link wa.me com a mensagem pronta. Devolve null se o telefone não tiver de 10 a 15
 * dígitos. O telefone do cadastro já é guardado com DDI (55 no Brasil).
 */
export function buildWhatsAppLink(phone: string | null | undefined, message: string): string | null {
  if (!phone) return null;
  const digits = phone.replace(/\D/g, '');
  if (digits.length < 10 || digits.length > 15) return null;
  const text = message.trim().slice(0, CONFIRMATION_MESSAGE_MAX);
  return `https://wa.me/${digits}${text ? `?text=${encodeURIComponent(text)}` : ''}`;
}

/** Só pode enviar confirmação se o cliente tem telefone, o agendamento não foi cancelado e ainda não foi confirmado. */
export function canSendConfirmation(appointment: Appointment): boolean {
  if (!appointment.customer?.phone) return false;
  if (appointment.customer.anonymized) return false;
  if (appointment.status === 'cancelled' || appointment.status === 'no_show' || appointment.status === 'completed') {
    return false;
  }
  return true;
}