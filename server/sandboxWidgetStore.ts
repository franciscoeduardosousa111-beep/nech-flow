import crypto from 'crypto';
import {
  AttendanceMode,
  BusinessConfig,
  ConversationCrmNote,
  InboxConversationDetail,
  InboxConversationSummary,
  LeadItem,
  WebWidgetAppearanceConfig,
  WebWidgetChannelView,
  WidgetVisibleMessage,
} from '../src/types';
import {
  generatePublicWidgetId,
  normalizeAllowedOrigins,
  sanitizeWidgetText,
  validateWidgetAppearanceConfig,
} from './widgetSecurity';
import { evaluateInboxAiPolicy } from './tenantRepository';

/**
 * Server-side Sandbox Test Store for Web Widget (used ONLY when Supabase is
 * not yet configured). Preserves strict isolation by businessId and supports
 * end-to-end testing of Inbox integration, human takeover/release, and history.
 */

interface SandboxWidgetChannelEntry {
  id: string;
  businessId: string;
  widgetId: string;
  isEnabled: boolean;
  allowedOrigins: string[];
  config: WebWidgetAppearanceConfig;
  updatedAt: string;
}

interface SandboxWidgetConversationRecord {
  id: string;
  businessId: string;
  widgetId: string;
  visitorKey: string;
  contactId: string;
  contactName: string;
  contactPhone: string | null;
  contactEmail: string | null;
  attendanceMode: AttendanceMode;
  status: 'open' | 'waiting_human' | 'in_human_care' | 'resolved';
  messages: Array<{
    id: string;
    senderType: 'contact' | 'bot' | 'human_agent' | 'system';
    content: string;
    aiAnalysis?: any;
    aiModelUsed?: string | null;
    usedFallback: boolean;
    fallbackReason?: string | null;
    createdAt: string;
  }>;
  crmNotes: ConversationCrmNote[];
  lead: LeadItem | null;
  handoverCount: number;
  resolvedAt?: string | null;
  lastMessageAt: string;
  lastMessagePreview: string;
  lastSenderType: 'contact' | 'bot' | 'human_agent' | 'system';
}

const SANDBOX_CHANNELS_BY_BUSINESS = new Map<string, SandboxWidgetChannelEntry>();
const SANDBOX_WIDGET_ID_TO_BUSINESS = new Map<string, string>();
const SANDBOX_CONVERSATIONS = new Map<string, SandboxWidgetConversationRecord>();

export function getOrCreateSandboxWidgetChannel(
  businessConfig: BusinessConfig
): WebWidgetChannelView {
  let existing = SANDBOX_CHANNELS_BY_BUSINESS.get(businessConfig.id);
  if (!existing) {
    const widgetId = generatePublicWidgetId('nw_test_');
    existing = {
      id: `ch_sandbox_${businessConfig.id}`,
      businessId: businessConfig.id,
      widgetId,
      isEnabled: true,
      allowedOrigins: ['http://localhost:3000', 'http://127.0.0.1:3000'],
      config: validateWidgetAppearanceConfig(undefined, businessConfig.nomeEmpresa),
      updatedAt: new Date().toISOString(),
    };
    SANDBOX_CHANNELS_BY_BUSINESS.set(businessConfig.id, existing);
    SANDBOX_WIDGET_ID_TO_BUSINESS.set(widgetId, businessConfig.id);
  }

  return {
    id: existing.id,
    companyId: existing.businessId,
    widgetId: existing.widgetId,
    isEnabled: existing.isEnabled,
    allowedOrigins: [...existing.allowedOrigins],
    config: { ...existing.config },
    updatedAt: existing.updatedAt,
  };
}

export function updateSandboxWidgetChannel(
  businessConfig: BusinessConfig,
  payload: {
    isEnabled?: boolean;
    allowedOrigins?: unknown;
    config?: unknown;
  }
): WebWidgetChannelView {
  const current = getOrCreateSandboxWidgetChannel(businessConfig);
  const entry = SANDBOX_CHANNELS_BY_BUSINESS.get(businessConfig.id)!;

  if (payload.isEnabled !== undefined) {
    entry.isEnabled = Boolean(payload.isEnabled);
  }
  if (payload.allowedOrigins !== undefined) {
    entry.allowedOrigins = normalizeAllowedOrigins(payload.allowedOrigins);
  }
  if (payload.config !== undefined) {
    entry.config = validateWidgetAppearanceConfig(payload.config, businessConfig.nomeEmpresa);
  }
  entry.updatedAt = new Date().toISOString();

  return {
    id: current.id,
    companyId: entry.businessId,
    widgetId: entry.widgetId,
    isEnabled: entry.isEnabled,
    allowedOrigins: [...entry.allowedOrigins],
    config: { ...entry.config },
    updatedAt: entry.updatedAt,
  };
}

