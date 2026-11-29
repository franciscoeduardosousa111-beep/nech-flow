// F8 (parte 1): regras puras do robô do site.
// Pedido de horário e aviso de cadastro repetido. Sem banco e sem rede.
// Nunca registre nome, telefone ou o texto do pedido em logs.
import { normalizePhone } from './customers';

export const WIDGET_REQUEST_LIMITS = {
  nameMax: 80,
  serviceMax: 120,
  preferenceMax: 120,
} as const;

export const NOTE_KIND_APPOINTMENT_REQUEST = 'appointment_request';
export const NOTE_KIND_POSSIBLE_DUPLICATE = 'possible_duplicate';
export const NOTE_KIND_HUMAN_REQUESTED = 'human_requested';

export const POSSIBLE_DUPLICATE_NOTE =
  'Possível cadastro repetido: o telefone informado no site já pertence a outro cadastro. ' +
  'As fichas NÃO foram unidas. Confirme a identidade da pessoa antes de usar o cadastro existente.';

export const HUMAN_REQUESTED_NOTE = 'O robô sinalizou que esta conversa precisa de atendimento humano.';

export type AppointmentRequest = {
  name: string;
  phone: string;
  service: string;
  preference: string;
};

/** Texto de uma linha, sem HTML, sem caracteres de controle e com tamanho máximo. */
function cleanLine(raw: unknown, max: number): string {
  if (typeof raw !== 'string') return '';
  const text = raw
    .replace(/[<>]/g, ' ')
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const lower = text.toLowerCase();
  if (lower === 'null' || lower === 'undefined') return '';
  return text.slice(0, max).trim();
}

/** Tira telefones e documentos que o modelo tenha misturado em serviço ou preferência. */
function stripLongNumbers(text: string): string {
  return text
    .replace(/\+?\d(?:[\s().-]*\d){7,}/g, (match) =>
      // Datas como 05.12.2026 ou 05-12-2026 são mantidas (com "/" nem entram na expressão).
      /^\d{1,2}[.\s-]\d{1,2}[.\s-]\d{4}$/.test(match) ? match : '[número removido]',
    )
    .replace(/\S+@\S+\.\S+/g, '[e-mail removido]')
    .trim();
}

/**
 * Lê o pedido de horário enviado pelo modelo. Só devolve um pedido quando
 * nome, telefone válido, serviço e preferência de dia/hora estão presentes.
 */
export function parseAppointmentRequest(analysis: unknown): AppointmentRequest | null {
  if (!analysis || typeof analysis !== 'object') return null;
  const raw = (analysis as Record<string, unknown>).appointmentRequest;
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const fields = raw as Record<string, unknown>;

  const name = cleanLine(fields.name, WIDGET_REQUEST_LIMITS.nameMax);
  const phone = normalizePhone(fields.phone);
  const service = stripLongNumbers(cleanLine(fields.service, WIDGET_REQUEST_LIMITS.serviceMax));
  const preference = stripLongNumbers(cleanLine(fields.preferredDateTime, WIDGET_REQUEST_LIMITS.preferenceMax));

  if (!name || !phone || !service || !preference) return null;
  return { name, phone, service, preference };
}

/** Chave para não registrar duas vezes o mesmo pedido na mesma conversa. */
export function appointmentRequestKey(request: Pick<AppointmentRequest, 'service' | 'preference'>): string {
  return `${request.service}|${request.preference}`
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9|]+/g, ' ')
    .trim();
}

/** Texto da nota mostrada à equipe. Nome e telefone ficam no cadastro e no lead, não aqui. */
export function appointmentRequestNote(request: Pick<AppointmentRequest, 'service' | 'preference'>): string {
  return (
    'PEDIDO DE HORÁRIO (aguardando a equipe confirmar). ' +
    `Serviço: ${request.service}. Preferência: ${request.preference}. ` +
    'Nada foi marcado na agenda.'
  );
}

// ---------------------------------------------------------------------------
// F8 (parte 2): lista de pedidos de horário para a tela de Consultas.
// ---------------------------------------------------------------------------

const REQUEST_NOTE_REGEX = /Serviço: (.*?)\. Preferência: (.*?)\. Nada foi marcado/s;

/** Serviço e preferência de uma nota de pedido. Notas antigas só têm o texto. */
export function readAppointmentRequestNote(
  content: unknown,
  metadata?: unknown,
): { service: string; preference: string } | null {
  const meta = metadata && typeof metadata === 'object' ? (metadata as Record<string, unknown>) : {};
  if (typeof meta.service === 'string' && typeof meta.preference === 'string' && meta.service && meta.preference) {
    return { service: meta.service, preference: meta.preference };
  }
  if (typeof content !== 'string') return null;
  const match = REQUEST_NOTE_REGEX.exec(content);
  if (!match || !match[1].trim() || !match[2].trim()) return null;
  return { service: match[1].trim(), preference: match[2].trim() };
}

export type RequestNoteRow = {
  id: string;
  conversation_id: string;
  content: string;
  metadata: unknown;
  created_at: string;
};
export type RequestConversationRow = { id: string; contact_id: string };
export type RequestCustomer = { id: string; name: string; phone: string | null; anonymized: boolean };
export type RequestAppointmentRow = { contact_id: string; status: string; created_at: string };

export type PendingAppointmentRequest = {
  id: string;
  conversation_id: string;
  contact_id: string;
  customer: RequestCustomer;
  service: string;
  preference: string;
  requested_at: string;
};

/**
 * Pedidos que ainda esperam a equipe. Regras:
 * - só o pedido mais recente de cada conversa vale (o cliente pode mudar de ideia);
 * - cliente anonimizado ou ausente não aparece;
 * - o pedido sai da lista quando o cliente tem um agendamento não cancelado
 *   criado depois do pedido.
 */
export function buildPendingAppointmentRequests(
  notes: RequestNoteRow[],
  conversations: RequestConversationRow[],
  customers: Map<string, RequestCustomer>,
  appointments: RequestAppointmentRow[],
): PendingAppointmentRequest[] {
  const contactByConversation = new Map(conversations.map((c) => [c.id, c.contact_id]));
  const newestFirst = [...notes].sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
  const seenConversations = new Set<string>();
  const result: PendingAppointmentRequest[] = [];

  for (const note of newestFirst) {
    if (seenConversations.has(note.conversation_id)) continue;
    seenConversations.add(note.conversation_id);

    const parsed = readAppointmentRequestNote(note.content, note.metadata);
    const contactId = contactByConversation.get(note.conversation_id);
    const customer = contactId ? customers.get(contactId) : undefined;
    if (!parsed || !contactId || !customer || customer.anonymized) continue;

    const requestedMs = Date.parse(note.created_at);
    const alreadyScheduled = appointments.some(
      (a) => a.contact_id === contactId && a.status !== 'cancelled' && Date.parse(a.created_at) >= requestedMs,
    );
    if (alreadyScheduled) continue;

    result.push({
      id: note.id,
      conversation_id: note.conversation_id,
      contact_id: contactId,
      customer,
      service: parsed.service,
      preference: parsed.preference,
      requested_at: note.created_at,
    });
  }
  return result;
}