export function resolveSandboxWidgetChannelByWidgetId(widgetId: string): SandboxWidgetChannelEntry | null {
  const businessId = SANDBOX_WIDGET_ID_TO_BUSINESS.get(widgetId);
  if (!businessId) return null;
  return SANDBOX_CHANNELS_BY_BUSINESS.get(businessId) || null;
}

export function createOrResumeSandboxWidgetConversation(params: {
  businessId: string;
  widgetId: string;
  visitorKey: string;
  visitorName?: string;
}): SandboxWidgetConversationRecord {
  for (const conv of SANDBOX_CONVERSATIONS.values()) {
    if (
      conv.businessId === params.businessId &&
      conv.visitorKey === params.visitorKey &&
      conv.status !== 'resolved'
    ) {
      return conv;
    }
  }

  const now = new Date().toISOString();
  const convId = crypto.randomUUID();
  const contactId = crypto.randomUUID();
  const safeName = sanitizeWidgetText(params.visitorName, 80, '') || `Visitante do Site #${params.visitorKey.slice(-4).toUpperCase()}`;

  const created: SandboxWidgetConversationRecord = {
    id: convId,
    businessId: params.businessId,
    widgetId: params.widgetId,
    visitorKey: params.visitorKey,
    contactId,
    contactName: safeName,
    contactPhone: null,
    contactEmail: null,
    attendanceMode: 'bot',
    status: 'open',
    messages: [],
    crmNotes: [
      {
        id: crypto.randomUUID(),
        company_id: params.businessId,
        conversation_id: convId,
        note_type: 'status_change',
        content: 'Conversa iniciada automaticamente pelo Widget de Site (Sandbox).',
        created_at: now,
      },
    ],
    lead: null,
    handoverCount: 0,
    resolvedAt: null,
    lastMessageAt: now,
    lastMessagePreview: 'Nova conversa iniciada via Widget',
    lastSenderType: 'system',
  };

  SANDBOX_CONVERSATIONS.set(convId, created);
  return created;
}

export function getSandboxWidgetConversation(
  businessId: string,
  conversationId: string
): SandboxWidgetConversationRecord | null {
  const conv = SANDBOX_CONVERSATIONS.get(conversationId);
  if (!conv || conv.businessId !== businessId) return null;
  return conv;
}

export function appendSandboxWidgetMessage(params: {
  businessId: string;
  conversationId: string;
  senderType: 'contact' | 'bot' | 'human_agent' | 'system';
  content: string;
  aiAnalysis?: any;
  aiModelUsed?: string | null;
  usedFallback?: boolean;
  fallbackReason?: string | null;
}) {
  const conv = getSandboxWidgetConversation(params.businessId, params.conversationId);
  if (!conv) return null;

  const now = new Date().toISOString();
  const msg = {
    id: crypto.randomUUID(),
    senderType: params.senderType,
    content: params.content,
    aiAnalysis: params.aiAnalysis || null,
    aiModelUsed: params.aiModelUsed || null,
    usedFallback: Boolean(params.usedFallback),
    fallbackReason: params.fallbackReason || null,
    createdAt: now,
  };
  conv.messages.push(msg);
  conv.lastMessageAt = now;
  conv.lastMessagePreview = params.content.slice(0, 140);
  conv.lastSenderType = params.senderType;

  // Update contact/lead info if AI extracted any signals
  const extracted = params.aiAnalysis?.extractedLeadData;
  if (extracted && typeof extracted === 'object') {
    if (extracted.name && typeof extracted.name === 'string') {
      conv.contactName = sanitizeWidgetText(extracted.name, 80, conv.contactName);
    }
    if (extracted.phone && typeof extracted.phone === 'string') {
      conv.contactPhone = sanitizeWidgetText(extracted.phone, 40, '') || conv.contactPhone;
    }
    if (extracted.email && typeof extracted.email === 'string') {
      conv.contactEmail = sanitizeWidgetText(extracted.email, 120, '') || conv.contactEmail;
    }
  }

  if (params.aiAnalysis?.requiresHumanHandover) {
    conv.handoverCount = Math.max(conv.handoverCount, 1);
  }

  const shouldCreateOrUpdateLead =
    Boolean(conv.lead) ||
    Boolean(params.aiAnalysis?.isWarmSignal) ||
    Boolean(params.aiAnalysis?.requiresHumanHandover) ||
    Boolean(extracted?.phone || extracted?.email);

  if (params.senderType === 'bot' && shouldCreateOrUpdateLead) {
    conv.lead = {
      id: conv.lead?.id || `lead_w_${conv.id.slice(0, 8)}`,
      nome: conv.contactName,
      telefone: conv.contactPhone || 'Via Widget',
      email: conv.contactEmail || undefined,
      produtoInteresse:
        extracted?.productInterest ||
        params.aiAnalysis?.recommendedProduct ||
        conv.lead?.produtoInteresse ||
        'Atendimento via Site',
      temperatura: params.aiAnalysis?.leadScore || conv.lead?.temperatura || 'QUENTE',
      intencao: params.aiAnalysis?.intent || conv.lead?.intencao || 'INTENÇÃO DE COMPRA',
      necessidade: params.aiAnalysis?.customerNeeds || conv.lead?.necessidade || 'Interesse pelo widget do site',
      status: params.aiAnalysis?.requiresHumanHandover
        ? 'encaminhado_humano'
        : conv.lead?.status || 'em_atendimento',
      dataCriacao: conv.lead?.dataCriacao || new Date().toLocaleDateString('pt-BR'),
      ultimaMensagem: conv.lastMessagePreview,
      mensagensTotal: conv.messages.length,
      origem: 'web_widget',
    };
  } else if (conv.lead) {
    conv.lead.nome = conv.contactName;
    if (conv.contactPhone) conv.lead.telefone = conv.contactPhone;
    if (conv.contactEmail) conv.lead.email = conv.contactEmail;
    conv.lead.ultimaMensagem = conv.lastMessagePreview;
    conv.lead.mensagensTotal = conv.messages.length;
  }

  return msg;
}

export function getSandboxWidgetVisibleMessages(
  businessId: string,
  conversationId: string
): { attendanceMode: AttendanceMode; status: string; messages: WidgetVisibleMessage[] } | null {
  const conv = getSandboxWidgetConversation(businessId, conversationId);
  if (!conv) return null;

  const messages: WidgetVisibleMessage[] = conv.messages
    .filter((m): m is typeof m & { senderType: 'contact' | 'bot' | 'human_agent' } =>
      m.senderType === 'contact' || m.senderType === 'bot' || m.senderType === 'human_agent'
    )
    .map((m) => ({
      id: m.id,
      senderType: m.senderType,
      content: m.content,
      createdAt: m.createdAt,
    }));

  return {
    attendanceMode: conv.attendanceMode,
    status: conv.status,
    messages,
  };
}

function toInboxDetail(conv: SandboxWidgetConversationRecord): InboxConversationDetail {
  const summary: InboxConversationSummary = {
    id: conv.id,
    company_id: conv.businessId,
    contact_id: conv.contactId,
    contactName: conv.contactName,
    contactPhone: conv.contactPhone,
    contactEmail: conv.contactEmail,
    channel_type: 'web_widget',
    attendance_mode: conv.attendanceMode,
    status: conv.status,
    last_message_at: conv.lastMessageAt,
    last_message_preview: conv.lastMessagePreview,
    last_sender_type: conv.lastSenderType,
    assigned_user_id: null,
    leadTemperature: conv.lead?.temperatura || null,
    leadStatus: conv.lead?.status || null,
    leadId: conv.lead?.id || null,
  };

  return {
    conversation: summary,
    contact: {
      id: conv.contactId,
      company_id: conv.businessId,
      name: conv.contactName,
      phone: conv.contactPhone,
      email: conv.contactEmail,
      external_id: conv.visitorKey,
      metadata: { channel: 'web_widget', widgetId: conv.widgetId },
      created_at: conv.messages[0]?.createdAt || conv.lastMessageAt,
      updated_at: conv.lastMessageAt,
    },
    messages: conv.messages.map((m) => ({
      id: m.id,
      company_id: conv.businessId,
      conversation_id: conv.id,
      sender_type: m.senderType,
      sender_user_id: null,
      content: m.content,
      ai_analysis: m.aiAnalysis || null,
      ai_model_used: m.aiModelUsed || null,
      used_fallback: m.usedFallback,
      fallback_reason: m.fallbackReason || null,
      created_at: m.createdAt,
    })),
    lead: conv.lead,
    crmNotes: conv.crmNotes,
  };
}

export function listSandboxWidgetInbox(businessId: string): InboxConversationDetail[] {
  const items: InboxConversationDetail[] = [];
  for (const conv of SANDBOX_CONVERSATIONS.values()) {
    if (conv.businessId === businessId) {
      items.push(toInboxDetail(conv));
    }
  }
  return items.sort(
    (a, b) =>
      new Date(b.conversation.last_message_at).getTime() -
      new Date(a.conversation.last_message_at).getTime()
  );
}

export function takeoverSandboxWidgetConversation(
  businessId: string,
  conversationId: string,
  reason?: string
): InboxConversationDetail | null {
  const conv = getSandboxWidgetConversation(businessId, conversationId);
  if (!conv) return null;

  const now = new Date().toISOString();
  conv.attendanceMode = 'human';
  conv.status = 'in_human_care';
  conv.handoverCount = (conv.handoverCount || 0) + 1;
  conv.lastMessageAt = now;
  conv.lastSenderType = 'system';
  conv.lastMessagePreview = 'Atendimento assumido por um atendente humano';

  conv.messages.push({
    id: crypto.randomUUID(),
    senderType: 'system',
    content: reason?.trim() || 'Atendimento assumido por atendente humano. A IA foi pausada automaticamente.',
    usedFallback: false,
    createdAt: now,
  });

  conv.crmNotes.unshift({
    id: crypto.randomUUID(),
    company_id: businessId,
    conversation_id: conversationId,
    note_type: 'mode_change',
    content: 'Atendimento humano assumido pelo Inbox (IA pausada no Widget).',
    created_at: now,
  });

  return toInboxDetail(conv);
}

export function releaseSandboxWidgetConversationToAi(
  businessId: string,
  conversationId: string
): InboxConversationDetail | null {
  const conv = getSandboxWidgetConversation(businessId, conversationId);
  if (!conv) return null;

  const now = new Date().toISOString();
  conv.attendanceMode = 'bot';
  conv.status = 'open';
  conv.lastMessageAt = now;
  conv.lastSenderType = 'system';
  conv.lastMessagePreview = 'Atendimento devolvido para a IA';

  conv.messages.push({
    id: crypto.randomUUID(),
    senderType: 'system',
    content: 'Atendimento devolvido para a IA. O atendente inteligente voltará a responder no Widget.',
    usedFallback: false,
    createdAt: now,
  });

  conv.crmNotes.unshift({
    id: crypto.randomUUID(),
    company_id: businessId,
    conversation_id: conversationId,
    note_type: 'mode_change',
    content: 'Conversa devolvida para a IA pelo Inbox.',
    created_at: now,
  });

  return toInboxDetail(conv);
}

export function addSandboxWidgetHumanAgentReply(
  businessId: string,
  conversationId: string,
  content: string
): InboxConversationDetail | null {
  const conv = getSandboxWidgetConversation(businessId, conversationId);
  if (!conv) return null;

  const policy = evaluateInboxAiPolicy({
    attendanceMode: conv.attendanceMode,
    senderType: 'human_agent',
  });
  // Human agent reply always records directly; if still in bot, keep mode or auto-switch to human
  if (conv.attendanceMode === 'bot') {
    conv.attendanceMode = 'human';
    conv.status = 'in_human_care';
  }
  void policy;

  appendSandboxWidgetMessage({
    businessId,
    conversationId,
    senderType: 'human_agent',
    content: sanitizeWidgetText(content, 2000),
  });

  return toInboxDetail(conv);
}

export function resolveSandboxWidgetConversation(
  businessId: string,
  conversationId: string,
  resolutionNote?: string
): InboxConversationDetail | null {
  const conv = getSandboxWidgetConversation(businessId, conversationId);
  if (!conv) return null;

  const now = new Date().toISOString();
  const cleanNote = sanitizeWidgetText(
    resolutionNote,
    240,
    'Atendimento concluído pela equipe.'
  );

  conv.attendanceMode = 'closed';
  conv.status = 'resolved';
  conv.resolvedAt = now;
  conv.lastMessageAt = now;
  conv.lastSenderType = 'system';
  conv.lastMessagePreview = cleanNote.slice(0, 140);

  conv.messages.push({
    id: crypto.randomUUID(),
    senderType: 'system',
    content: cleanNote,
    usedFallback: false,
    createdAt: now,
  });

  conv.crmNotes.unshift({
    id: crypto.randomUUID(),
    company_id: businessId,
    conversation_id: conversationId,
    note_type: 'status_change',
    content: `Conversa concluída na Inbox (${cleanNote}).`,
    created_at: now,
  });

  return toInboxDetail(conv);
}

export function listSandboxWidgetLeads(businessId: string): LeadItem[] {
  const leads: LeadItem[] = [];
  for (const conv of SANDBOX_CONVERSATIONS.values()) {
    if (conv.businessId === businessId && conv.lead) {
      leads.push({ ...conv.lead, origem: 'web_widget' });
    }
  }
  return leads;
}

export function updateSandboxWidgetLead(
  businessId: string,
  leadId: string,
  patch: Partial<LeadItem>
): LeadItem | null {
  for (const conv of SANDBOX_CONVERSATIONS.values()) {
    if (conv.businessId === businessId && conv.lead && conv.lead.id === leadId) {
      const allowedStatuses = ['em_atendimento', 'ganho_fechado', 'encaminhado_humano', 'recuperacao'];
      const allowedTemps = ['FRIO', 'MORNO', 'QUENTE', 'PRONTO'];
      conv.lead = {
        ...conv.lead,
        ...(typeof patch.nome === 'string' && patch.nome.trim()
          ? { nome: sanitizeWidgetText(patch.nome, 80, conv.lead.nome) }
          : {}),
        ...(typeof patch.telefone === 'string'
          ? { telefone: sanitizeWidgetText(patch.telefone, 40) }
          : {}),
        ...(typeof patch.email === 'string'
          ? { email: sanitizeWidgetText(patch.email, 120) }
          : {}),
        ...(patch.status && allowedStatuses.includes(patch.status) ? { status: patch.status } : {}),
        ...(patch.temperatura && allowedTemps.includes(patch.temperatura)
          ? { temperatura: patch.temperatura }
          : {}),
        ...(typeof patch.valorEstimado === 'number' && Number.isFinite(patch.valorEstimado)
          ? { valorEstimado: patch.valorEstimado }
          : {}),
        origem: 'web_widget',
      };
      return { ...conv.lead };
    }
  }
  return null;
}

export function deleteSandboxWidgetLead(businessId: string, leadId: string): boolean {
  for (const conv of SANDBOX_CONVERSATIONS.values()) {
    if (conv.businessId === businessId && conv.lead && conv.lead.id === leadId) {
      conv.lead = null;
      return true;
    }
  }
  return false;
}

export function getSandboxWidgetAggregateMetrics(businessId: string): {
  messagesReceived: number;
  aiReplies: number;
  conversationsStarted: number;
  conversationsResolved: number;
  qualifiedLeads: number;
  humanHandovers: number;
} {
  let messagesReceived = 0;
  let aiReplies = 0;
  let conversationsStarted = 0;
  let conversationsResolved = 0;
  let qualifiedLeads = 0;
  let humanHandovers = 0;

  for (const conv of SANDBOX_CONVERSATIONS.values()) {
    if (conv.businessId !== businessId) continue;
    conversationsStarted += 1;
    messagesReceived += conv.messages.filter((m) => m.senderType === 'contact').length;
    aiReplies += conv.messages.filter((m) => m.senderType === 'bot').length;
    if (conv.status === 'resolved') {
      conversationsResolved += 1;
    }
    if (
      conv.lead &&
      (conv.lead.temperatura === 'QUENTE' ||
        conv.lead.temperatura === 'PRONTO' ||
        conv.lead.status === 'ganho_fechado')
    ) {
      qualifiedLeads += 1;
    }
    const hadHandover =
      conv.handoverCount > 0 ||
      conv.attendanceMode === 'human' ||
      conv.status === 'waiting_human' ||
      conv.status === 'in_human_care';
    if (hadHandover) {
      humanHandovers += Math.max(conv.handoverCount || 0, 1);
    }
  }

  return {
    messagesReceived,
    aiReplies,
    conversationsStarted,
    conversationsResolved,
    qualifiedLeads,
    humanHandovers,
  };
}

