import crypto from 'crypto';
import {
  AgentConfigRecord,
  AgentMonitoringMetrics,
  Appointment,
  CashLinkedEntry,
  CashMovement,
  CashRegisterDetail,
  CashRegisterListResult,
  CashRegisterSummary,
  FinancialEntry,
  CustomerDebitsResult,
  FinancialListResult,
  AppointmentCustomer,
  AppointmentListResult,
  AiUsageSummary,
  BusinessConfig,
  CentralCompanyMonitoringDetail,
  CentralCompanySummary,
  CentralDashboardOverview,
  CommercialPlanRecord,
  CompanyIndicatorsPayload,
  CompanyRecord,
  CompanyRole,
  CompanyStatus,
  CompanyWorkspacePayload,
  ContactRecord,
  Customer,
  CustomerListResult,
  CustomerSummary,
  ConversationCrmNote,
  ConversationRecord,
  InboxConversationDetail,
  CompanySettings,
  InboxConversationSummary,
  LeadItem,
  LgpdRetentionPolicy,
  MessageRecord,
  OnboardingStatus,
  PaymentRecord,
  SubscriptionStatus,
  SupportRequestRecord,
  SystemLogRecord,
  TeamListResult,
  TeamMember,
  TenantActor,
  WebWidgetChannelView,
  WebhookConfig,
  WebhookDeliveryLog,
  WebhookServerConfigView,
  WidgetVisibleMessage,
} from '../src/types';
import { normalizePhone } from './customers';
import {
  TeamRuleError,
  assertTeamChangeAllowed,
  isTeamRole,
  validateTeamPatch,
} from './team';
import {
  HUMAN_REQUESTED_NOTE,
  NOTE_KIND_APPOINTMENT_REQUEST,
  NOTE_KIND_HUMAN_REQUESTED,
  NOTE_KIND_POSSIBLE_DUPLICATE,
  POSSIBLE_DUPLICATE_NOTE,
  appointmentRequestKey,
  appointmentRequestNote,
  buildPendingAppointmentRequests,
  type PendingAppointmentRequest,
  parseAppointmentRequest,
} from './widgetRequests';
import { NICHE_PRESETS } from '../src/data/presets';
import {
  APPOINTMENT_LIMITS,
  checkTimeRange,
  parseAppointmentListQuery,
  validateAppointmentCreate,
  validateAppointmentPatch,
} from './appointments';
import {
  CASH_DB_ERRORS,
  CASH_LIMITS,
  parseCashListQuery,
  validateCashClose,
  validateCashMovement,
  validateCashOpen,
} from './cashRegisters';
import { ACCOUNT_LIMITS, ACCOUNT_NOT_REGISTERED_MESSAGE, sameAccountName } from './financialAccounts';
import {
  FINANCIAL_LIMITS,
  parseFinancialListQuery,
  validateFinancialCreate,
  validateFinancialPatch,
} from './financialEntries';
import {
  buildCustomerSearchFilter,
  parseCustomerListQuery,
  validateCustomerCreate,
  validateCustomerPatch,
} from './customers';
import { getSupabaseAdminClient, getSupabaseUserClient } from './supabaseClient';
import {
  normalizeTimeValue,
  validateCompanySettingsPatch,
  type CompanySettingsUpdate,
  COMPANY_VERTICALS,
  type CompanyVerticalKey,
} from './companySettings';
import { validateEnabledModules, type CompanyModuleKey } from './companyModules';
import {
  validateNewCompanyInput,
  generateProvisionalPassword,
  provisionCompanyWithAdmin,
  ProvisionError,
  type NewCompanyInput,
} from './newCompany';
import { validateResetInput, resetCompanyAdminPassword, ResetError } from './adminPasswordReset';
import { normalizeEnabledModules } from './moduleGuard';
import { verticals } from '../src/config/verticals';
import { validateModulePricePatch } from './modulePrices';
import { defaultModulePrices, normalizeModulePriceRows, type ModulePrice } from '../src/lib/modulePricing';
import {
  generatePublicWidgetId,
  normalizeAllowedOrigins,
  sanitizeWidgetText,
  validateWidgetAppearanceConfig,
} from './widgetSecurity';
import {
  DEFAULT_COMMERCIAL_PLANS,
  evaluateCompanyUsageLimits,
  sanitizeTelemetryMessage,
} from './telemetryStore';

/**
 * Multi-tenant repository & isolation guard for Nech Flow.
 * Enforces:
 *   1. Strict `company_id` binding on every tenant operation.
 *   2. Role-based authorization checks aligned with PostgreSQL RLS policies.
 *   3. AES-256-GCM encryption at rest for webhook/channel secrets.
 */

export class TenantAccessError extends Error {
  statusCode: number;
  code: string;
  constructor(statusCode: number, code: string, message: string) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
  }
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function assertValidUuid(value: unknown, fieldName: string): string {
  if (typeof value !== 'string' || !UUID_REGEX.test(value.trim())) {
    throw new TenantAccessError(400, 'INVALID_UUID', `Identificador inválido para ${fieldName}.`);
  }
  return value.trim();
}

/**
 * Application-layer tenant & RBAC guard (mirrors PostgreSQL RLS rules).
 */
export function assertCompanyScope(
  actor: TenantActor | null | undefined,
  companyId: string,
  allowedRoles: CompanyRole[] = ['company_admin', 'company_agent', 'company_viewer']
): { companyId: string; role: CompanyRole | 'superadmin_nech' } {
  const validCompanyId = assertValidUuid(companyId, 'company_id');

  if (!actor || !actor.userId) {
    throw new TenantAccessError(401, 'UNAUTHENTICATED', 'Autenticação obrigatória para acessar dados da empresa.');
  }

  if (actor.globalRole === 'superadmin_nech') {
    return { companyId: validCompanyId, role: 'superadmin_nech' };
  }

  const membership = actor.memberships.find(
    (m) => m.companyId === validCompanyId && m.isActive
  );

  if (!membership) {
    throw new TenantAccessError(
      403,
      'TENANT_ACCESS_DENIED',
      'Acesso negado: usuário não pertence a esta empresa.'
    );
  }

  if (!allowedRoles.includes(membership.role)) {
    throw new TenantAccessError(
      403,
      'INSUFFICIENT_ROLE',
      `Permissão insuficiente. Papel necessário: ${allowedRoles.join(' ou ')}.`
    );
  }

  return { companyId: validCompanyId, role: membership.role };
}

// ============================================================================
// SECRET ENCRYPTION AT REST (AES-256-GCM) FOR WEBHOOKS & CHANNEL TOKENS
// ============================================================================

function getEncryptionKeyBuffer(): Buffer {
  const rawKey = process.env.NECH_ENCRYPTION_KEY?.trim();
  if (!rawKey || rawKey.length < 16) {
    throw new TenantAccessError(
      500,
      'ENCRYPTION_KEY_MISSING',
      'NECH_ENCRYPTION_KEY não configurada no servidor (mínimo 16 caracteres).'
    );
  }
  return crypto.createHash('sha256').update(rawKey, 'utf8').digest();
}

export function encryptSecret(plaintext: string): string {
  const key = getEncryptionKeyBuffer();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return `${iv.toString('hex')}:${authTag.toString('hex')}:${encrypted.toString('hex')}`;
}

export function decryptSecret(ciphertext: string): string {
  const parts = ciphertext.split(':');
  if (parts.length !== 3) {
    throw new Error('Formato de segredo criptografado inválido.');
  }
  const [ivHex, tagHex, dataHex] = parts;
  const key = getEncryptionKeyBuffer();
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(ivHex, 'hex'));
  decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
  const decrypted = Buffer.concat([decipher.update(Buffer.from(dataHex, 'hex')), decipher.final()]);
  return decrypted.toString('utf8');
}

export function buildSecretHint(secret: string): string {
  if (!secret || secret.length < 4) return '****';
  return `••••${secret.slice(-4)}`;
}

// ============================================================================
// MULTI-TENANT SUPABASE REPOSITORY FUNCTIONS (Ready for Phase 3 activation)
// ============================================================================

export async function listCompaniesForActor(
  actor: TenantActor,
  accessToken: string
): Promise<CompanyRecord[]> {
  const db = getSupabaseUserClient(accessToken);

  if (actor.globalRole === 'superadmin_nech') {
    const { data, error } = await db
      .from('companies')
      .select('*')
      .order('created_at', { ascending: false });
    if (error) throw error;
    return (data || []) as CompanyRecord[];
  }

  const companyIds = actor.memberships.filter((m) => m.isActive).map((m) => m.companyId);
  if (companyIds.length === 0) return [];

  const { data, error } = await db
    .from('companies')
    .select('*')
    .in('id', companyIds)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data || []) as CompanyRecord[];
}

export async function getActiveAgentConfigForCompany(
  actor: TenantActor,
  accessToken: string,
  companyId: string
): Promise<AgentConfigRecord | null> {
  const scope = assertCompanyScope(actor, companyId, ['company_admin', 'company_agent', 'company_viewer']);
  const db = getSupabaseUserClient(accessToken);

  const { data, error } = await db
    .from('agent_configs')
    .select('*')
    .eq('company_id', scope.companyId)
    .eq('is_active', true)
    .order('version', { ascending: false })
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) throw error;
  return data as AgentConfigRecord | null;
}

export async function saveNextAgentConfigVersion(params: {
  db: any;
  companyId: string;
  updatedByUserId: string;
  businessData: BusinessConfig;
  aiModel?: string;
}): Promise<AgentConfigRecord> {
  const aiModel = params.aiModel || 'gemini-4-hydrogen';

  const { data: latestRow, error: latestErr } = await params.db
    .from('agent_configs')
    .select('id, version')
    .eq('company_id', params.companyId)
    .order('version', { ascending: false })
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (latestErr) throw latestErr;

  const currentMaxVersion = Number(latestRow?.version || 0);
  const nextVersion = Number.isFinite(currentMaxVersion) && currentMaxVersion >= 1 ? currentMaxVersion + 1 : 1;

  const { data: inserted, error: insertErr } = await params.db
    .from('agent_configs')
    .insert({
      company_id: params.companyId,
      agent_name: params.businessData.nomeEmpresa,
      is_active: true,
      version: nextVersion,
      ai_model: aiModel,
      voice_tone: params.businessData.tomDeVoz || 'Consultivo, acolhedor, empático e natural.',
      business_data: params.businessData,
      updated_by: params.updatedByUserId,
    })
    .select()
    .single();

  if (insertErr) throw insertErr;

  const { error: deactivateErr } = await params.db
    .from('agent_configs')
    .update({ is_active: false })
    .eq('company_id', params.companyId)
    .eq('is_active', true)
    .neq('id', inserted.id);

  if (deactivateErr) throw deactivateErr;

  return inserted as AgentConfigRecord;
}

export async function upsertAgentConfigForCompany(
  actor: TenantActor,
  accessToken: string,
  companyId: string,
  businessData: BusinessConfig,
  aiModel = 'gemini-4-hydrogen'
): Promise<AgentConfigRecord> {
  const scope = assertCompanyScope(actor, companyId, ['company_admin']);
  const db = getSupabaseUserClient(accessToken);

  return saveNextAgentConfigVersion({
    db,
    companyId: scope.companyId,
    updatedByUserId: actor.userId,
    businessData,
    aiModel,
  });
}

export async function listLeadsForCompany(
  actor: TenantActor,
  accessToken: string,
  companyId: string
): Promise<LeadItem[]> {
  const scope = assertCompanyScope(actor, companyId, ['company_admin', 'company_agent', 'company_viewer']);
  const db = getSupabaseUserClient(accessToken);

  const { data, error } = await db
    .from('leads')
    .select('*')
    .eq('company_id', scope.companyId)
    .order('updated_at', { ascending: false });

  if (error) throw error;

  return (data || []).map((row: any) => ({
    id: row.id,
    nome: row.name,
    telefone: row.phone || undefined,
    email: row.email || undefined,
    produtoInteresse: row.product_interest || undefined,
    temperatura: row.temperature,
    intencao: row.intent,
    necessidade: row.need || undefined,
    orcamento: row.budget || undefined,
    urgencia: row.urgency || undefined,
    status: row.status,
    valorEstimado: row.estimated_value ? Number(row.estimated_value) : undefined,
    dataCriacao: new Date(row.created_at).toLocaleDateString('pt-BR'),
    ultimaMensagem: row.last_message || '',
    mensagensTotal: row.messages_total || 1,
  }));
}

export async function updateLeadTemperature(
  actor: TenantActor,
  accessToken: string,
  companyId: string,
  leadId: string,
  temperature: 'FRIO' | 'MORNO' | 'QUENTE' | 'PRONTO'
): Promise<void> {
  const scope = assertCompanyScope(actor, companyId, ['company_admin', 'company_agent']);
  const validLeadId = assertValidUuid(leadId, 'lead_id');
  const db = getSupabaseUserClient(accessToken);
  const { data, error } = await db
    .from('leads')
    .update({ temperature })
    .eq('company_id', scope.companyId)
    .eq('id', validLeadId)
    .select('id')
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new TenantAccessError(404, 'LEAD_NOT_FOUND', 'Lead não encontrado.');
}

export async function listConversationsForCompany(
  actor: TenantActor,
  accessToken: string,
  companyId: string
): Promise<ConversationRecord[]> {
  const scope = assertCompanyScope(actor, companyId, ['company_admin', 'company_agent', 'company_viewer']);
  const db = getSupabaseUserClient(accessToken);

  const { data, error } = await db
    .from('conversations')
    .select('*')
    .eq('company_id', scope.companyId)
    .order('last_message_at', { ascending: false });

  if (error) throw error;
  return (data || []) as ConversationRecord[];
}

export async function listMessagesForConversation(
  actor: TenantActor,
  accessToken: string,
  companyId: string,
  conversationId: string
): Promise<MessageRecord[]> {
  const scope = assertCompanyScope(actor, companyId, ['company_admin', 'company_agent', 'company_viewer']);
  const validConvId = assertValidUuid(conversationId, 'conversation_id');
  const db = getSupabaseUserClient(accessToken);

  const { data, error } = await db
    .from('messages')
    .select('*')
    .eq('company_id', scope.companyId)
    .eq('conversation_id', validConvId)
    .order('created_at', { ascending: true });

  if (error) throw error;
  return (data || []) as MessageRecord[];
}

const SENSITIVE_LOG_KEY_REGEX =
  /password|secret|token|authorization|apikey|api_key|cookie|phone|telefone|email|content|message|messages|cpf|cnpj/i;

export function sanitizeLogDetails(raw: unknown): Record<string, any> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const clean: Record<string, any> = {};
  for (const [key, val] of Object.entries(raw as Record<string, unknown>)) {
    if (SENSITIVE_LOG_KEY_REGEX.test(key)) {
      clean[key] = '[REDACTED_LGPD]';
      continue;
    }
    if (typeof val === 'string') {
      clean[key] = val
        .replace(/AIza[0-9A-Za-z\-_]{20,}/g, '[REDACTED_KEY]')
        .replace(/Bearer\s+[0-9A-Za-z\-_.=:+/]{8,}/gi, 'Bearer [REDACTED]')
        .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[REDACTED_EMAIL]')
        .slice(0, 160);
    } else if (typeof val === 'number' || typeof val === 'boolean' || val === null) {
      clean[key] = val;
    }
  }
  return clean;
}

/**
 * Server-side system log writer (never throws on logging failure; strips PII & secrets for LGPD compliance).
 */
export async function writeSystemLogIfConfigured(entry: Omit<SystemLogRecord, 'id' | 'created_at'>): Promise<void> {
  try {
    const db = getSupabaseAdminClient();
    const safeMsg = String(entry.message || '')
      .replace(/AIza[0-9A-Za-z\-_]{20,}/g, '[REDACTED_KEY]')
      .replace(/Bearer\s+[0-9A-Za-z\-_.=:+/]{8,}/gi, 'Bearer [REDACTED]')
      .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[REDACTED_EMAIL]')
      .slice(0, 300);

    await db.from('system_logs').insert({
      company_id: entry.company_id || null,
      level: entry.level,
      source: entry.source,
      reason_code: entry.reason_code || null,
      message: safeMsg,
      details: sanitizeLogDetails(entry.details),
    });
  } catch {
    // Database not yet configured or unreachable in sandbox; skip silently.
  }
}

// ============================================================================
// FASE 3: CENTRAL NECHLABS ADMIN PANEL & COMPANY WORKSPACE (RLS-ENFORCED)
// ============================================================================

function assertSuperAdminActor(actor: TenantActor | null | undefined): void {
  if (!actor || !actor.userId) {
    throw new TenantAccessError(401, 'UNAUTHENTICATED', 'Autenticação obrigatória.');
  }
  if (actor.globalRole !== 'superadmin_nech') {
    throw new TenantAccessError(403, 'SUPERADMIN_REQUIRED', 'Acesso restrito ao SuperAdmin Nech Flow.');
  }
}

function buildUsageSummaryFromRows(
  rows: any[],
  requestsLimit: number,
  tokensLimit: number
): AiUsageSummary {
  const requestsTotal = rows.length;
  const fallbackCount = rows.filter((r) => Boolean(r.used_fallback)).length;
  const measuredTokens = rows
    .filter((r) => r.measurement_source === 'api_measured')
    .reduce((sum, r) => sum + Number(r.total_tokens || 0), 0);
  const estimatedTokens = rows
    .filter((r) => r.measurement_source !== 'api_measured')
    .reduce((sum, r) => sum + Number(r.total_tokens || 0), 0);
  const totalTokens = measuredTokens + estimatedTokens;
  const estimatedCostUsd = Number(
    rows.reduce((sum, r) => sum + Number(r.estimated_cost_usd || 0), 0).toFixed(6)
  );
  const evalResult = evaluateCompanyUsageLimits({
    aiRequestsCount: requestsTotal,
    totalTokens,
    aiRequestsLimit: requestsLimit,
    tokensLimit,
  });

  return {
    requestsTotal,
    measuredTokens,
    estimatedTokens,
    totalTokens,
    estimatedCostUsd,
    fallbackCount,
    requestsLimit,
    tokensLimit,
    requestsPct: evalResult.requestsPct,
    tokensPct: evalResult.tokensPct,
    alertLevel: evalResult.alertLevel,
    hasMeasuredData: measuredTokens > 0,
  };
}

function buildMetricsFromRows(params: {
  companyMessages: any[];
  companyConvs: any[];
  companyLeads: any[];
  companyHandovers: any[];
  companyUsageRows: any[];
}): AgentMonitoringMetrics {
  const messagesReceived = params.companyMessages.filter((m) => m.sender_type === 'contact').length;
  const aiReplies = params.companyMessages.filter((m) => m.sender_type === 'bot').length;
  const conversationsStarted = params.companyConvs.length;
  const conversationsResolved = params.companyConvs.filter((c) => c.status === 'resolved').length;
  const qualifiedLeads = params.companyLeads.filter(
    (l) => l.temperature === 'QUENTE' || l.temperature === 'PRONTO' || l.status === 'ganho_fechado'
  ).length;
  const humanHandovers = params.companyHandovers.length;
  const attendanceErrors =
    params.companyMessages.filter((m) => Boolean(m.used_fallback)).length +
    params.companyUsageRows.filter((u) => Boolean(u.error_code)).length;

  return {
    messagesReceived,
    aiReplies,
    conversationsStarted,
    conversationsResolved,
    qualifiedLeads,
    humanHandovers,
    attendanceErrors,
  };
}

function getCurrentMonthStartIso(): string {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1, 0, 0, 0)).toISOString();
}

export async function getCentralOverviewForSuperAdmin(
  actor: TenantActor,
  accessToken: string
): Promise<CentralDashboardOverview> {
  assertSuperAdminActor(actor);
  const db = getSupabaseUserClient(accessToken);
  const monthStart = getCurrentMonthStartIso();

  const [
    companiesRes,
    agentsRes,
    leadsRes,
    convsRes,
    membersRes,
    handoversRes,
    logsRes,
    messagesRes,
    usageRes,
    plansRes,
    supportRes,
  ] = await Promise.all([
    db.from('companies').select('*').order('created_at', { ascending: false }),
    db.from('agent_configs').select('id, company_id, agent_name, is_active, ai_model, version'),
    db.from('leads').select('id, company_id, temperature, status'),
    db.from('conversations').select('id, company_id, status'),
    db.from('company_members').select('id, company_id, is_active'),
    db.from('handovers').select('id, company_id, status'),
    db.from('system_logs').select('*').order('created_at', { ascending: false }).limit(20),
    db.from('messages').select('id, company_id, sender_type, used_fallback'),
    db
      .from('ai_usage_events')
      .select('id, company_id, total_tokens, measurement_source, estimated_cost_usd, used_fallback, error_code, created_at')
      .gte('created_at', monthStart),
    db.from('commercial_plans').select('*').order('monthly_price_brl', { ascending: true }),
    db.from('support_requests').select('*').order('created_at', { ascending: false }).limit(50),
  ]);

  if (companiesRes.error) throw companiesRes.error;
  if (agentsRes.error) throw agentsRes.error;
  if (leadsRes.error) throw leadsRes.error;
  if (convsRes.error) throw convsRes.error;
  if (membersRes.error) throw membersRes.error;
  if (handoversRes.error) throw handoversRes.error;

  const companies = (companiesRes.data || []) as CompanyRecord[];
  const agents = agentsRes.data || [];
  const leads = leadsRes.data || [];
  const convs = convsRes.data || [];
  const members = membersRes.data || [];
  const handovers = handoversRes.data || [];
  const messages = messagesRes.error ? [] : messagesRes.data || [];
  const usageRows = usageRes.error ? [] : usageRes.data || [];
  const plans: CommercialPlanRecord[] =
    plansRes.error || !plansRes.data || plansRes.data.length === 0
      ? DEFAULT_COMMERCIAL_PLANS
      : (plansRes.data as any[]).map((p) => ({
          id: p.id,
          display_name: p.display_name,
          description: p.description || '',
          monthly_price_brl: Number(p.monthly_price_brl || 0),
          monthly_ai_requests_limit: Number(p.monthly_ai_requests_limit || 1000),
          monthly_tokens_limit: Number(p.monthly_tokens_limit || 500000),
          max_team_members: Number(p.max_team_members || 3),
          default_trial_days: Number(p.default_trial_days || 14),
          is_active: Boolean(p.is_active),
        }));
  const companyNameMap = new Map<string, string>(companies.map((c) => [c.id, c.name]));
  const supportRequests: SupportRequestRecord[] = (supportRes.error ? [] : supportRes.data || []).map(
    (r: any) => ({
      ...r,
      companyName: companyNameMap.get(r.company_id) || 'Empresa',
    })
  );
  const recentLogs = (logsRes.data || []) as SystemLogRecord[];

  const summaries: CentralCompanySummary[] = companies.map((company) => {
    const companyAgents = agents
      .filter((a: any) => a.company_id === company.id)
      .sort((a: any, b: any) => (b.version || 0) - (a.version || 0));
    const activeAgent = companyAgents.find((a: any) => a.is_active) || companyAgents[0];

    const companyLeads = leads.filter((l: any) => l.company_id === company.id);
    const companyConvs = convs.filter((c: any) => c.company_id === company.id);
    const companyMessages = messages.filter((m: any) => m.company_id === company.id);
    const companyHandovers = handovers.filter((h: any) => h.company_id === company.id);
    const companyUsageRows = usageRows.filter((u: any) => u.company_id === company.id);

    const planDefault = plans.find((p) => p.id === company.plan_tier) || DEFAULT_COMMERCIAL_PLANS[0];
    const reqLimit = Number(company.monthly_ai_requests_limit || planDefault.monthly_ai_requests_limit || 1000);
    const tokLimit = Number(company.monthly_tokens_limit || planDefault.monthly_tokens_limit || 500000);

    const metrics = buildMetricsFromRows({
      companyMessages,
      companyConvs,
      companyLeads,
      companyHandovers,
      companyUsageRows,
    });
    const usage = buildUsageSummaryFromRows(companyUsageRows, reqLimit, tokLimit);

    return {
      ...company,
      onboarding_status: (company.onboarding_status || 'configuring') as OnboardingStatus,
      subscription_status: (company.subscription_status || 'trial') as SubscriptionStatus,
      trial_ends_at: company.trial_ends_at || null,
      monthly_ai_requests_limit: reqLimit,
      monthly_tokens_limit: tokLimit,
      agentActive: Boolean(activeAgent?.is_active && company.status === 'active'),
      agentName: activeAgent?.agent_name || company.name,
      aiModel: activeAgent?.ai_model || 'gemini-4-hydrogen',
      totalLeads: companyLeads.length,
      totalConversations: companyConvs.length,
      totalMembers: members.filter((m: any) => m.company_id === company.id && m.is_active).length,
      metrics,
      usage,
    };
  });

  const pendingHandoversCount =
    handovers.filter((h: any) => h.status === 'pending').length +
    convs.filter((c: any) => c.status === 'waiting_human').length;

  return {
    totals: {
      companiesTotal: companies.length,
      companiesActive: companies.filter((c) => c.status === 'active').length,
      companiesSuspended: companies.filter((c) => c.status !== 'active').length,
      agentsActive: summaries.filter((c) => c.agentActive).length,
      totalLeads: leads.length,
      totalConversations: convs.length,
      pendingHandovers: pendingHandoversCount,
      messagesReceived: summaries.reduce((s, c) => s + c.metrics.messagesReceived, 0),
      aiReplies: summaries.reduce((s, c) => s + c.metrics.aiReplies, 0),
      qualifiedLeads: summaries.reduce((s, c) => s + c.metrics.qualifiedLeads, 0),
      attendanceErrors: summaries.reduce((s, c) => s + c.metrics.attendanceErrors, 0),
      aiRequestsTotal: summaries.reduce((s, c) => s + c.usage.requestsTotal, 0),
      totalTokens: summaries.reduce((s, c) => s + c.usage.totalTokens, 0),
      estimatedCostUsd: Number(summaries.reduce((s, c) => s + c.usage.estimatedCostUsd, 0).toFixed(6)),
      openSupportRequests: supportRequests.filter((r) => r.status !== 'resolved').length,
    },
    companies: summaries,
    recentLogs,
    plans,
    supportRequests,
    isDemonstrationData: false,
  };
}

function normalizeCompanySlug(raw: string): string {
  return raw
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
}

export async function createCompanyWithDefaultAgent(
  actor: TenantActor,
  accessToken: string,
  input: {
    name: string;
    slug?: string;
    niche: string;
    plan_tier?: 'starter' | 'pro' | 'enterprise';
    presetId?: string;
    trial_days?: number;
    vertical?: CompanyVerticalKey;
    enabled_modules?: CompanyModuleKey[] | null;
  }
): Promise<CompanyRecord> {
  assertSuperAdminActor(actor);

  const name = input.name?.trim().slice(0, 120);
  const niche = input.niche?.trim().slice(0, 120);
  const slug = normalizeCompanySlug(input.slug?.trim() || name || '');
  const planTier =
    input.plan_tier === 'pro' || input.plan_tier === 'enterprise' ? input.plan_tier : 'starter';

  if (!name || name.length < 2) {
    throw new TenantAccessError(400, 'INVALID_COMPANY_NAME', 'Nome da empresa é obrigatório (mínimo 2 caracteres).');
  }
  if (!niche || niche.length < 2) {
    throw new TenantAccessError(400, 'INVALID_COMPANY_NICHE', 'Nicho da empresa é obrigatório.');
  }
  if (!slug || slug.length < 2) {
    throw new TenantAccessError(400, 'INVALID_COMPANY_SLUG', 'Slug da empresa inválido.');
  }

  const db = getSupabaseUserClient(accessToken);
  const planRef = DEFAULT_COMMERCIAL_PLANS.find((p) => p.id === planTier) || DEFAULT_COMMERCIAL_PLANS[0];
  const trialDays =
    typeof input.trial_days === 'number' && input.trial_days >= 0 && input.trial_days <= 90
      ? Math.round(input.trial_days)
      : planRef.default_trial_days;
  const trialEndsAt =
    trialDays > 0 ? new Date(Date.now() + trialDays * 24 * 60 * 60 * 1000).toISOString() : null;

  const insertData: Record<string, unknown> = {
    name,
    slug,
    niche,
    status: 'active',
    plan_tier: planTier,
    onboarding_status: 'configuring',
    subscription_status: 'trial',
    trial_ends_at: trialEndsAt,
    monthly_ai_requests_limit: planRef.monthly_ai_requests_limit,
    monthly_tokens_limit: planRef.monthly_tokens_limit,
    created_by: actor.userId,
  };
  if (input.vertical) insertData.vertical = input.vertical;
  if (input.enabled_modules !== undefined) insertData.enabled_modules = input.enabled_modules;

  const { data: company, error: companyErr } = await db
    .from('companies')
    .insert(insertData)
    .select('*')
    .single();

  if (companyErr) {
    if (companyErr.code === '23505') {
      throw new TenantAccessError(409, 'SLUG_CONFLICT', 'Já existe uma empresa cadastrada com este slug.');
    }
    throw companyErr;
  }

  const basePreset = NICHE_PRESETS.find((p) => p.id === input.presetId) || NICHE_PRESETS[0];
  const initialBusinessData: BusinessConfig = {
    ...basePreset,
    id: company.id,
    nomeEmpresa: company.name,
    nicho: company.niche,
  };

  await db.from('agent_configs').insert({
    company_id: company.id,
    agent_name: company.name,
    is_active: true,
    ai_model: 'gemini-4-hydrogen',
    voice_tone: initialBusinessData.tomDeVoz || 'Consultivo, acolhedor, empático e natural.',
    business_data: initialBusinessData,
    updated_by: actor.userId,
  });

  return company as CompanyRecord;
}

export async function createCompanyWithAdminLogin(
  actor: TenantActor,
  accessToken: string,
  rawBody: unknown
): Promise<{
  company: { id: string; [key: string]: unknown };
  admin: { userId: string; email: string; fullName: string };
  provisionalPassword: string;
}> {
  assertSuperAdminActor(actor);

  const validation = validateNewCompanyInput(rawBody);
  if (validation.ok === false) {
    throw new TenantAccessError(400, validation.code, validation.message);
  }

  const input = validation.value;
  const niche = verticals[input.vertical].nome;

  const adminClient = getSupabaseAdminClient();

  const deps = {
    createAuthUser: async ({ email, password, fullName }: { email: string; password: string; fullName: string }) => {
      const { data, error } = await adminClient.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: { full_name: fullName },
      });
      if (error) {
        const message = String(error.message || '');
        if (error.code === 'email_exists' || message.includes('already') || message.includes('exists')) {
          const err = new Error('EMAIL_ALREADY_IN_USE');
          (err as any).code = 'EMAIL_ALREADY_IN_USE';
          throw err;
        }
        throw new TenantAccessError(500, 'AUTH_CREATE_FAILED', 'Falha ao criar usuário de autenticação.');
      }
      return { userId: data.user.id };
    },
    deleteAuthUser: async (userId: string) => {
      // supabase-js devolve { error } em vez de lançar: é preciso conferir.
      const { error } = await adminClient.auth.admin.deleteUser(userId);
      if (error) throw new Error('AUTH_DELETE_FAILED');
    },
    createCompany: async (companyInput: NewCompanyInput) => {
      const created = await createCompanyWithDefaultAgent(actor, accessToken, {
        name: companyInput.name,
        slug: companyInput.slug,
        niche,
        plan_tier: companyInput.plan_tier,
        presetId: companyInput.presetId,
        trial_days: companyInput.trial_days,
        vertical: companyInput.vertical,
        enabled_modules: companyInput.enabled_modules,
      });
      return { ...created };
    },
    deleteCompany: async (companyId: string) => {
      // agent_configs.company_id tem ON DELETE CASCADE (migration 001): apagar a empresa basta.
      const { error } = await adminClient.from('companies').delete().eq('id', companyId);
      if (error) throw new Error('COMPANY_DELETE_FAILED');
    },
    insertProfile: async ({ userId, email, fullName }: { userId: string; email: string; fullName: string }) => {
      const { error } = await adminClient.from('platform_profiles').insert({
        id: userId,
        email,
        full_name: fullName,
        global_role: 'standard_user',
        is_active: true,
      });
      if (error) throw new Error('PROFILE_INSERT_FAILED');
    },
    insertMembership: async ({ companyId, userId }: { companyId: string; userId: string }) => {
      const { error } = await adminClient.from('company_members').insert({
        company_id: companyId,
        user_id: userId,
        role: 'company_admin',
        is_active: true,
      });
      if (error) throw new Error('MEMBERSHIP_INSERT_FAILED');
    },
    generatePassword: generateProvisionalPassword,
    log: (event: { code: string; [key: string]: unknown }) => {
      // Log only IDs and codes, never the password
      void writeSystemLogIfConfigured({
        company_id: null,
        level: 'info',
        source: 'system',
        reason_code: event.code,
        message: `Provisionamento: ${event.code}`,
        details: event,
      });
    },
  };

  try {
    return await provisionCompanyWithAdmin(deps, input);
  } catch (err) {
    // Erros já conhecidos (ex.: e-mail em uso) viram resposta clara, não 500 genérico.
    if (err instanceof ProvisionError) {
      throw new TenantAccessError(err.statusCode, err.code, err.message);
    }
    throw err;
  }
}

export async function updateCompanyAdmin(
  actor: TenantActor,
  accessToken: string,
  companyId: string,
  patch: {
    name?: string;
    niche?: string;
    status?: CompanyStatus;
    plan_tier?: 'starter' | 'pro' | 'enterprise';
    onboarding_status?: OnboardingStatus;
    subscription_status?: SubscriptionStatus;
    trial_ends_at?: string | null;
    monthly_ai_requests_limit?: number;
    monthly_tokens_limit?: number;
    enabled_modules?: unknown;
  }
): Promise<CompanyRecord> {
  assertSuperAdminActor(actor);
  const validCompanyId = assertValidUuid(companyId, 'company_id');
  const db = getSupabaseUserClient(accessToken);

  const updateFields: Record<string, any> = {};
  if (typeof patch.name === 'string' && patch.name.trim().length >= 2) {
    updateFields.name = patch.name.trim().slice(0, 120);
  }
  if (typeof patch.niche === 'string' && patch.niche.trim().length >= 2) {
    updateFields.niche = patch.niche.trim().slice(0, 120);
  }
  if (patch.status && ['active', 'inactive', 'suspended'].includes(patch.status)) {
    updateFields.status = patch.status;
  }
  if (patch.plan_tier && ['starter', 'pro', 'enterprise'].includes(patch.plan_tier)) {
    updateFields.plan_tier = patch.plan_tier;
  }
  if (
    patch.onboarding_status &&
    ['setup_pending', 'configuring', 'live', 'paused'].includes(patch.onboarding_status)
  ) {
    updateFields.onboarding_status = patch.onboarding_status;
  }
  if (
    patch.subscription_status &&
    ['trial', 'active', 'past_due', 'suspended', 'cancelled'].includes(patch.subscription_status)
  ) {
    updateFields.subscription_status = patch.subscription_status;
  }
  if (patch.trial_ends_at === null) {
    updateFields.trial_ends_at = null;
  } else if (typeof patch.trial_ends_at === 'string' && !Number.isNaN(Date.parse(patch.trial_ends_at))) {
    updateFields.trial_ends_at = new Date(patch.trial_ends_at).toISOString();
  }
  if (
    typeof patch.monthly_ai_requests_limit === 'number' &&
    Number.isFinite(patch.monthly_ai_requests_limit) &&
    patch.monthly_ai_requests_limit >= 50
  ) {
    updateFields.monthly_ai_requests_limit = Math.round(patch.monthly_ai_requests_limit);
  }
  if (
    typeof patch.monthly_tokens_limit === 'number' &&
    Number.isFinite(patch.monthly_tokens_limit) &&
    patch.monthly_tokens_limit >= 10000
  ) {
    updateFields.monthly_tokens_limit = Math.round(patch.monthly_tokens_limit);
  }

  if ('enabled_modules' in patch) {
    const modules = validateEnabledModules(patch.enabled_modules);
    if (modules.ok === false) throw new TenantAccessError(400, modules.code, modules.message);
    updateFields.enabled_modules = modules.value;
  }

  if (Object.keys(updateFields).length === 0) {
    throw new TenantAccessError(400, 'EMPTY_UPDATE', 'Nenhum campo válido informado para atualização.');
  }

  const { data, error } = await db
    .from('companies')
    .update(updateFields)
    .eq('id', validCompanyId)
    .select('*')
    .single();

  if (error) throw error;
  return data as CompanyRecord;
}

export async function resetCompanyAdminPasswordAsSuperAdmin(
  actor: TenantActor,
  accessToken: string,
  companyId: string,
  rawBody: unknown
): Promise<{
  admin: { userId: string; email: string; fullName: string };
  provisionalPassword: string;
}> {
  assertSuperAdminActor(actor);
  assertValidUuid(companyId, 'company_id');

  const validation = validateResetInput(rawBody);
  if (validation.ok === false) {
    throw new TenantAccessError(400, validation.code, validation.message);
  }
  const userId = validation.value.userId;

  const adminClient = getSupabaseAdminClient();

  const listCompanyAdmins = async (cid: string) => {
    const { data: membersData, error: membersError } = await adminClient
      .from('company_members')
      .select('user_id')
      .eq('company_id', cid)
      .eq('role', 'company_admin')
      .eq('is_active', true);

    if (membersError) {
      throw new TenantAccessError(500, 'ADMIN_LOOKUP_FAILED', 'Não foi possível consultar os administradores da empresa.');
    }

    const userIds = (membersData || []).map((m: any) => m.user_id);
    if (userIds.length === 0) {
      return [];
    }

    const { data: profilesData, error: profilesError } = await adminClient
      .from('platform_profiles')
      .select('id, email, full_name')
      .in('id', userIds)
      .eq('is_active', true);

    if (profilesError) {
      throw new TenantAccessError(500, 'ADMIN_LOOKUP_FAILED', 'Não foi possível consultar os administradores da empresa.');
    }

    return (profilesData || []).map((p: any) => ({
      userId: p.id,
      email: p.email,
      fullName: p.full_name,
    }));
  };

  const setUserPassword = async (uid: string, password: string) => {
    const { error } = await adminClient.auth.admin.updateUserById(uid, { password });
    if (error) {
      throw new Error('PASSWORD_UPDATE_FAILED');
    }
  };

  const deps = {
    listCompanyAdmins,
    setUserPassword,
    generatePassword: generateProvisionalPassword,
    log: (event: { code: string; [key: string]: unknown }) => {
      void writeSystemLogIfConfigured({
        company_id: null,
        level: 'info',
        source: 'system',
        reason_code: event.code,
        message: `Redefinição de senha: ${event.code}`,
        details: event,
      });
    },
  };

  try {
    return await resetCompanyAdminPassword(deps, { companyId, userId });
  } catch (err) {
    if (err instanceof ResetError) {
      throw new TenantAccessError(err.statusCode, err.code, err.message);
    }
    throw err;
  }
}

/**
 * Lê só companies.enabled_modules da empresa (null = padrão do setor).
 * Usa a sessão da pessoa (RLS) e filtra pelo id da empresa.
 */
export async function getCompanyEnabledModules(
  accessToken: string,
  companyId: string
): Promise<CompanyModuleKey[] | null> {
  const validCompanyId = assertValidUuid(companyId, 'company_id');
  const db = getSupabaseUserClient(accessToken);
  const { data, error } = await db
    .from('companies')
    .select('enabled_modules')
    .eq('id', validCompanyId)
    .maybeSingle();
  if (error) throw error;
  return normalizeEnabledModules((data as { enabled_modules?: unknown } | null)?.enabled_modules);
}

export async function getCompanyWorkspace(
  actor: TenantActor,
  accessToken: string,
  companyId: string
): Promise<CompanyWorkspacePayload> {
  const scope = assertCompanyScope(actor, companyId, [
    'company_admin',
    'company_agent',
    'company_viewer',
  ]);
  const db = getSupabaseUserClient(accessToken);

  const { data: company, error: companyErr } = await db
    .from('companies')
    .select('*')
    .eq('id', scope.companyId)
    .maybeSingle();

  if (companyErr) throw companyErr;
  if (!company) {
    throw new TenantAccessError(404, 'COMPANY_NOT_FOUND', 'Empresa não encontrada ou acesso negado.');
  }

  const [agentConfig, leads, convRes] = await Promise.all([
    getActiveAgentConfigForCompany(actor, accessToken, scope.companyId),
    listLeadsForCompany(actor, accessToken, scope.companyId),
    db.from('conversations').select('id', { count: 'exact', head: true }).eq('company_id', scope.companyId),
  ]);

  let membersCount = 0;
  let webhookConfigSummary: CompanyWorkspacePayload['webhookConfigSummary'] = null;

  if (scope.role === 'superadmin_nech' || scope.role === 'company_admin') {
    const [memRes, whRes] = await Promise.all([
      db
        .from('company_members')
        .select('id', { count: 'exact', head: true })
        .eq('company_id', scope.companyId)
        .eq('is_active', true),
      db
        .from('webhook_configs')
        .select('enabled, url, secret_token_hint, events')
        .eq('company_id', scope.companyId)
        .maybeSingle(),
    ]);
    membersCount = memRes.count || 0;
    if (whRes.data) {
      webhookConfigSummary = {
        enabled: Boolean(whRes.data.enabled),
        url: whRes.data.url || '',
        secretTokenHint: whRes.data.secret_token_hint || null,
        events: whRes.data.events || {
          leadClosed: true,
          leadQualified: true,
          humanHandover: true,
        },
      };
    }
  }

  return {
    company: {
      ...(company as CompanyRecord),
      opening_time: normalizeTimeValue((company as any).opening_time),
      closing_time: normalizeTimeValue((company as any).closing_time),
    },
    role: scope.role,
    agentConfig,
    leads,
    conversationsCount: convRes.count || 0,
    membersCount,
    webhookConfigSummary,
  };
}

export async function saveCompanyLead(
  actor: TenantActor,
  accessToken: string,
  companyId: string,
  lead: Partial<LeadItem> & { nome: string }
): Promise<LeadItem> {
  const scope = assertCompanyScope(actor, companyId, ['company_admin', 'company_agent']);
  const db = getSupabaseUserClient(accessToken);

  const payload = {
    company_id: scope.companyId,
    name: String(lead.nome || 'Cliente em Atendimento').trim().slice(0, 120),
    phone: lead.telefone ? String(lead.telefone).slice(0, 40) : null,
    email: lead.email ? String(lead.email).slice(0, 160) : null,
    product_interest: lead.produtoInteresse ? String(lead.produtoInteresse).slice(0, 200) : null,
    temperature: ['FRIO', 'MORNO', 'QUENTE', 'PRONTO'].includes(String(lead.temperatura))
      ? lead.temperatura
      : 'MORNO',
    intent: String(lead.intencao || 'INFORMAÇÃO').slice(0, 60),
    need: lead.necessidade ? String(lead.necessidade).slice(0, 500) : null,
    budget: lead.orcamento ? String(lead.orcamento).slice(0, 120) : null,
    urgency: lead.urgencia ? String(lead.urgencia).slice(0, 120) : null,
    status: ['em_atendimento', 'ganho_fechado', 'encaminhado_humano', 'recuperacao'].includes(
      String(lead.status)
    )
      ? lead.status
      : 'em_atendimento',
    estimated_value: typeof lead.valorEstimado === 'number' ? lead.valorEstimado : null,
    last_message: lead.ultimaMensagem ? String(lead.ultimaMensagem).slice(0, 500) : null,
    messages_total: typeof lead.mensagensTotal === 'number' ? lead.mensagensTotal : 1,
  };

  const validLeadId = lead.id && UUID_REGEX.test(lead.id) ? lead.id : null;

  const query = validLeadId
    ? db
        .from('leads')
        .update(payload)
        .eq('id', validLeadId)
        .eq('company_id', scope.companyId)
        .select('*')
        .single()
    : db.from('leads').insert(payload).select('*').single();

  const { data: row, error } = await query;
  if (error) throw error;

  return {
    id: row.id,
    nome: row.name,
    telefone: row.phone || undefined,
    email: row.email || undefined,
    produtoInteresse: row.product_interest || undefined,
    temperatura: row.temperature,
    intencao: row.intent,
    necessidade: row.need || undefined,
    orcamento: row.budget || undefined,
    urgencia: row.urgency || undefined,
    status: row.status,
    valorEstimado: row.estimated_value ? Number(row.estimated_value) : undefined,
    dataCriacao: new Date(row.created_at).toLocaleDateString('pt-BR'),
    ultimaMensagem: row.last_message || '',
    mensagensTotal: row.messages_total || 1,
  };
}

export async function listCompanyMembersForAdmin(
  actor: TenantActor,
  accessToken: string,
  companyId: string
): Promise<Array<{ id: string; user_id: string; role: CompanyRole; is_active: boolean; created_at: string }>> {
  const scope = assertCompanyScope(actor, companyId, ['company_admin']);
  const db = getSupabaseUserClient(accessToken);

  const { data, error } = await db
    .from('company_members')
    .select('id, user_id, role, is_active, created_at')
    .eq('company_id', scope.companyId)
    .order('created_at', { ascending: true });

  if (error) throw error;
  return (data || []) as any;
}

// ============================================================================
// F10: EQUIPE DA EMPRESA (papel e ativação; sem exclusão)
// ============================================================================

async function readPlanMaxTeamMembers(db: any, companyId: string): Promise<number | null> {
  const { data: company, error } = await db
    .from('companies')
    .select('plan_tier')
    .eq('id', companyId)
    .maybeSingle();
  if (error || !company) return null;
  const { data: plan } = await db
    .from('commercial_plans')
    .select('max_team_members')
    .eq('id', (company as any).plan_tier)
    .maybeSingle();
  const fromDb = Number((plan as any)?.max_team_members);
  if (Number.isFinite(fromDb) && fromDb >= 1) return Math.round(fromDb);
  const fallback = DEFAULT_COMMERCIAL_PLANS.find((p) => p.id === (company as any).plan_tier);
  return fallback ? fallback.max_team_members : null;
}

export async function listCompanyTeam(
  actor: TenantActor,
  accessToken: string,
  companyId: string
): Promise<TeamListResult> {
  const scope = assertCompanyScope(actor, companyId, ['company_admin']);
  const db = getSupabaseUserClient(accessToken);

  const { data, error } = await db
    .from('company_members')
    .select('id, user_id, role, is_active, created_at')
    .eq('company_id', scope.companyId)
    .order('created_at', { ascending: true });
  if (error) throw error;

  const rows = (data || []) as Array<{ id: string; user_id: string; role: CompanyRole; is_active: boolean; created_at: string }>;

  // Nome e e-mail: lidos só dos usuários que já são membros DESTA empresa.
  const profileById = new Map<string, { full_name: string | null; email: string | null }>();
  if (rows.length > 0) {
    const adminDb = getSupabaseAdminClient();
    const { data: profiles, error: profileError } = await adminDb
      .from('platform_profiles')
      .select('id, full_name, email')
      .in('id', rows.map((r) => r.user_id));
    if (profileError) throw profileError;
    for (const p of (profiles || []) as any[]) {
      profileById.set(p.id, { full_name: p.full_name || null, email: p.email || null });
    }
  }

  const members: TeamMember[] = rows.map((r) => ({
    id: r.id,
    user_id: r.user_id,
    role: r.role,
    is_active: r.is_active,
    created_at: r.created_at,
    full_name: profileById.get(r.user_id)?.full_name ?? null,
    email: profileById.get(r.user_id)?.email ?? null,
    is_self: r.user_id === actor.userId,
  }));

  return {
    members,
    activeCount: members.filter((m) => m.is_active).length,
    maxTeamMembers: await readPlanMaxTeamMembers(db, scope.companyId),
  };
}

export async function updateCompanyMember(
  actor: TenantActor,
  accessToken: string,
  companyId: string,
  memberId: string,
  body: unknown
): Promise<TeamMember> {
  const scope = assertCompanyScope(actor, companyId, ['company_admin']);
  const validMemberId = assertValidUuid(memberId, 'member_id');
  const db = getSupabaseUserClient(accessToken);

  try {
    const patch = validateTeamPatch(body);

    const { data: all, error: listError } = await db
      .from('company_members')
      .select('id, user_id, role, is_active')
      .eq('company_id', scope.companyId);
    if (listError) throw listError;

    const rows = (all || []) as Array<{ id: string; user_id: string; role: string; is_active: boolean }>;
    const target = rows.find((r) => r.id === validMemberId);
    if (!target || !isTeamRole(target.role)) {
      throw new TenantAccessError(404, 'MEMBER_NOT_FOUND', 'Membro não encontrado nesta empresa.');
    }

    assertTeamChangeAllowed({
      actorUserId: actor.userId,
      actorIsSuperadmin: actor.globalRole === 'superadmin_nech',
      target: { id: target.id, user_id: target.user_id, role: target.role, is_active: target.is_active },
      patch,
      activeAdminCount: rows.filter((r) => r.is_active && r.role === 'company_admin').length,
      activeMemberCount: rows.filter((r) => r.is_active).length,
      maxTeamMembers: await readPlanMaxTeamMembers(db, scope.companyId),
    });

    const fields: Record<string, unknown> = {};
    if (patch.role !== undefined) fields.role = patch.role;
    if (patch.is_active !== undefined) fields.is_active = patch.is_active;

    const { data: updated, error: updateError } = await db
      .from('company_members')
      .update(fields)
      .eq('id', validMemberId)
      .eq('company_id', scope.companyId)
      .select('id, user_id, role, is_active, created_at')
      .maybeSingle();
    if (updateError) throw updateError;
    if (!updated) {
      throw new TenantAccessError(404, 'MEMBER_NOT_FOUND', 'Membro não encontrado nesta empresa.');
    }

    // Log só com ids e nomes de campos (sem nome nem e-mail).
    console.log(
      `[team] membro ${validMemberId} da empresa ${scope.companyId} alterado por ${actor.userId}: ${Object.keys(fields).join(', ')}`
    );

    const u = updated as any;
    return {
      id: u.id,
      user_id: u.user_id,
      role: u.role,
      is_active: u.is_active,
      created_at: u.created_at,
      full_name: null,
      email: null,
      is_self: u.user_id === actor.userId,
    };
  } catch (err) {
    if (err instanceof TeamRuleError) {
      throw new TenantAccessError(err.statusCode, err.code, err.message);
    }
    throw err;
  }
}

export async function deleteCompanyLead(
  actor: TenantActor,
  accessToken: string,
  companyId: string,
  leadId: string
): Promise<void> {
  const scope = assertCompanyScope(actor, companyId, ['company_admin']);
  const validLeadId = assertValidUuid(leadId, 'lead_id');
  const db = getSupabaseUserClient(accessToken);

  const { error } = await db
    .from('leads')
    .delete()
    .eq('id', validLeadId)
    .eq('company_id', scope.companyId);

  if (error) throw error;
}

// ============================================================================
// FASE 4: WEBHOOK SERVER-SIDE ENCRYPTION & LGPD DATA PROTECTION
// ============================================================================

export async function getCompanyWebhookConfigSafe(
  actor: TenantActor,
  accessToken: string,
  companyId: string
): Promise<WebhookServerConfigView> {
  const scope = assertCompanyScope(actor, companyId, ['company_admin']);
  const db = getSupabaseUserClient(accessToken);

  const [cfgRes, logsRes] = await Promise.all([
    db
      .from('webhook_configs')
      .select('id, enabled, url, secret_token_hint, events')
      .eq('company_id', scope.companyId)
      .maybeSingle(),
    db
      .from('webhook_logs')
      .select('id, event, target_url, status, status_code, duration_ms, payload_summary, response_snippet, created_at')
      .eq('company_id', scope.companyId)
      .order('created_at', { ascending: false })
      .limit(20),
  ]);

  if (cfgRes.error) throw cfgRes.error;
  if (logsRes.error) throw logsRes.error;

  const logs: WebhookDeliveryLog[] = (logsRes.data || []).map((row: any) => ({
    id: row.id,
    timestamp: new Date(row.created_at).toLocaleTimeString('pt-BR', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    }),
    event: row.event,
    url: row.target_url,
    status: row.status,
    statusCode: row.status_code ?? undefined,
    durationMs: row.duration_ms || 0,
    payloadSummary: row.payload_summary || 'Evento corporativo',
    response: row.response_snippet || undefined,
  }));

  const cfg = cfgRes.data;
  return {
    enabled: Boolean(cfg?.enabled),
    url: cfg?.url || '',
    hasSecretToken: Boolean(cfg?.secret_token_hint),
    secretTokenHint: cfg?.secret_token_hint || null,
    events: cfg?.events || { leadClosed: true, leadQualified: true, humanHandover: true },
    logs,
  };
}

export async function upsertCompanyWebhookConfig(
  actor: TenantActor,
  accessToken: string,
  companyId: string,
  input: {
    enabled: boolean;
    url: string;
    secretToken?: string;
    clearSecretToken?: boolean;
    events: WebhookConfig['events'];
  }
): Promise<WebhookServerConfigView> {
  const scope = assertCompanyScope(actor, companyId, ['company_admin']);
  const db = getSupabaseUserClient(accessToken);

  const { data: existing } = await db
    .from('webhook_configs')
    .select('id, secret_token_encrypted, secret_token_hint')
    .eq('company_id', scope.companyId)
    .maybeSingle();

  let nextEncrypted: string | null = existing?.secret_token_encrypted ?? null;
  let nextHint: string | null = existing?.secret_token_hint ?? null;

  if (input.clearSecretToken) {
    nextEncrypted = null;
    nextHint = null;
  } else if (typeof input.secretToken === 'string' && input.secretToken.trim().length > 0) {
    const tokenClean = input.secretToken.trim();
    if (!/^[\x21-\x7E]{8,256}$/.test(tokenClean)) {
      throw new TenantAccessError(
        400,
        'INVALID_WEBHOOK_TOKEN',
        'Token secreto deve ter entre 8 e 256 caracteres sem espaços.'
      );
    }
    nextEncrypted = encryptSecret(tokenClean);
    nextHint = buildSecretHint(tokenClean);
  }

  const upsertPayload = {
    company_id: scope.companyId,
    enabled: Boolean(input.enabled),
    url: String(input.url || '').trim().slice(0, 500),
    secret_token_encrypted: nextEncrypted,
    secret_token_hint: nextHint,
    events: {
      leadClosed: Boolean(input.events?.leadClosed),
      leadQualified: Boolean(input.events?.leadQualified),
      humanHandover: Boolean(input.events?.humanHandover),
    },
  };

  const { error } = await db
    .from('webhook_configs')
    .upsert(upsertPayload, { onConflict: 'company_id' });

  if (error) throw error;
  return getCompanyWebhookConfigSafe(actor, accessToken, scope.companyId);
}

export async function resolveCompanyWebhookDispatchSecret(
  actor: TenantActor,
  _accessToken: string,
  companyId: string,
  options?: { adminDb?: any }
): Promise<{
  webhookConfigId: string | null;
  enabled: boolean;
  url: string;
  secretToken: string | null;
  events: WebhookConfig['events'];
}> {
  const scope = assertCompanyScope(actor, companyId, ['company_admin', 'company_agent']);
  const adminDb = options?.adminDb || getSupabaseAdminClient();

  if (scope.role !== 'superadmin_nech') {
    const { data: companyRow, error: companyErr } = await adminDb
      .from('companies')
      .select('id, status')
      .eq('id', scope.companyId)
      .maybeSingle();

    if (companyErr) throw companyErr;
    if (!companyRow || companyRow.status !== 'active') {
      throw new TenantAccessError(
        403,
        'COMPANY_INACTIVE',
        'Operação bloqueada: empresa suspensa ou inativa.'
      );
    }
  }

  const { data, error } = await adminDb
    .from('webhook_configs')
    .select('id, enabled, url, secret_token_encrypted, events')
    .eq('company_id', scope.companyId)
    .maybeSingle();

  if (error) {
    void writeSystemLogIfConfigured({
      company_id: scope.companyId,
      level: 'error',
      source: 'webhook',
      reason_code: 'WEBHOOK_CONFIG_READ_FAILED',
      message: 'Erro ao consultar configuração de webhook da empresa no servidor.',
      details: {},
    });
    throw error;
  }

  if (!data) {
    return {
      webhookConfigId: null,
      enabled: false,
      url: '',
      secretToken: null,
      events: { leadClosed: true, leadQualified: true, humanHandover: true },
    };
  }

  let secretToken: string | null = null;
  if (data.secret_token_encrypted) {
    try {
      secretToken = decryptSecret(data.secret_token_encrypted);
    } catch {
      void writeSystemLogIfConfigured({
        company_id: scope.companyId,
        level: 'error',
        source: 'webhook',
        reason_code: 'WEBHOOK_SECRET_DECRYPT_FAILED',
        message: 'Falha ao descriptografar segredo de webhook no servidor.',
        details: {},
      });
      throw new TenantAccessError(
        500,
        'WEBHOOK_SECRET_DECRYPT_FAILED',
        'Não foi possível validar o segredo do webhook no servidor.'
      );
    }
  }

  return {
    webhookConfigId: data.id,
    enabled: Boolean(data.enabled),
    url: data.url || '',
    secretToken,
    events: data.events || { leadClosed: true, leadQualified: true, humanHandover: true },
  };
}

export async function recordCompanyWebhookDelivery(params: {
  companyId: string;
  webhookConfigId: string | null;
  event: string;
  targetUrl: string;
  status: 'success' | 'error';
  statusCode?: number;
  durationMs: number;
  payloadSummary: string;
  responseSnippet?: string;
}): Promise<void> {
  try {
    const db = getSupabaseAdminClient();
    await db.from('webhook_logs').insert({
      company_id: params.companyId,
      webhook_config_id: params.webhookConfigId,
      event: params.event.slice(0, 60),
      target_url: params.targetUrl.slice(0, 300),
      status: params.status,
      status_code: params.statusCode ?? null,
      duration_ms: Math.max(0, Math.round(params.durationMs)),
      payload_summary: params.payloadSummary.slice(0, 120),
      response_snippet: params.responseSnippet ? params.responseSnippet.slice(0, 200) : null,
    });
  } catch {
    // Skip silently if DB not configured
  }
}

export async function getCompanyLgpdPolicy(
  actor: TenantActor,
  accessToken: string,
  companyId: string
): Promise<LgpdRetentionPolicy> {
  const scope = assertCompanyScope(actor, companyId, ['company_admin']);
  const db = getSupabaseUserClient(accessToken);

  const { data, error } = await db
    .from('companies')
    .select('id, lgpd_retention_days')
    .eq('id', scope.companyId)
    .single();

  if (error) throw error;
  return {
    companyId: data.id,
    retentionDays: Number(data.lgpd_retention_days || 365),
  };
}

export async function updateCompanyLgpdPolicy(
  actor: TenantActor,
  accessToken: string,
  companyId: string,
  retentionDays: number
): Promise<LgpdRetentionPolicy> {
  const scope = assertCompanyScope(actor, companyId, ['company_admin']);
  const days = Math.round(Number(retentionDays));
  if (!Number.isFinite(days) || days < 30 || days > 3650) {
    throw new TenantAccessError(
      400,
      'INVALID_RETENTION_DAYS',
      'O período de retenção LGPD deve estar entre 30 e 3650 dias.'
    );
  }

  const db = getSupabaseUserClient(accessToken);
  const { data, error } = await db
    .from('companies')
    .update({ lgpd_retention_days: days })
    .eq('id', scope.companyId)
    .select('id, lgpd_retention_days')
    .single();

  if (error) throw error;
  return {
    companyId: data.id,
    retentionDays: Number(data.lgpd_retention_days),
  };
}

const COMPANY_SETTINGS_COLUMNS =
  'id, name, vertical, display_name, document, responsible_name, opening_time, closing_time, timezone';

function toCompanySettings(row: any): CompanySettings {
  return {
    companyId: row.id,
    name: row.name,
    vertical: row.vertical,
    display_name: row.display_name ?? null,
    document: row.document ?? null,
    responsible_name: row.responsible_name ?? null,
    opening_time: normalizeTimeValue(row.opening_time),
    closing_time: normalizeTimeValue(row.closing_time),
    timezone: row.timezone || 'America/Sao_Paulo',
  };
}

/** Leitura dos dados cadastrais da empresa: qualquer papel ativo da própria empresa (ou superadmin). */
export async function getCompanySettings(
  actor: TenantActor,
  accessToken: string,
  companyId: string
): Promise<CompanySettings> {
  const scope = assertCompanyScope(actor, companyId, ['company_admin', 'company_agent', 'company_viewer']);
  const db = getSupabaseUserClient(accessToken);
  const { data, error } = await db
    .from('companies')
    .select(COMPANY_SETTINGS_COLUMNS)
    .eq('id', scope.companyId)
    .maybeSingle();

  if (error) throw error;
  if (!data) {
    throw new TenantAccessError(404, 'COMPANY_NOT_FOUND', 'Empresa não encontrada ou acesso negado.');
  }
  return toCompanySettings(data);
}

/** Alteração dos dados cadastrais: somente company_admin (superadmin passa pelo guard de escopo). */
export async function updateCompanySettings(
  actor: TenantActor,
  accessToken: string,
  companyId: string,
  body: unknown
): Promise<CompanySettings> {
  const scope = assertCompanyScope(actor, companyId, ['company_admin']);
  const db = getSupabaseUserClient(accessToken);

  const { data: current, error: currentErr } = await db
    .from('companies')
    .select('id, opening_time, closing_time')
    .eq('id', scope.companyId)
    .maybeSingle();
  if (currentErr) throw currentErr;
  if (!current) {
    throw new TenantAccessError(404, 'COMPANY_NOT_FOUND', 'Empresa não encontrada ou acesso negado.');
  }

  const checked = validateCompanySettingsPatch(body, current);
  if (checked.ok === false) {
    throw new TenantAccessError(400, checked.code, checked.message);
  }
  const update: CompanySettingsUpdate = checked.update;

  const { data, error } = await db
    .from('companies')
    .update(update)
    .eq('id', scope.companyId)
    .select(COMPANY_SETTINGS_COLUMNS)
    .single();
  if (error) throw error;

  // Só os NOMES dos campos alterados vão para o log (nunca o documento nem outros valores).
  void writeSystemLogIfConfigured({
    company_id: scope.companyId,
    level: 'info',
    source: 'system',
    reason_code: 'COMPANY_SETTINGS_UPDATED',
    message: 'Dados cadastrais da empresa atualizados.',
    details: { changedFields: Object.keys(update).join(','), actorRole: scope.role },
  });

  return toCompanySettings(data);
}

export async function anonymizeContactForCompany(
  actor: TenantActor,
  accessToken: string,
  companyId: string,
  contactId: string,
  reason = 'Solicitação do titular (LGPD)'
): Promise<{ anonymized: boolean }> {
  const scope = assertCompanyScope(actor, companyId, ['company_admin']);
  const validContactId = assertValidUuid(contactId, 'contact_id');
  const db = getSupabaseUserClient(accessToken);

  const { data, error } = await db.rpc('anonymize_contact_lgpd', {
    p_company_id: scope.companyId,
    p_contact_id: validContactId,
    p_reason: String(reason || 'Solicitação LGPD').slice(0, 200),
  });

  if (error) throw error;
  return { anonymized: Boolean(data) };
}

// ============================================================================
// FASE 5: INBOX, MESSAGE HISTORY, AI/HUMAN TAKEOVER & CRM NOTES (RLS-ENFORCED)
// ============================================================================

export async function listCompanyInboxConversations(
  actor: TenantActor,
  accessToken: string,
  companyId: string,
  filters?: { q?: string; status?: string; period?: 'today' | '7d' | '30d' | 'all' }
): Promise<InboxConversationSummary[]> {
  const scope = assertCompanyScope(actor, companyId, [
    'company_admin',
    'company_agent',
    'company_viewer',
  ]);
  const db = getSupabaseUserClient(accessToken);

  let query = db
    .from('conversations')
    .select(`
      id,
      company_id,
      contact_id,
      channel_type,
      attendance_mode,
      status,
      last_message_at,
      last_message_preview,
      last_sender_type,
      assigned_user_id,
      contacts (
        id,
        name,
        phone,
        email
      ),
      leads (
        id,
        temperature,
        status
      )
    `)
    .eq('company_id', scope.companyId)
    .order('last_message_at', { ascending: false });

  if (filters?.status && ['open', 'waiting_human', 'in_human_care', 'resolved'].includes(filters.status)) {
    query = query.eq('status', filters.status);
  }

  if (filters?.period && filters.period !== 'all') {
    const now = Date.now();
    const days = filters.period === 'today' ? 1 : filters.period === '7d' ? 7 : 30;
    const cutoff = new Date(now - days * 24 * 60 * 60 * 1000).toISOString();
    query = query.gte('last_message_at', cutoff);
  }

  const { data, error } = await query;
  if (error) throw error;

  const searchLower = filters?.q?.trim().toLowerCase() || '';

  return (data || [])
    .map((row: any): InboxConversationSummary => {
      const contact = row.contacts || {};
      const lead = Array.isArray(row.leads) ? row.leads[0] : row.leads;
      return {
        id: row.id,
        company_id: row.company_id,
        contact_id: row.contact_id,
        contactName: contact.name || 'Cliente',
        contactPhone: contact.phone || null,
        contactEmail: contact.email || null,
        channel_type: row.channel_type,
        attendance_mode: row.attendance_mode,
        status: row.status || 'open',
        last_message_at: row.last_message_at,
        last_message_preview: row.last_message_preview || '',
        last_sender_type: row.last_sender_type || 'contact',
        assigned_user_id: row.assigned_user_id || null,
        leadTemperature: lead?.temperature || null,
        leadStatus: lead?.status || null,
        leadId: lead?.id || null,
      };
    })
    .filter((item) => {
      if (!searchLower) return true;
      return (
        item.contactName.toLowerCase().includes(searchLower) ||
        (item.contactPhone || '').toLowerCase().includes(searchLower) ||
        item.last_message_preview.toLowerCase().includes(searchLower)
      );
    });
}

export async function getCompanyInboxConversationDetail(
  actor: TenantActor,
  accessToken: string,
  companyId: string,
  conversationId: string
): Promise<InboxConversationDetail> {
  const scope = assertCompanyScope(actor, companyId, [
    'company_admin',
    'company_agent',
    'company_viewer',
  ]);
  const validConvId = assertValidUuid(conversationId, 'conversation_id');
  const db = getSupabaseUserClient(accessToken);

  const { data: conv, error: convErr } = await db
    .from('conversations')
    .select('*, contacts(*)')
    .eq('company_id', scope.companyId)
    .eq('id', validConvId)
    .maybeSingle();

  if (convErr) throw convErr;
  if (!conv) {
    throw new TenantAccessError(404, 'CONVERSATION_NOT_FOUND', 'Conversa não encontrada nesta empresa.');
  }

  const [messages, leadRes, notesRes] = await Promise.all([
    listMessagesForConversation(actor, accessToken, scope.companyId, validConvId),
    db
      .from('leads')
      .select('*')
      .eq('company_id', scope.companyId)
      .eq('conversation_id', validConvId)
      .order('updated_at', { ascending: false })
      .limit(1)
      .maybeSingle(),
    db
      .from('conversation_crm_notes')
      .select('*')
      .eq('company_id', scope.companyId)
      .eq('conversation_id', validConvId)
      .order('created_at', { ascending: false }),
  ]);

  if (leadRes.error) throw leadRes.error;
  if (notesRes.error) throw notesRes.error;

  const leadRow = leadRes.data;
  const lead: LeadItem | null = leadRow
    ? {
        id: leadRow.id,
        nome: leadRow.name,
        telefone: leadRow.phone || undefined,
        email: leadRow.email || undefined,
        produtoInteresse: leadRow.product_interest || undefined,
        temperatura: leadRow.temperature,
        intencao: leadRow.intent,
        necessidade: leadRow.need || undefined,
        orcamento: leadRow.budget || undefined,
        urgencia: leadRow.urgency || undefined,
        status: leadRow.status,
        valorEstimado: leadRow.estimated_value ? Number(leadRow.estimated_value) : undefined,
        dataCriacao: new Date(leadRow.created_at).toLocaleDateString('pt-BR'),
        ultimaMensagem: leadRow.last_message || '',
        mensagensTotal: leadRow.messages_total || 1,
      }
    : null;

  const contact = (conv.contacts || {
    id: conv.contact_id,
    company_id: scope.companyId,
    name: 'Cliente',
    metadata: {},
    created_at: conv.created_at,
    updated_at: conv.updated_at,
  }) as ContactRecord;

  return {
    conversation: {
      id: conv.id,
      company_id: conv.company_id,
      contact_id: conv.contact_id,
      contactName: contact.name,
      contactPhone: contact.phone || null,
      contactEmail: contact.email || null,
      channel_type: conv.channel_type,
      attendance_mode: conv.attendance_mode,
      status: conv.status || 'open',
      last_message_at: conv.last_message_at,
      last_message_preview: conv.last_message_preview || '',
      last_sender_type: conv.last_sender_type || 'contact',
      assigned_user_id: conv.assigned_user_id || null,
      leadTemperature: lead?.temperatura || null,
      leadStatus: lead?.status || null,
      leadId: lead?.id || null,
    },
    contact,
    messages,
    lead,
    crmNotes: (notesRes.data || []) as ConversationCrmNote[],
  };
}

export async function createCompanyInboxConversation(
  actor: TenantActor,
  accessToken: string,
  companyId: string,
  input: { contactName: string; contactPhone?: string; contactEmail?: string }
): Promise<InboxConversationDetail> {
  const scope = assertCompanyScope(actor, companyId, ['company_admin', 'company_agent']);
  const db = getSupabaseUserClient(accessToken);

  const contactName = String(input.contactName || 'Cliente').trim().slice(0, 120);
  const contactPhone = input.contactPhone ? String(input.contactPhone).trim().slice(0, 40) : null;
  const contactEmail = input.contactEmail ? String(input.contactEmail).trim().slice(0, 160) : null;

  const { data: contact, error: contactErr } = await db
    .from('contacts')
    .insert({
      company_id: scope.companyId,
      name: contactName,
      phone: contactPhone,
      email: contactEmail,
    })
    .select('*')
    .single();

  if (contactErr) throw contactErr;

  const { data: conv, error: convErr } = await db
    .from('conversations')
    .insert({
      company_id: scope.companyId,
      contact_id: contact.id,
      channel_type: 'simulator',
      attendance_mode: 'bot',
      status: 'open',
      last_message_preview: 'Conversa iniciada',
      last_sender_type: 'system',
    })
    .select('*')
    .single();

  if (convErr) throw convErr;

  await db.from('leads').insert({
    company_id: scope.companyId,
    contact_id: contact.id,
    conversation_id: conv.id,
    name: contactName,
    phone: contactPhone,
    email: contactEmail,
    temperature: 'FRIO',
    intent: 'CURIOSIDADE',
    status: 'em_atendimento',
    last_message: 'Conversa iniciada',
    messages_total: 0,
  });

  return getCompanyInboxConversationDetail(actor, accessToken, scope.companyId, conv.id);
}

/**
 * Pure policy evaluator: guarantees AI is strictly paused whenever human takeover is active.
 */
export function evaluateInboxAiPolicy(params: {
  attendanceMode: 'bot' | 'human' | 'closed';
  senderType: 'contact' | 'human_agent';
}): { aiAllowed: boolean; pauseReason: string | null } {
  if (params.senderType !== 'contact') {
    return { aiAllowed: false, pauseReason: 'HUMAN_AGENT_MESSAGE' };
  }
  if (params.attendanceMode === 'human') {
    return { aiAllowed: false, pauseReason: 'AI_PAUSED_HUMAN_CARE' };
  }
  if (params.attendanceMode === 'closed') {
    return { aiAllowed: false, pauseReason: 'CONVERSATION_CLOSED' };
  }
  return { aiAllowed: true, pauseReason: null };
}

export async function insertInboxMessage(
  actor: TenantActor,
  accessToken: string,
  companyId: string,
  conversationId: string,
  params: {
    senderType: 'contact' | 'bot' | 'human_agent' | 'system';
    content: string;
    aiAnalysis?: any;
    aiModelUsed?: string | null;
    usedFallback?: boolean;
    fallbackReason?: string | null;
  }
): Promise<MessageRecord> {
  const scope = assertCompanyScope(actor, companyId, ['company_admin', 'company_agent']);
  const validConvId = assertValidUuid(conversationId, 'conversation_id');
  const db = getSupabaseUserClient(accessToken);

  const cleanContent = String(params.content || '').trim().slice(0, 2000);
  if (!cleanContent) {
    throw new TenantAccessError(400, 'EMPTY_MESSAGE', 'A mensagem não pode estar vazia.');
  }

  const { data: msg, error: msgErr } = await db
    .from('messages')
    .insert({
      company_id: scope.companyId,
      conversation_id: validConvId,
      sender_type: params.senderType,
      sender_user_id: params.senderType === 'human_agent' ? actor.userId : null,
      content: cleanContent,
      ai_analysis: params.aiAnalysis || null,
      ai_model_used: params.aiModelUsed || null,
      used_fallback: Boolean(params.usedFallback),
      fallback_reason: params.fallbackReason || null,
    })
    .select('*')
    .single();

  if (msgErr) throw msgErr;

  await db
    .from('conversations')
    .update({
      last_message_at: msg.created_at,
      last_message_preview: cleanContent.slice(0, 140),
      last_sender_type: params.senderType,
    })
    .eq('company_id', scope.companyId)
    .eq('id', validConvId);

  return msg as MessageRecord;
}

export async function takeoverInboxConversation(
  actor: TenantActor,
  accessToken: string,
  companyId: string,
  conversationId: string,
  reason = 'Atendimento assumido manualmente pela equipe'
): Promise<InboxConversationDetail> {
  const scope = assertCompanyScope(actor, companyId, ['company_admin', 'company_agent']);
  const validConvId = assertValidUuid(conversationId, 'conversation_id');
  const db = getSupabaseUserClient(accessToken);

  const { error: convErr } = await db
    .from('conversations')
    .update({
      attendance_mode: 'human',
      status: 'in_human_care',
      assigned_user_id: actor.userId,
      ai_paused_reason: reason.slice(0, 200),
    })
    .eq('company_id', scope.companyId)
    .eq('id', validConvId);

  if (convErr) throw convErr;

  await Promise.all([
    db.from('conversation_crm_notes').insert({
      company_id: scope.companyId,
      conversation_id: validConvId,
      author_user_id: actor.userId,
      note_type: 'mode_change',
      content: 'Atendimento assumido por humano (IA pausada nesta conversa).',
      metadata: { mode: 'human' },
    }),
    db.from('handovers').insert({
      company_id: scope.companyId,
      conversation_id: validConvId,
      assigned_user_id: actor.userId,
      reason: reason.slice(0, 200),
      status: 'in_progress',
    }),
  ]);

  return getCompanyInboxConversationDetail(actor, accessToken, scope.companyId, validConvId);
}

export async function releaseInboxConversationToAi(
  actor: TenantActor,
  accessToken: string,
  companyId: string,
  conversationId: string
): Promise<InboxConversationDetail> {
  const scope = assertCompanyScope(actor, companyId, ['company_admin', 'company_agent']);
  const validConvId = assertValidUuid(conversationId, 'conversation_id');
  const db = getSupabaseUserClient(accessToken);

  const { error: convErr } = await db
    .from('conversations')
    .update({
      attendance_mode: 'bot',
      status: 'open',
      ai_paused_reason: null,
    })
    .eq('company_id', scope.companyId)
    .eq('id', validConvId);

  if (convErr) throw convErr;

  await Promise.all([
    db
      .from('handovers')
      .update({ status: 'resolved', resolved_at: new Date().toISOString() })
      .eq('company_id', scope.companyId)
      .eq('conversation_id', validConvId)
      .in('status', ['pending', 'in_progress']),
    db.from('conversation_crm_notes').insert({
      company_id: scope.companyId,
      conversation_id: validConvId,
      author_user_id: actor.userId,
      note_type: 'mode_change',
      content: 'Atendimento devolvido para a IA (IA reativada nesta conversa).',
      metadata: { mode: 'bot' },
    }),
  ]);

  return getCompanyInboxConversationDetail(actor, accessToken, scope.companyId, validConvId);
}

export async function resolveInboxConversation(
  actor: TenantActor,
  accessToken: string,
  companyId: string,
  conversationId: string,
  resolutionNote = 'Atendimento concluído pela equipe.'
): Promise<InboxConversationDetail> {
  const scope = assertCompanyScope(actor, companyId, ['company_admin', 'company_agent']);
  const validConvId = assertValidUuid(conversationId, 'conversation_id');
  const db = getSupabaseUserClient(accessToken);
  const now = new Date().toISOString();
  const cleanNote = String(resolutionNote || 'Atendimento concluído pela equipe.').trim().slice(0, 300);

  const { error: convErr } = await db
    .from('conversations')
    .update({
      attendance_mode: 'closed',
      status: 'resolved',
      ai_paused_reason: 'CONVERSATION_RESOLVED',
      last_message_at: now,
      last_sender_type: 'system',
      last_message_preview: cleanNote.slice(0, 140),
    })
    .eq('company_id', scope.companyId)
    .eq('id', validConvId);

  if (convErr) throw convErr;

  await Promise.all([
    db
      .from('handovers')
      .update({ status: 'resolved', resolved_at: now })
      .eq('company_id', scope.companyId)
      .eq('conversation_id', validConvId)
      .in('status', ['pending', 'in_progress']),
    db.from('messages').insert({
      company_id: scope.companyId,
      conversation_id: validConvId,
      sender_type: 'system',
      sender_user_id: actor.userId,
      content: cleanNote,
      used_fallback: false,
    }),
    db.from('conversation_crm_notes').insert({
      company_id: scope.companyId,
      conversation_id: validConvId,
      author_user_id: actor.userId,
      note_type: 'status_change',
      content: `Conversa concluída na Inbox (${cleanNote}).`,
      metadata: { status: 'resolved', attendance_mode: 'closed' },
    }),
  ]);

  return getCompanyInboxConversationDetail(actor, accessToken, scope.companyId, validConvId);
}

export async function addInboxCrmNote(
  actor: TenantActor,
  accessToken: string,
  companyId: string,
  conversationId: string,
  content: string,
  leadId?: string | null
): Promise<ConversationCrmNote> {
  const scope = assertCompanyScope(actor, companyId, ['company_admin', 'company_agent']);
  const validConvId = assertValidUuid(conversationId, 'conversation_id');
  const validLeadId = leadId ? assertValidUuid(leadId, 'lead_id') : null;
  const cleanContent = String(content || '').trim().slice(0, 1000);
  if (!cleanContent) {
    throw new TenantAccessError(400, 'EMPTY_NOTE', 'A observação não pode estar vazia.');
  }

  const db = getSupabaseUserClient(accessToken);
  const { data, error } = await db
    .from('conversation_crm_notes')
    .insert({
      company_id: scope.companyId,
      conversation_id: validConvId,
      lead_id: validLeadId,
      author_user_id: actor.userId,
      note_type: 'note',
      content: cleanContent,
    })
    .select('*')
    .single();

  if (error) throw error;
  return data as ConversationCrmNote;
}

// ============================================================================
// FASE 6: WEB WIDGET CHANNEL (COMPANY ADMIN CONFIG & ISOLATED PUBLIC ENGINE)
// ============================================================================

export async function getCompanyWidgetChannel(
  actor: TenantActor,
  accessToken: string,
  companyId: string
): Promise<WebWidgetChannelView> {
  const scope = assertCompanyScope(actor, companyId, ['company_admin']);
  const db = getSupabaseUserClient(accessToken);

  const [{ data: companyRow, error: compErr }, { data: channelRow, error: chErr }] = await Promise.all([
    db.from('companies').select('id, name').eq('id', scope.companyId).single(),
    db
      .from('channels')
      .select('id, company_id, external_identifier, is_enabled, allowed_origins, config_public, updated_at')
      .eq('company_id', scope.companyId)
      .eq('channel_type', 'web_widget')
      .maybeSingle(),
  ]);

  if (compErr || !companyRow) {
    throw new TenantAccessError(404, 'COMPANY_NOT_FOUND', 'Empresa não encontrada.');
  }
  if (chErr) throw chErr;

  return {
    id: channelRow?.id || '',
    companyId: scope.companyId,
    widgetId: channelRow?.external_identifier || '',
    isEnabled: Boolean(channelRow?.is_enabled),
    allowedOrigins: Array.isArray(channelRow?.allowed_origins) ? channelRow.allowed_origins : [],
    config: validateWidgetAppearanceConfig(channelRow?.config_public, companyRow.name),
    updatedAt: channelRow?.updated_at,
  };
}

export async function upsertCompanyWidgetChannel(
  actor: TenantActor,
  accessToken: string,
  companyId: string,
  payload: {
    isEnabled?: boolean;
    allowedOrigins?: unknown;
    config?: unknown;
    regenerateWidgetId?: boolean;
  }
): Promise<WebWidgetChannelView> {
  const scope = assertCompanyScope(actor, companyId, ['company_admin']);
  const db = getSupabaseUserClient(accessToken);

  const [{ data: companyRow, error: compErr }, { data: existing, error: exErr }] = await Promise.all([
    db.from('companies').select('id, name').eq('id', scope.companyId).single(),
    db
      .from('channels')
      .select('id, external_identifier, is_enabled, allowed_origins, config_public')
      .eq('company_id', scope.companyId)
      .eq('channel_type', 'web_widget')
      .maybeSingle(),
  ]);

  if (compErr || !companyRow) {
    throw new TenantAccessError(404, 'COMPANY_NOT_FOUND', 'Empresa não encontrada.');
  }
  if (exErr) throw exErr;

  let nextAllowedOrigins: string[] = Array.isArray(existing?.allowed_origins)
    ? existing.allowed_origins
    : [];
  if (payload.allowedOrigins !== undefined) {
    try {
      nextAllowedOrigins = normalizeAllowedOrigins(payload.allowedOrigins);
    } catch (err: any) {
      throw new TenantAccessError(400, 'INVALID_WIDGET_ORIGINS', err?.message || 'Domínios inválidos.');
    }
  }

  const nextConfig = validateWidgetAppearanceConfig(
    payload.config !== undefined ? payload.config : existing?.config_public,
    companyRow.name
  );

  const widgetId =
    payload.regenerateWidgetId || !existing?.external_identifier
      ? generatePublicWidgetId('nw_')
      : existing.external_identifier;

  const isEnabled =
    payload.isEnabled !== undefined ? Boolean(payload.isEnabled) : Boolean(existing?.is_enabled);

  if (existing?.id) {
    const { data: updated, error: updErr } = await db
      .from('channels')
      .update({
        external_identifier: widgetId,
        is_enabled: isEnabled,
        allowed_origins: nextAllowedOrigins,
        config_public: nextConfig,
      })
      .eq('id', existing.id)
      .eq('company_id', scope.companyId)
      .select('id, company_id, external_identifier, is_enabled, allowed_origins, config_public, updated_at')
      .single();

    if (updErr) throw updErr;
    return {
      id: updated.id,
      companyId: updated.company_id,
      widgetId: updated.external_identifier,
      isEnabled: updated.is_enabled,
      allowedOrigins: updated.allowed_origins || [],
      config: validateWidgetAppearanceConfig(updated.config_public, companyRow.name),
      updatedAt: updated.updated_at,
    };
  }

  const { data: inserted, error: insErr } = await db
    .from('channels')
    .insert({
      company_id: scope.companyId,
      channel_type: 'web_widget',
      external_identifier: widgetId,
      is_enabled: isEnabled,
      allowed_origins: nextAllowedOrigins,
      config_public: nextConfig,
    })
    .select('id, company_id, external_identifier, is_enabled, allowed_origins, config_public, updated_at')
    .single();

  if (insErr) throw insErr;
  return {
    id: inserted.id,
    companyId: inserted.company_id,
    widgetId: inserted.external_identifier,
    isEnabled: inserted.is_enabled,
    allowedOrigins: inserted.allowed_origins || [],
    config: validateWidgetAppearanceConfig(inserted.config_public, companyRow.name),
    updatedAt: inserted.updated_at,
  };
}

export async function resolveActiveWidgetChannelForPublic(widgetId: string): Promise<{
  channelId: string;
  companyId: string;
  companyName: string;
  widgetId: string;
  allowedOrigins: string[];
  widgetConfig: ReturnType<typeof validateWidgetAppearanceConfig>;
  businessConfig: BusinessConfig;
} | null> {
  const cleanId = sanitizeWidgetText(widgetId, 80);
  if (!cleanId || !/^nw_[a-zA-Z0-9_-]{8,64}$/.test(cleanId)) {
    return null;
  }

  const adminDb = getSupabaseAdminClient();
  const { data: channelRow, error: chErr } = await adminDb
    .from('channels')
    .select('id, company_id, external_identifier, is_enabled, allowed_origins, config_public')
    .eq('channel_type', 'web_widget')
    .eq('external_identifier', cleanId)
    .eq('is_enabled', true)
    .maybeSingle();

  if (chErr || !channelRow) return null;

  const [{ data: companyRow }, { data: agentRow }] = await Promise.all([
    adminDb
      .from('companies')
      .select('id, name, status')
      .eq('id', channelRow.company_id)
      .maybeSingle(),
    adminDb
      .from('agent_configs')
      .select('business_data, is_active')
      .eq('company_id', channelRow.company_id)
      .eq('is_active', true)
      .order('version', { ascending: false })
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);

  if (!companyRow || companyRow.status !== 'active' || !agentRow?.business_data) {
    return null;
  }

  return {
    channelId: channelRow.id,
    companyId: channelRow.company_id,
    companyName: companyRow.name,
    widgetId: channelRow.external_identifier,
    allowedOrigins: Array.isArray(channelRow.allowed_origins) ? channelRow.allowed_origins : [],
    widgetConfig: validateWidgetAppearanceConfig(channelRow.config_public, companyRow.name),
    businessConfig: agentRow.business_data as BusinessConfig,
  };
}

export async function ensureWidgetVisitorConversation(params: {
  companyId: string;
  channelId: string;
  visitorKey: string;
  visitorName?: string;
}): Promise<{
  conversationId: string;
  contactId: string;
  attendanceMode: 'bot' | 'human' | 'closed';
  status: string;
}> {
  const adminDb = getSupabaseAdminClient();
  const validCompanyId = assertValidUuid(params.companyId, 'company_id');
  const validChannelId = assertValidUuid(params.channelId, 'channel_id');
  const safeVisitorKey = sanitizeWidgetText(params.visitorKey, 100);
  if (!safeVisitorKey) {
    throw new TenantAccessError(400, 'INVALID_VISITOR_KEY', 'Identificador de sessão do visitante inválido.');
  }

  // 1. Find or create contact scoped strictly to company_id
  let { data: contactRow } = await adminDb
    .from('contacts')
    .select('id, name')
    .eq('company_id', validCompanyId)
    .eq('external_id', safeVisitorKey)
    .maybeSingle();

  if (!contactRow) {
    const safeName =
      sanitizeWidgetText(params.visitorName, 80, '') ||
      `Visitante do Site #${safeVisitorKey.slice(-4).toUpperCase()}`;

    const { data: createdContact, error: contactErr } = await adminDb
      .from('contacts')
      .insert({
        company_id: validCompanyId,
        name: safeName,
        external_id: safeVisitorKey,
        metadata: { source: 'web_widget' },
      })
      .select('id, name')
      .single();

    if (contactErr || !createdContact) {
      throw contactErr || new Error('Erro ao registrar contato do widget.');
    }
    contactRow = createdContact;
  }

  // 2. Find active conversation for this contact in this company & channel
  let { data: convRow } = await adminDb
    .from('conversations')
    .select('id, attendance_mode, status')
    .eq('company_id', validCompanyId)
    .eq('contact_id', contactRow.id)
    .eq('channel_type', 'web_widget')
    .neq('status', 'resolved')
    .order('last_message_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!convRow) {
    const { data: createdConv, error: convErr } = await adminDb
      .from('conversations')
      .insert({
        company_id: validCompanyId,
        contact_id: contactRow.id,
        channel_id: validChannelId,
        channel_type: 'web_widget',
        attendance_mode: 'bot',
        status: 'open',
        last_message_preview: 'Conversa iniciada via Widget do site',
        last_sender_type: 'system',
        last_message_at: new Date().toISOString(),
      })
      .select('id, attendance_mode, status')
      .single();

    if (convErr || !createdConv) {
      throw convErr || new Error('Erro ao criar conversa do widget.');
    }
    convRow = createdConv;

    await adminDb.from('conversation_crm_notes').insert({
      company_id: validCompanyId,
      conversation_id: convRow.id,
      note_type: 'status_change',
      content: 'Conversa iniciada pelo visitante através do Widget de Site.',
      metadata: { channel: 'web_widget' },
    });
  }

  return {
    conversationId: convRow.id,
    contactId: contactRow.id,
    attendanceMode: convRow.attendance_mode as 'bot' | 'human' | 'closed',
    status: convRow.status || 'open',
  };
}

export async function getWidgetVisibleHistory(params: {
  companyId: string;
  conversationId: string;
}): Promise<{
  attendanceMode: 'bot' | 'human' | 'closed';
  status: string;
  messages: WidgetVisibleMessage[];
} | null> {
  const adminDb = getSupabaseAdminClient();
  const validCompanyId = assertValidUuid(params.companyId, 'company_id');
  const validConvId = assertValidUuid(params.conversationId, 'conversation_id');

  const [{ data: convRow }, { data: msgRows }] = await Promise.all([
    adminDb
      .from('conversations')
      .select('id, attendance_mode, status')
      .eq('company_id', validCompanyId)
      .eq('id', validConvId)
      .maybeSingle(),
    adminDb
      .from('messages')
      .select('id, sender_type, content, created_at')
      .eq('company_id', validCompanyId)
      .eq('conversation_id', validConvId)
      .in('sender_type', ['contact', 'bot', 'human_agent'])
      .order('created_at', { ascending: true })
      .limit(50),
  ]);

  if (!convRow) return null;

  return {
    attendanceMode: convRow.attendance_mode as 'bot' | 'human' | 'closed',
    status: convRow.status || 'open',
    messages: (msgRows || []).map((m: any) => ({
      id: m.id,
      senderType: m.sender_type,
      content: m.content,
      createdAt: m.created_at,
    })),
  };
}

export async function recordWidgetMessageAndLead(
  params: {
    companyId: string;
    conversationId: string;
    contactId?: string;
    senderType: 'contact' | 'bot';
    content: string;
    aiAnalysis?: any;
    aiModelUsed?: string | null;
    usedFallback?: boolean;
    fallbackReason?: string | null;
  },
  options?: { adminDb?: any }
): Promise<void> {
  const adminDb = options?.adminDb || getSupabaseAdminClient();
  const validCompanyId = assertValidUuid(params.companyId, 'company_id');
  const validConvId = assertValidUuid(params.conversationId, 'conversation_id');
  let effectiveContactId = params.contactId ? assertValidUuid(params.contactId, 'contact_id') : undefined;
  const now = new Date().toISOString();
  const cleanContent = sanitizeWidgetText(params.content, 2000);

  await adminDb.from('messages').insert({
    company_id: validCompanyId,
    conversation_id: validConvId,
    sender_type: params.senderType,
    content: cleanContent,
    ai_analysis: params.aiAnalysis || null,
    ai_model_used: params.aiModelUsed || null,
    used_fallback: Boolean(params.usedFallback),
    fallback_reason: params.fallbackReason || null,
  });

  await adminDb
    .from('conversations')
    .update({
      last_message_at: now,
      last_message_preview: cleanContent.slice(0, 140),
      last_sender_type: params.senderType,
    })
    .eq('company_id', validCompanyId)
    .eq('id', validConvId);

  // Sync extracted contact/lead signals into company CRM if provided by AI
  if (params.senderType === 'bot' && params.aiAnalysis && effectiveContactId) {
    const extracted = params.aiAnalysis.extractedLeadData || {};
    const request = parseAppointmentRequest(params.aiAnalysis);
    const cleanName =
      extracted.name && typeof extracted.name === 'string'
        ? sanitizeWidgetText(extracted.name, 80)
        : request?.name || '';
    const rawPhone =
      extracted.phone && typeof extracted.phone === 'string'
        ? sanitizeWidgetText(extracted.phone, 40)
        : '';
    // Mesmo formato usado na tela de clientes, para o telefone repetido ser reconhecido.
    const cleanPhone = rawPhone ? normalizePhone(rawPhone) || rawPhone : request?.phone || '';
    const cleanEmail =
      extracted.email && typeof extracted.email === 'string'
        ? sanitizeWidgetText(extracted.email, 120)
        : '';

    // Grava uma nota para a equipe, sem repetir a mesma (kind + key) na conversa.
    const addTeamNoteOnce = async (
      noteType: 'status_change' | 'lead_update',
      kind: string,
      key: string,
      content: string,
      extraMetadata: Record<string, unknown> = {}
    ): Promise<void> => {
      const { data: notes, error: notesErr } = await adminDb
        .from('conversation_crm_notes')
        .select('metadata')
        .eq('company_id', validCompanyId)
        .eq('conversation_id', validConvId)
        .eq('note_type', noteType);
      if (notesErr) throw notesErr;
      const exists = (notes || []).some((n: any) => n.metadata?.kind === kind && n.metadata?.key === key);
      if (exists) return;
      const { error: insertErr } = await adminDb.from('conversation_crm_notes').insert({
        company_id: validCompanyId,
        conversation_id: validConvId,
        note_type: noteType,
        content,
        metadata: { ...extraMetadata, kind, key, source: 'web_widget' },
      });
      if (insertErr) throw insertErr;
    };

    // O robô NUNCA une fichas pelo telefone digitado: qualquer pessoa pode digitar
    // o número de outra. A conversa continua no contato do próprio visitante.
    const contactUpdates: Record<string, any> = {};
    if (cleanName) contactUpdates.name = cleanName;
    if (cleanEmail) contactUpdates.email = cleanEmail;

    let phoneBelongsToOther = false;
    if (cleanPhone) {
      const candidates = Array.from(new Set([cleanPhone, rawPhone].filter(Boolean)));
      for (const candidate of candidates) {
        const { data: otherContact, error: otherErr } = await adminDb
          .from('contacts')
          .select('id')
          .eq('company_id', validCompanyId)
          .eq('phone', candidate)
          .neq('id', effectiveContactId)
          .limit(1)
          .maybeSingle();
        if (otherErr) throw otherErr;
        if (otherContact?.id) {
          phoneBelongsToOther = true;
          break;
        }
      }
      if (!phoneBelongsToOther) contactUpdates.phone = cleanPhone;
    }

    if (Object.keys(contactUpdates).length > 0) {
      const { error: contactUpdateErr } = await adminDb
        .from('contacts')
        .update(contactUpdates)
        .eq('company_id', validCompanyId)
        .eq('id', effectiveContactId);

      const isUniqueConflict =
        contactUpdateErr &&
        (contactUpdateErr.code === '23505' ||
          String(contactUpdateErr.message || '').includes('uq_contacts_company_phone') ||
          String(contactUpdateErr.message || '').toLowerCase().includes('duplicate key'));

      if (isUniqueConflict && contactUpdates.phone) {
        // Outro cadastro gravou o mesmo telefone ao mesmo tempo: salva o resto.
        phoneBelongsToOther = true;
        delete contactUpdates.phone;
        if (Object.keys(contactUpdates).length > 0) {
          const { error: retryErr } = await adminDb
            .from('contacts')
            .update(contactUpdates)
            .eq('company_id', validCompanyId)
            .eq('id', effectiveContactId);
          if (retryErr) throw retryErr;
        }
      } else if (contactUpdateErr) {
        throw contactUpdateErr;
      }
    }

    if (phoneBelongsToOther) {
      await addTeamNoteOnce(
        'lead_update',
        NOTE_KIND_POSSIBLE_DUPLICATE,
        NOTE_KIND_POSSIBLE_DUPLICATE,
        POSSIBLE_DUPLICATE_NOTE
      );
    }

    if (request) {
      await addTeamNoteOnce(
        'lead_update',
        NOTE_KIND_APPOINTMENT_REQUEST,
        appointmentRequestKey(request),
        appointmentRequestNote(request),
        { service: request.service, preference: request.preference }
      );
    }

    // Pedido de horário ou pedido de atendente: a conversa entra em "Aguardando Humano".
    // O robô continua respondendo até alguém da equipe assumir.
    if (request || params.aiAnalysis.requiresHumanHandover) {
      const { data: convState, error: convStateErr } = await adminDb
        .from('conversations')
        .select('status')
        .eq('company_id', validCompanyId)
        .eq('id', validConvId)
        .maybeSingle();
      if (convStateErr) throw convStateErr;

      if (convState?.status === 'open') {
        const { error: waitingErr } = await adminDb
          .from('conversations')
          .update({ status: 'waiting_human' })
          .eq('company_id', validCompanyId)
          .eq('id', validConvId)
          .eq('status', 'open');
        if (waitingErr) throw waitingErr;

        if (params.aiAnalysis.requiresHumanHandover) {
          await addTeamNoteOnce(
            'status_change',
            NOTE_KIND_HUMAN_REQUESTED,
            `${NOTE_KIND_HUMAN_REQUESTED}:${now}`,
            HUMAN_REQUESTED_NOTE
          );
        }
      }
    }

    if (
      params.aiAnalysis.isWarmSignal ||
      params.aiAnalysis.requiresHumanHandover ||
      Boolean(request) ||
      Boolean(cleanPhone || cleanEmail)
    ) {
      const [{ data: existingLead }, { data: contactData }, { count: msgCount }] = await Promise.all([
        adminDb
          .from('leads')
          .select('id, status')
          .eq('company_id', validCompanyId)
          .eq('conversation_id', validConvId)
          .maybeSingle(),
        adminDb
          .from('contacts')
          .select('name, phone, email')
          .eq('company_id', validCompanyId)
          .eq('id', effectiveContactId)
          .maybeSingle(),
        adminDb
          .from('messages')
          .select('id', { count: 'exact', head: true })
          .eq('company_id', validCompanyId)
          .eq('conversation_id', validConvId),
      ]);

      const nextStatus = params.aiAnalysis.requiresHumanHandover
        ? 'encaminhado_humano'
        : existingLead?.status === 'ganho_fechado'
        ? 'ganho_fechado'
        : 'em_atendimento';

      const leadPayload = {
        company_id: validCompanyId,
        contact_id: effectiveContactId,
        conversation_id: validConvId,
        name: contactData?.name || cleanName || 'Visitante do Site',
        phone: contactData?.phone || cleanPhone || null,
        email: contactData?.email || cleanEmail || null,
        product_interest:
          sanitizeWidgetText(
            extracted.productInterest || request?.service || params.aiAnalysis.recommendedProduct,
            160
          ) || null,
        temperature: params.aiAnalysis.leadScore || 'QUENTE',
        intent: params.aiAnalysis.intent || 'INTENÇÃO DE COMPRA',
        need: sanitizeWidgetText(params.aiAnalysis.customerNeeds, 300) || null,
        status: nextStatus,
        last_message: cleanContent.slice(0, 200),
        messages_total: typeof msgCount === 'number' && msgCount > 0 ? msgCount : 1,
      };

      if (existingLead?.id) {
        await adminDb
          .from('leads')
          .update(leadPayload)
          .eq('company_id', validCompanyId)
          .eq('id', existingLead.id);
      } else {
        await adminDb.from('leads').insert(leadPayload);
      }
    }
  }
}

// ============================================================================
// FASE 7: AI USAGE TELEMETRY, COMMERCIAL PLANS, PAYMENTS & SUPPORT REQUESTS
// ============================================================================

export async function recordAiUsageEventIfConfigured(params: {
  companyId: string;
  conversationId?: string | null;
  channelType: 'simulator' | 'web_widget' | 'inbox' | 'summary' | 'other';
  modelUsed: string | null;
  promptTokens: number;
  candidatesTokens: number;
  totalTokens: number;
  measurementSource: 'api_measured' | 'estimated';
  estimatedCostUsd: number;
  usedFallback: boolean;
  errorCode?: string | null;
}): Promise<void> {
  if (!UUID_REGEX.test(params.companyId || '')) return;
  try {
    const adminDb = getSupabaseAdminClient();
    await adminDb.from('ai_usage_events').insert({
      company_id: params.companyId,
      conversation_id:
        params.conversationId && UUID_REGEX.test(params.conversationId) ? params.conversationId : null,
      channel_type: params.channelType,
      model_used: params.modelUsed || null,
      prompt_tokens: Math.max(0, Math.round(params.promptTokens)),
      candidates_tokens: Math.max(0, Math.round(params.candidatesTokens)),
      total_tokens: Math.max(0, Math.round(params.totalTokens)),
      measurement_source: params.measurementSource,
      estimated_cost_usd: params.estimatedCostUsd,
      used_fallback: Boolean(params.usedFallback),
      error_code: params.errorCode || null,
    });
  } catch {
    // Database not yet configured or unreachable; skip silently without blocking chat.
  }
}

export async function checkCompanyAiLimitBeforeCall(companyId: string): Promise<{
  allowed: boolean;
  code?: string;
  reason?: string;
  alertLevel: 'ok' | 'approaching' | 'limit_reached';
}> {
  if (!UUID_REGEX.test(companyId || '')) {
    return { allowed: true, alertLevel: 'ok' };
  }
  try {
    const adminDb = getSupabaseAdminClient();
    const monthStart = getCurrentMonthStartIso();
    const [{ data: company }, { data: usageRows }] = await Promise.all([
      adminDb
        .from('companies')
        .select('id, status, subscription_status, monthly_ai_requests_limit, monthly_tokens_limit')
        .eq('id', companyId)
        .maybeSingle(),
      adminDb
        .from('ai_usage_events')
        .select('total_tokens')
        .eq('company_id', companyId)
        .gte('created_at', monthStart),
    ]);

    if (!company) {
      return { allowed: false, code: 'COMPANY_NOT_FOUND', reason: 'Empresa não encontrada.', alertLevel: 'limit_reached' };
    }
    if (company.status !== 'active' || company.subscription_status === 'suspended' || company.subscription_status === 'cancelled') {
      return {
        allowed: false,
        code: 'COMPANY_SUSPENDED',
        reason: 'Operação de IA bloqueada: esta empresa está suspensa ou inativa.',
        alertLevel: 'limit_reached',
      };
    }

    const totalTokens = (usageRows || []).reduce((s: number, r: any) => s + Number(r.total_tokens || 0), 0);
    const evalResult = evaluateCompanyUsageLimits({
      aiRequestsCount: (usageRows || []).length,
      totalTokens,
      aiRequestsLimit: Number(company.monthly_ai_requests_limit || 1000),
      tokensLimit: Number(company.monthly_tokens_limit || 500000),
    });

    if (!evalResult.allowed) {
      return {
        allowed: false,
        code: 'COMPANY_USAGE_LIMIT_REACHED',
        reason: evalResult.reason || 'Limite de consumo mensal da empresa atingido.',
        alertLevel: 'limit_reached',
      };
    }
    return { allowed: true, alertLevel: evalResult.alertLevel };
  } catch {
    return { allowed: true, alertLevel: 'ok' };
  }
}

export async function getCompanyDetailedMonitoringForSuperAdmin(
  actor: TenantActor,
  accessToken: string,
  companyId: string
): Promise<CentralCompanyMonitoringDetail> {
  assertSuperAdminActor(actor);
  const validCompanyId = assertValidUuid(companyId, 'company_id');
  const db = getSupabaseUserClient(accessToken);

  const overview = await getCentralOverviewForSuperAdmin(actor, accessToken);
  const company = overview.companies.find((c) => c.id === validCompanyId);
  if (!company) {
    throw new TenantAccessError(404, 'COMPANY_NOT_FOUND', 'Empresa não encontrada.');
  }

  const [paymentsRes, supportRes, logsRes] = await Promise.all([
    db
      .from('payment_records')
      .select('*')
      .eq('company_id', validCompanyId)
      .order('reference_month', { ascending: false }),
    db
      .from('support_requests')
      .select('*')
      .eq('company_id', validCompanyId)
      .order('created_at', { ascending: false }),
    db
      .from('system_logs')
      .select('*')
      .eq('company_id', validCompanyId)
      .order('created_at', { ascending: false })
      .limit(20),
  ]);

  return {
    company,
    membersCount: company.totalMembers,
    paymentRecords: (paymentsRes.error ? [] : paymentsRes.data || []) as PaymentRecord[],
    supportRequests: (supportRes.error ? [] : supportRes.data || []) as SupportRequestRecord[],
    recentLogs: (logsRes.error ? [] : logsRes.data || []) as SystemLogRecord[],
  };
}

export async function listCommercialPlansAdmin(
  actor: TenantActor,
  accessToken: string
): Promise<CommercialPlanRecord[]> {
  assertSuperAdminActor(actor);
  const db = getSupabaseUserClient(accessToken);
  const { data, error } = await db
    .from('commercial_plans')
    .select('*')
    .order('monthly_price_brl', { ascending: true });
  if (error || !data || data.length === 0) return DEFAULT_COMMERCIAL_PLANS;
  return (data as any[]).map((p) => ({
    id: p.id,
    display_name: p.display_name,
    description: p.description || '',
    monthly_price_brl: Number(p.monthly_price_brl || 0),
    monthly_ai_requests_limit: Number(p.monthly_ai_requests_limit || 1000),
    monthly_tokens_limit: Number(p.monthly_tokens_limit || 500000),
    max_team_members: Number(p.max_team_members || 3),
    default_trial_days: Number(p.default_trial_days || 14),
    is_active: Boolean(p.is_active),
  }));
}

export async function updateCommercialPlanAdmin(
  actor: TenantActor,
  accessToken: string,
  planId: string,
  patch: Partial<CommercialPlanRecord>
): Promise<CommercialPlanRecord> {
  assertSuperAdminActor(actor);
  if (!['starter', 'pro', 'enterprise'].includes(planId)) {
    throw new TenantAccessError(400, 'INVALID_PLAN_ID', 'Plano inválido. Use starter, pro ou enterprise.');
  }
  const db = getSupabaseUserClient(accessToken);
  const fields: Record<string, any> = {};
  if (typeof patch.display_name === 'string' && patch.display_name.trim()) {
    fields.display_name = patch.display_name.trim().slice(0, 60);
  }
  if (typeof patch.description === 'string') {
    fields.description = patch.description.trim().slice(0, 240);
  }
  if (typeof patch.monthly_price_brl === 'number' && Number.isFinite(patch.monthly_price_brl) && patch.monthly_price_brl >= 0) {
    fields.monthly_price_brl = Number(patch.monthly_price_brl.toFixed(2));
  }
  if (typeof patch.monthly_ai_requests_limit === 'number' && patch.monthly_ai_requests_limit >= 50) {
    fields.monthly_ai_requests_limit = Math.round(patch.monthly_ai_requests_limit);
  }
  if (typeof patch.monthly_tokens_limit === 'number' && patch.monthly_tokens_limit >= 10000) {
    fields.monthly_tokens_limit = Math.round(patch.monthly_tokens_limit);
  }
  if (typeof patch.max_team_members === 'number' && patch.max_team_members >= 1) {
    fields.max_team_members = Math.round(patch.max_team_members);
  }
  if (typeof patch.default_trial_days === 'number' && patch.default_trial_days >= 0 && patch.default_trial_days <= 90) {
    fields.default_trial_days = Math.round(patch.default_trial_days);
  }
  if (typeof patch.is_active === 'boolean') {
    fields.is_active = patch.is_active;
  }

  const { data, error } = await db
    .from('commercial_plans')
    .update(fields)
    .eq('id', planId)
    .select('*')
    .single();
  if (error) throw error;
  return {
    ...data,
    monthly_price_brl: Number(data.monthly_price_brl || 0),
  } as CommercialPlanRecord;
}

/**
 * Módulos cobrados à parte e o preço mensal de cada um (só SuperAdmin).
 * Se a tabela ainda não existir (migration 029 não rodada), devolve o ponto de partida.
 */
export async function listModulePricesAdmin(
  actor: TenantActor,
  accessToken: string
): Promise<ModulePrice[]> {
  assertSuperAdminActor(actor);
  const db = getSupabaseUserClient(accessToken);
  const { data, error } = await db.from('module_prices').select('module_key, is_extra, monthly_price_brl');
  if (error || !data) return defaultModulePrices();
  return normalizeModulePriceRows(data);
}

export async function updateModulePriceAdmin(
  actor: TenantActor,
  accessToken: string,
  moduleKey: string,
  patch: unknown
): Promise<ModulePrice> {
  assertSuperAdminActor(actor);
  const checked = validateModulePricePatch(moduleKey, patch);
  if (checked.ok === false) {
    throw new TenantAccessError(400, checked.code, checked.message);
  }
  const db = getSupabaseUserClient(accessToken);
  const { data, error } = await db
    .from('module_prices')
    .update(checked.fields)
    .eq('module_key', checked.moduleKey)
    .select('module_key, is_extra, monthly_price_brl')
    .single();
  if (error) throw error;
  const [normalized] = normalizeModulePriceRows([data]).filter((row) => row.module_key === checked.moduleKey);
  return normalized;
}

export async function createCompanyPaymentRecordAdmin(
  actor: TenantActor,
  accessToken: string,
  companyId: string,
  input: {
    reference_month: string;
    amount_brl: number;
    status?: 'pending' | 'paid' | 'overdue' | 'waived';
    payment_method_note?: string;
    notes?: string;
  }
): Promise<PaymentRecord> {
  assertSuperAdminActor(actor);
  const validCompanyId = assertValidUuid(companyId, 'company_id');
  const month = String(input.reference_month || '').trim();
  if (!/^\d{4}-\d{2}$/.test(month)) {
    throw new TenantAccessError(400, 'INVALID_MONTH', 'Informe o mês de referência no formato AAAA-MM.');
  }
  const amount = Number(input.amount_brl);
  if (!Number.isFinite(amount) || amount < 0) {
    throw new TenantAccessError(400, 'INVALID_AMOUNT', 'Valor em R$ inválido.');
  }
  const status = ['pending', 'paid', 'overdue', 'waived'].includes(String(input.status))
    ? (input.status as PaymentRecord['status'])
    : 'pending';

  const db = getSupabaseUserClient(accessToken);
  const { data, error } = await db
    .from('payment_records')
    .insert({
      company_id: validCompanyId,
      reference_month: month,
      amount_brl: Number(amount.toFixed(2)),
      status,
      payment_method_note: sanitizeTelemetryMessage(input.payment_method_note || 'Registro manual Nech Flow').slice(0, 120),
      paid_at: status === 'paid' ? new Date().toISOString() : null,
      notes: sanitizeTelemetryMessage(input.notes || '').slice(0, 400),
      recorded_by: actor.userId,
    })
    .select('*')
    .single();

  if (error) throw error;
  return { ...data, amount_brl: Number(data.amount_brl || 0) } as PaymentRecord;
}

export async function updatePaymentRecordAdmin(
  actor: TenantActor,
  accessToken: string,
  paymentId: string,
  patch: { status?: 'pending' | 'paid' | 'overdue' | 'waived'; notes?: string }
): Promise<PaymentRecord> {
  assertSuperAdminActor(actor);
  const validPaymentId = assertValidUuid(paymentId, 'payment_id');
  const fields: Record<string, any> = {};
  if (patch.status && ['pending', 'paid', 'overdue', 'waived'].includes(patch.status)) {
    fields.status = patch.status;
    fields.paid_at = patch.status === 'paid' ? new Date().toISOString() : null;
  }
  if (typeof patch.notes === 'string') {
    fields.notes = sanitizeTelemetryMessage(patch.notes).slice(0, 400);
  }
  const db = getSupabaseUserClient(accessToken);
  const { data, error } = await db
    .from('payment_records')
    .update(fields)
    .eq('id', validPaymentId)
    .select('*')
    .single();
  if (error) throw error;
  return { ...data, amount_brl: Number(data.amount_brl || 0) } as PaymentRecord;
}

export async function listSupportRequestsAdmin(
  actor: TenantActor,
  accessToken: string
): Promise<SupportRequestRecord[]> {
  assertSuperAdminActor(actor);
  const db = getSupabaseUserClient(accessToken);
  const [{ data: reqs, error }, { data: comps }] = await Promise.all([
    db.from('support_requests').select('*').order('created_at', { ascending: false }).limit(100),
    db.from('companies').select('id, name'),
  ]);
  if (error) throw error;
  const nameMap = new Map<string, string>((comps || []).map((c: any) => [c.id, c.name]));
  return (reqs || []).map((r: any) => ({
    ...r,
    companyName: nameMap.get(r.company_id) || 'Empresa',
  })) as SupportRequestRecord[];
}

export async function updateSupportRequestAdmin(
  actor: TenantActor,
  accessToken: string,
  requestId: string,
  patch: { status?: 'open' | 'in_progress' | 'resolved'; admin_response?: string }
): Promise<SupportRequestRecord> {
  assertSuperAdminActor(actor);
  const validReqId = assertValidUuid(requestId, 'support_request_id');
  const fields: Record<string, any> = {};
  if (patch.status && ['open', 'in_progress', 'resolved'].includes(patch.status)) {
    fields.status = patch.status;
  }
  if (typeof patch.admin_response === 'string') {
    fields.admin_response = sanitizeTelemetryMessage(patch.admin_response).slice(0, 1000);
  }
  const db = getSupabaseUserClient(accessToken);
  const { data, error } = await db
    .from('support_requests')
    .update(fields)
    .eq('id', validReqId)
    .select('*')
    .single();
  if (error) throw error;
  return data as SupportRequestRecord;
}

export async function getCompanyIndicators(
  actor: TenantActor,
  accessToken: string,
  companyId: string
): Promise<CompanyIndicatorsPayload> {
  const scope = assertCompanyScope(actor, companyId, [
    'company_admin',
    'company_agent',
    'company_viewer',
  ]);
  const db = getSupabaseUserClient(accessToken);
  const monthStart = getCurrentMonthStartIso();

  const [companyRes, leadsRes, convsRes, messagesRes, handoversRes, usageRes, plansRes, supportRes] =
    await Promise.all([
      db.from('companies').select('*').eq('id', scope.companyId).single(),
      db.from('leads').select('id, temperature, status').eq('company_id', scope.companyId),
      db.from('conversations').select('id, status').eq('company_id', scope.companyId),
      db.from('messages').select('id, sender_type, used_fallback').eq('company_id', scope.companyId),
      db.from('handovers').select('id, status').eq('company_id', scope.companyId),
      db
        .from('ai_usage_events')
        .select('id, total_tokens, measurement_source, estimated_cost_usd, used_fallback, error_code')
        .eq('company_id', scope.companyId)
        .gte('created_at', monthStart),
      db.from('commercial_plans').select('*'),
      db
        .from('support_requests')
        .select('*')
        .eq('company_id', scope.companyId)
        .order('created_at', { ascending: false })
        .limit(20),
    ]);

  if (companyRes.error || !companyRes.data) {
    throw new TenantAccessError(404, 'COMPANY_NOT_FOUND', 'Empresa não encontrada ou acesso negado.');
  }

  const company = companyRes.data as CompanyRecord;
  const plans: CommercialPlanRecord[] =
    plansRes.error || !plansRes.data || plansRes.data.length === 0
      ? DEFAULT_COMMERCIAL_PLANS
      : (plansRes.data as any[]).map((p) => ({
          ...p,
          monthly_price_brl: Number(p.monthly_price_brl || 0),
        }));
  const matchedPlan = plans.find((p) => p.id === company.plan_tier) || DEFAULT_COMMERCIAL_PLANS[0];

  const reqLimit = Number(company.monthly_ai_requests_limit || matchedPlan.monthly_ai_requests_limit || 1000);
  const tokLimit = Number(company.monthly_tokens_limit || matchedPlan.monthly_tokens_limit || 500000);
  const usageRows = usageRes.error ? [] : usageRes.data || [];

  const metrics = buildMetricsFromRows({
    companyMessages: messagesRes.error ? [] : messagesRes.data || [],
    companyConvs: convsRes.error ? [] : convsRes.data || [],
    companyLeads: leadsRes.error ? [] : leadsRes.data || [],
    companyHandovers: handoversRes.error ? [] : handoversRes.data || [],
    companyUsageRows: usageRows,
  });
  const usage = buildUsageSummaryFromRows(usageRows, reqLimit, tokLimit);

  let paymentRecords: PaymentRecord[] | undefined = undefined;
  if (scope.role === 'company_admin' || scope.role === 'superadmin_nech') {
    const payRes = await db
      .from('payment_records')
      .select('*')
      .eq('company_id', scope.companyId)
      .order('reference_month', { ascending: false })
      .limit(12);
    if (!payRes.error && payRes.data) {
      paymentRecords = (payRes.data as any[]).map((p) => ({
        ...p,
        amount_brl: Number(p.amount_brl || 0),
      }));
    }
  }

  return {
    companyId: company.id,
    companyName: company.name,
    dataOrigin: 'supabase_postgres',
    metrics,
    usage,
    plan: matchedPlan,
    commercial: {
      onboardingStatus: (company.onboarding_status || 'configuring') as OnboardingStatus,
      subscriptionStatus: (company.subscription_status || 'trial') as SubscriptionStatus,
      trialEndsAt: company.trial_ends_at || null,
      monthlyAiRequestsLimit: reqLimit,
      monthlyTokensLimit: tokLimit,
    },
    supportRequests: (supportRes.error ? [] : supportRes.data || []) as SupportRequestRecord[],
    paymentRecords,
  };
}

export async function createCompanySupportRequest(
  actor: TenantActor,
  accessToken: string,
  companyId: string,
  input: {
    subject: string;
    category?: SupportRequestRecord['category'];
    message: string;
    priority?: SupportRequestRecord['priority'];
  }
): Promise<SupportRequestRecord> {
  const scope = assertCompanyScope(actor, companyId, ['company_admin', 'company_agent']);
  const subject = sanitizeTelemetryMessage(input.subject || '').slice(0, 120);
  const message = sanitizeTelemetryMessage(input.message || '').slice(0, 1000);
  if (subject.length < 3 || message.length < 5) {
    throw new TenantAccessError(
      400,
      'INVALID_SUPPORT_REQUEST',
      'Informe um assunto (mínimo 3 caracteres) e descreva sua solicitação.'
    );
  }
  const category = ['duvida', 'configuracao', 'erro_tecnico', 'ajuste_comercial'].includes(
    String(input.category)
  )
    ? (input.category as SupportRequestRecord['category'])
    : 'duvida';
  const priority = input.priority === 'alta' ? 'alta' : 'normal';

  const db = getSupabaseUserClient(accessToken);
  const { data, error } = await db
    .from('support_requests')
    .insert({
      company_id: scope.companyId,
      requested_by: actor.userId,
      subject,
      category,
      message,
      priority,
      status: 'open',
    })
    .select('*')
    .single();
  if (error) throw error;
  return data as SupportRequestRecord;
}







// ============================================================================
// F2: CLIENTES (paciente, tutor, cliente) sobre public.contacts — RLS-ENFORCED
// ============================================================================
// Leitura: company_admin, company_agent e company_viewer.
// Escrita: company_admin e company_agent (viewer recebe 403).
// Nome, telefone, CPF e observações NUNCA vão para system_logs.

const CUSTOMER_SUMMARY_COLUMNS =
  'id, name, phone, email, birth_date, status, tags, metadata, created_at, updated_at';
const CUSTOMER_FULL_COLUMNS = `${CUSTOMER_SUMMARY_COLUMNS}, document, notes`;

function isAnonymizedMetadata(metadata: unknown): boolean {
  return (
    typeof metadata === 'object' &&
    metadata !== null &&
    (metadata as Record<string, unknown>).anonymized === true
  );
}

function toCustomerSummary(row: any): CustomerSummary {
  return {
    id: row.id,
    name: row.name,
    phone: row.phone ?? null,
    email: row.email ?? null,
    birth_date: row.birth_date ?? null,
    status: row.status === 'archived' ? 'archived' : 'active',
    tags: Array.isArray(row.tags) ? row.tags : [],
    anonymized: isAnonymizedMetadata(row.metadata),
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

function toCustomer(row: any): Customer {
  return {
    ...toCustomerSummary(row),
    document: row.document ?? null,
    notes: row.notes ?? null,
  };
}

/** Erro 23505 do Postgres (violação de índice único) vira 409 com mensagem clara. */
function throwCustomerWriteError(error: any): never {
  if (error?.code === '23505') {
    throw new TenantAccessError(
      409,
      'CUSTOMER_PHONE_CONFLICT',
      'Já existe um cadastro com este telefone nesta empresa.'
    );
  }
  throw error;
}

export async function listCustomers(
  actor: TenantActor,
  accessToken: string,
  companyId: string,
  rawQuery?: Record<string, unknown>
): Promise<CustomerListResult> {
  const scope = assertCompanyScope(actor, companyId, ['company_admin', 'company_agent', 'company_viewer']);
  const query = parseCustomerListQuery(rawQuery);
  const db = getSupabaseUserClient(accessToken);

  let request = db
    .from('contacts')
    .select(CUSTOMER_SUMMARY_COLUMNS, { count: 'exact' })
    .eq('company_id', scope.companyId);

  if (query.status !== 'all') request = request.eq('status', query.status);

  const searchFilter = buildCustomerSearchFilter(query.q);
  if (searchFilter) request = request.or(searchFilter);

  const from = (query.page - 1) * query.pageSize;
  const { data, error, count } = await request
    .order('name', { ascending: true })
    .order('id', { ascending: true })
    .range(from, from + query.pageSize - 1);

  if (error) throw error;
  return {
    items: (data || []).map(toCustomerSummary),
    page: query.page,
    pageSize: query.pageSize,
    total: count ?? 0,
  };
}

export async function getCustomer(
  actor: TenantActor,
  accessToken: string,
  companyId: string,
  customerId: string
): Promise<Customer> {
  const scope = assertCompanyScope(actor, companyId, ['company_admin', 'company_agent', 'company_viewer']);
  const validCustomerId = assertValidUuid(customerId, 'customer_id');
  const db = getSupabaseUserClient(accessToken);

  const { data, error } = await db
    .from('contacts')
    .select(CUSTOMER_FULL_COLUMNS)
    .eq('company_id', scope.companyId)
    .eq('id', validCustomerId)
    .maybeSingle();

  if (error) throw error;
  if (!data) {
    throw new TenantAccessError(404, 'CUSTOMER_NOT_FOUND', 'Cadastro não encontrado ou acesso negado.');
  }
  return toCustomer(data);
}

export async function createCustomer(
  actor: TenantActor,
  accessToken: string,
  companyId: string,
  body: unknown
): Promise<Customer> {
  const scope = assertCompanyScope(actor, companyId, ['company_admin', 'company_agent']);

  const checked = validateCustomerCreate(body);
  if (checked.ok === false) {
    throw new TenantAccessError(400, checked.code, checked.message);
  }

  const db = getSupabaseUserClient(accessToken);
  const { data, error } = await db
    .from('contacts')
    .insert({ ...checked.update, company_id: scope.companyId })
    .select(CUSTOMER_FULL_COLUMNS)
    .single();
  if (error) throwCustomerWriteError(error);

  // Só os NOMES dos campos preenchidos vão para o log, nunca os valores.
  void writeSystemLogIfConfigured({
    company_id: scope.companyId,
    level: 'info',
    source: 'system',
    reason_code: 'CUSTOMER_CREATED',
    message: 'Cadastro de cliente criado.',
    details: {
      customerId: data.id,
      filledFields: Object.keys(checked.update).join(','),
      actorRole: scope.role,
    },
  });

  return toCustomer(data);
}

export async function updateCustomer(
  actor: TenantActor,
  accessToken: string,
  companyId: string,
  customerId: string,
  body: unknown
): Promise<Customer> {
  const scope = assertCompanyScope(actor, companyId, ['company_admin', 'company_agent']);
  const validCustomerId = assertValidUuid(customerId, 'customer_id');

  const checked = validateCustomerPatch(body);
  if (checked.ok === false) {
    throw new TenantAccessError(400, checked.code, checked.message);
  }
  const update = checked.update;

  const db = getSupabaseUserClient(accessToken);
  const { data: current, error: currentErr } = await db
    .from('contacts')
    .select('id, metadata')
    .eq('company_id', scope.companyId)
    .eq('id', validCustomerId)
    .maybeSingle();
  if (currentErr) throw currentErr;
  if (!current) {
    throw new TenantAccessError(404, 'CUSTOMER_NOT_FOUND', 'Cadastro não encontrado ou acesso negado.');
  }
  if (isAnonymizedMetadata(current.metadata)) {
    throw new TenantAccessError(
      409,
      'CUSTOMER_ANONYMIZED',
      'Este cadastro foi anonimizado por pedido LGPD e não pode mais ser alterado.'
    );
  }

  const { data, error } = await db
    .from('contacts')
    .update(update)
    .eq('company_id', scope.companyId)
    .eq('id', validCustomerId)
    .select(CUSTOMER_FULL_COLUMNS)
    .single();
  if (error) throwCustomerWriteError(error);

  const changedFields = Object.keys(update);
  const statusChanged = 'status' in update;
  void writeSystemLogIfConfigured({
    company_id: scope.companyId,
    level: 'info',
    source: 'system',
    reason_code: statusChanged && changedFields.length === 1
      ? update.status === 'archived' ? 'CUSTOMER_ARCHIVED' : 'CUSTOMER_REACTIVATED'
      : 'CUSTOMER_UPDATED',
    message: 'Cadastro de cliente atualizado.',
    details: {
      customerId: validCustomerId,
      changedFields: changedFields.join(','),
      actorRole: scope.role,
    },
  });

  return toCustomer(data);
}


// ============================================================================
// F3: AGENDA (consultas, sessões, agendamentos) — RLS-ENFORCED
// ============================================================================
// Leitura: company_admin, company_agent e company_viewer.
// Escrita: company_admin e company_agent (viewer recebe 403).
// Não há exclusão: o agendamento é cancelado pelo status.
// Nome, telefone e observações NUNCA vão para system_logs.

const APPOINTMENT_COLUMNS =
  'id, contact_id, professional_name, service, starts_at, ends_at, status, notes, confirmation_sent_at, created_at, updated_at';

function toAppointment(row: any, customer: AppointmentCustomer | null): Appointment {
  return {
    id: row.id,
    contact_id: row.contact_id,
    customer,
    professional_name: row.professional_name ?? null,
    service: row.service ?? null,
    starts_at: row.starts_at,
    ends_at: row.ends_at,
    status: row.status,
    notes: row.notes ?? null,
    confirmation_sent_at: row.confirmation_sent_at ?? null,
    all_day: row.all_day === true,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

/** Busca nome e telefone dos clientes dos agendamentos, sempre presa à empresa. */
async function loadAppointmentCustomers(
  db: ReturnType<typeof getSupabaseUserClient>,
  companyId: string,
  contactIds: string[]
): Promise<Map<string, AppointmentCustomer>> {
  const map = new Map<string, AppointmentCustomer>();
  const unique = [...new Set(contactIds)];
  if (unique.length === 0) return map;
  const { data, error } = await db
    .from('contacts')
    .select('id, name, phone, metadata')
    .eq('company_id', companyId)
    .in('id', unique);
  if (error) throw error;
  for (const row of data || []) {
    map.set(row.id, {
      id: row.id,
      name: row.name,
      phone: row.phone ?? null,
      anonymized: isAnonymizedMetadata(row.metadata),
    });
  }
  return map;
}

/** Erros do banco que o usuário precisa entender: cliente fora da empresa e horário inválido. */
function throwAppointmentWriteError(error: any): never {
  if (error?.code === '23503') {
    throw new TenantAccessError(404, 'CUSTOMER_NOT_FOUND', 'Cliente não encontrado nesta empresa.');
  }
  if (error?.code === '23514') {
    throw new TenantAccessError(400, 'INVALID_APPOINTMENT', 'Os dados do agendamento não passaram na validação do banco.');
  }
  throw error;
}

export async function listAppointments(
  actor: TenantActor,
  accessToken: string,
  companyId: string,
  rawQuery?: Record<string, unknown>
): Promise<AppointmentListResult> {
  const scope = assertCompanyScope(actor, companyId, ['company_admin', 'company_agent', 'company_viewer']);
  const parsed = parseAppointmentListQuery(rawQuery);
  if (parsed.ok === false) {
    throw new TenantAccessError(400, parsed.code, parsed.message);
  }
  const query = parsed.query;
  const db = getSupabaseUserClient(accessToken);

  let request = db
    .from('appointments')
    .select(APPOINTMENT_COLUMNS)
    .eq('company_id', scope.companyId)
    .gte('starts_at', query.from)
    .lt('starts_at', query.to);

  if (query.status !== 'all') request = request.eq('status', query.status);
  if (query.contactId) request = request.eq('contact_id', query.contactId);

  // Pede uma linha a mais que o limite para saber se o resultado foi cortado.
  const { data, error } = await request
    .order('starts_at', { ascending: true })
    .order('id', { ascending: true })
    .limit(APPOINTMENT_LIMITS.listMax + 1);
  if (error) throw error;

  const rows = data || [];
  const truncated = rows.length > APPOINTMENT_LIMITS.listMax;
  const page = truncated ? rows.slice(0, APPOINTMENT_LIMITS.listMax) : rows;
  const customers = await loadAppointmentCustomers(
    db,
    scope.companyId,
    page.map((r: any) => r.contact_id)
  );

  return {
    items: page.map((r: any) => toAppointment(r, customers.get(r.contact_id) ?? null)),
    from: query.from,
    to: query.to,
    truncated,
  };
}

export async function getAppointment(
  actor: TenantActor,
  accessToken: string,
  companyId: string,
  appointmentId: string
): Promise<Appointment> {
  const scope = assertCompanyScope(actor, companyId, ['company_admin', 'company_agent', 'company_viewer']);
  const validId = assertValidUuid(appointmentId, 'appointment_id');
  const db = getSupabaseUserClient(accessToken);

  const { data, error } = await db
    .from('appointments')
    .select(APPOINTMENT_COLUMNS)
    .eq('company_id', scope.companyId)
    .eq('id', validId)
    .maybeSingle();
  if (error) throw error;
  if (!data) {
    throw new TenantAccessError(404, 'APPOINTMENT_NOT_FOUND', 'Agendamento não encontrado ou acesso negado.');
  }
  const customers = await loadAppointmentCustomers(db, scope.companyId, [data.contact_id]);
  return toAppointment(data, customers.get(data.contact_id) ?? null);
}

export async function listAppointmentRequests(
  actor: TenantActor,
  accessToken: string,
  companyId: string
): Promise<{ items: PendingAppointmentRequest[] }> {
  const scope = assertCompanyScope(actor, companyId, ['company_admin', 'company_agent', 'company_viewer']);
  const db = getSupabaseUserClient(accessToken);

  const { data: noteRows, error: notesErr } = await db
    .from('conversation_crm_notes')
    .select('id, conversation_id, content, metadata, created_at')
    .eq('company_id', scope.companyId)
    .eq('note_type', 'lead_update')
    .eq('metadata->>kind', NOTE_KIND_APPOINTMENT_REQUEST)
    .order('created_at', { ascending: false })
    .limit(200);
  if (notesErr) throw notesErr;
  const notes = noteRows || [];
  if (notes.length === 0) return { items: [] };

  const conversationIds = [...new Set(notes.map((n: any) => n.conversation_id))];
  const { data: convRows, error: convErr } = await db
    .from('conversations')
    .select('id, contact_id')
    .eq('company_id', scope.companyId)
    .in('id', conversationIds);
  if (convErr) throw convErr;
  const conversations = convRows || [];

  const contactIds = [...new Set(conversations.map((c: any) => c.contact_id))];
  const customers = await loadAppointmentCustomers(db, scope.companyId, contactIds);

  const oldest = notes[notes.length - 1].created_at;
  const { data: apptRows, error: apptErr } = await db
    .from('appointments')
    .select('contact_id, status, created_at')
    .eq('company_id', scope.companyId)
    .in('contact_id', contactIds)
    .gte('created_at', oldest);
  if (apptErr) throw apptErr;

  const items = buildPendingAppointmentRequests(notes as any, conversations as any, customers, (apptRows || []) as any);
  return { items: items.slice(0, 50) };
}

export async function createAppointment(
  actor: TenantActor,
  accessToken: string,
  companyId: string,
  body: unknown
): Promise<Appointment> {
  const scope = assertCompanyScope(actor, companyId, ['company_admin', 'company_agent']);

  const checked = validateAppointmentCreate(body);
  if (checked.ok === false) {
    throw new TenantAccessError(400, checked.code, checked.message);
  }
  const { confirmation_sent: _ignored, ...fields } = checked.update;

  const db = getSupabaseUserClient(accessToken);

  // O cliente precisa existir nesta empresa, estar ativo e não ter sido anonimizado.
  const { data: contact, error: contactErr } = await db
    .from('contacts')
    .select('id, status, metadata')
    .eq('company_id', scope.companyId)
    .eq('id', fields.contact_id as string)
    .maybeSingle();
  if (contactErr) throw contactErr;
  if (!contact) {
    throw new TenantAccessError(404, 'CUSTOMER_NOT_FOUND', 'Cliente não encontrado nesta empresa.');
  }
  if (isAnonymizedMetadata(contact.metadata) || contact.status === 'archived') {
    throw new TenantAccessError(
      409,
      'CUSTOMER_ARCHIVED',
      'Este cadastro está arquivado. Reative o cadastro antes de agendar.'
    );
  }

  const { data, error } = await db
    .from('appointments')
    .insert({ ...fields, company_id: scope.companyId, created_by: actor.userId })
    .select(APPOINTMENT_COLUMNS)
    .single();
  if (error) throwAppointmentWriteError(error);

  void writeSystemLogIfConfigured({
    company_id: scope.companyId,
    level: 'info',
    source: 'system',
    reason_code: 'APPOINTMENT_CREATED',
    message: 'Agendamento criado.',
    details: {
      appointmentId: data.id,
      customerId: data.contact_id,
      status: data.status,
      actorRole: scope.role,
    },
  });

  const customers = await loadAppointmentCustomers(db, scope.companyId, [data.contact_id]);
  return toAppointment(data, customers.get(data.contact_id) ?? null);
}

export async function updateAppointment(
  actor: TenantActor,
  accessToken: string,
  companyId: string,
  appointmentId: string,
  body: unknown
): Promise<Appointment> {
  const scope = assertCompanyScope(actor, companyId, ['company_admin', 'company_agent']);
  const validId = assertValidUuid(appointmentId, 'appointment_id');

  const checked = validateAppointmentPatch(body);
  if (checked.ok === false) {
    throw new TenantAccessError(400, checked.code, checked.message);
  }
  const { confirmation_sent, ...fields } = checked.update;
  const dbUpdate: Record<string, unknown> = { ...fields };
  if (confirmation_sent !== undefined) {
    dbUpdate.confirmation_sent_at = confirmation_sent ? new Date().toISOString() : null;
  }

  const db = getSupabaseUserClient(accessToken);
  const { data: current, error: currentErr } = await db
    .from('appointments')
    .select('id, contact_id, starts_at, ends_at, status')
    .eq('company_id', scope.companyId)
    .eq('id', validId)
    .maybeSingle();
  if (currentErr) throw currentErr;
  if (!current) {
    throw new TenantAccessError(404, 'APPOINTMENT_NOT_FOUND', 'Agendamento não encontrado ou acesso negado.');
  }

  // Se só o início ou só o fim mudou, confere contra o valor já gravado.
  if (fields.starts_at !== undefined || fields.ends_at !== undefined) {
    const range = checkTimeRange(
      (fields.starts_at ?? current.starts_at) as string,
      (fields.ends_at ?? current.ends_at) as string
    );
    if (range.ok === false) throw new TenantAccessError(400, range.code, range.message);
  }

  const { data, error } = await db
    .from('appointments')
    .update(dbUpdate)
    .eq('company_id', scope.companyId)
    .eq('id', validId)
    .select(APPOINTMENT_COLUMNS)
    .single();
  if (error) throwAppointmentWriteError(error);

  const changedFields = Object.keys(checked.update);
  const statusChanged = fields.status !== undefined && fields.status !== current.status;
  void writeSystemLogIfConfigured({
    company_id: scope.companyId,
    level: 'info',
    source: 'system',
    reason_code: statusChanged ? 'APPOINTMENT_STATUS_CHANGED' : 'APPOINTMENT_UPDATED',
    message: 'Agendamento atualizado.',
    details: {
      appointmentId: validId,
      customerId: current.contact_id,
      changedFields: changedFields.join(','),
      ...(statusChanged ? { fromStatus: current.status, toStatus: fields.status } : {}),
      actorRole: scope.role,
    },
  });

  const customers = await loadAppointmentCustomers(db, scope.companyId, [data.contact_id]);
  return toAppointment(data, customers.get(data.contact_id) ?? null);
}


// ---------------------------------------------------------------------------
// F6: financeiro (lançamentos de receita e despesa)
// Leitura: administrador e atendente. Escrita: só administrador.
// O visualizador não enxerga dinheiro (nem aqui nem no RLS).
// ---------------------------------------------------------------------------

const FINANCIAL_COLUMNS =
  'id, kind, description, amount_cents, due_date, paid_at, status, payment_method, category, contact_id, notes, cash_register_id, created_at, updated_at';

function toFinancialEntry(row: any, customer: AppointmentCustomer | null): FinancialEntry {
  return {
    id: row.id,
    kind: row.kind,
    description: row.description,
    // bigint pode chegar como texto dependendo do driver; o limite do banco cabe em número seguro.
    amount_cents: Number(row.amount_cents),
    due_date: row.due_date,
    paid_at: row.paid_at ?? null,
    status: row.status,
    payment_method: row.payment_method ?? null,
    category: row.category ?? null,
    contact_id: row.contact_id ?? null,
    customer,
    notes: row.notes ?? null,
    cash_register_id: row.cash_register_id ?? null,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

function throwFinancialWriteError(error: any): never {
  const cashRule = CASH_DB_ERRORS[error?.code as string];
  if (cashRule) {
    throw new TenantAccessError(cashRule.status, cashRule.code, cashRule.message);
  }
  if (error?.code === '23503') {
    throw new TenantAccessError(404, 'CUSTOMER_NOT_FOUND', 'Cliente não encontrado nesta empresa.');
  }
  if (error?.code === '23514') {
    throw new TenantAccessError(400, 'INVALID_FINANCIAL_ENTRY', 'Os dados do lançamento não passaram na validação do banco.');
  }
  throw error;
}

export async function listFinancialEntries(
  actor: TenantActor,
  accessToken: string,
  companyId: string,
  rawQuery?: Record<string, unknown>
): Promise<FinancialListResult> {
  const scope = assertCompanyScope(actor, companyId, ['company_admin', 'company_agent']);
  const parsed = parseFinancialListQuery(rawQuery);
  if (parsed.ok === false) {
    throw new TenantAccessError(400, parsed.code, parsed.message);
  }
  const query = parsed.query;
  const db = getSupabaseUserClient(accessToken);

  // Lançamento pago entra pelo dia do pagamento; os demais, pelo vencimento.
  // Os valores de data já foram validados (AAAA-MM-DD), então podem entrar no filtro.
  const inRange = (col: string) => `${col}.gte.${query.from},${col}.lte.${query.to}`;
  let request = db
    .from('financial_entries')
    .select(FINANCIAL_COLUMNS)
    .eq('company_id', scope.companyId)
    .or(`and(status.eq.paid,${inRange('paid_at')}),and(status.neq.paid,${inRange('due_date')})`);

  if (query.kind !== 'all') request = request.eq('kind', query.kind);
  if (query.status !== 'all') request = request.eq('status', query.status);

  const { data, error } = await request
    .order('due_date', { ascending: true })
    .order('id', { ascending: true })
    .limit(FINANCIAL_LIMITS.listMax + 1);
  if (error) throw error;

  const rows = data || [];
  const truncated = rows.length > FINANCIAL_LIMITS.listMax;
  const page = truncated ? rows.slice(0, FINANCIAL_LIMITS.listMax) : rows;
  const customers = await loadAppointmentCustomers(
    db,
    scope.companyId,
    page.map((r: any) => r.contact_id).filter((id: unknown): id is string => typeof id === 'string')
  );

  // Caixas fechados citados pelos lançamentos: a tela trava edição e cancelamento deles.
  const registerIds = [
    ...new Set(
      page.map((r: any) => r.cash_register_id).filter((id: unknown): id is string => typeof id === 'string')
    ),
  ];
  let closedRegisterIds: string[] = [];
  if (registerIds.length > 0) {
    const { data: closedRows, error: closedErr } = await db
      .from('cash_registers')
      .select('id')
      .eq('company_id', scope.companyId)
      .eq('status', 'closed')
      .in('id', registerIds);
    if (closedErr) throw closedErr;
    closedRegisterIds = (closedRows || []).map((r: any) => r.id as string);
  }

  return {
    items: page.map((r: any) => toFinancialEntry(r, r.contact_id ? customers.get(r.contact_id) ?? null : null)),
    from: query.from,
    to: query.to,
    truncated,
    closed_register_ids: closedRegisterIds,
  };
}

/**
 * Débitos em aberto de UM cliente: receitas ainda previstas (status planned), de qualquer data.
 * Mesma regra de acesso do Financeiro (administrador e atendente). Só leitura.
 */
export async function listCustomerDebits(
  actor: TenantActor,
  accessToken: string,
  companyId: string,
  customerId: string
): Promise<CustomerDebitsResult> {
  const scope = assertCompanyScope(actor, companyId, ['company_admin', 'company_agent']);
  const validCustomerId = assertValidUuid(customerId, 'customer_id');
  const db = getSupabaseUserClient(accessToken);

  const { data, error } = await db
    .from('financial_entries')
    .select(FINANCIAL_COLUMNS)
    .eq('company_id', scope.companyId)
    .eq('contact_id', validCustomerId)
    .eq('kind', 'income')
    .eq('status', 'planned')
    .order('due_date', { ascending: true })
    .order('id', { ascending: true })
    .limit(FINANCIAL_LIMITS.listMax + 1);
  if (error) throw error;

  const rows = data || [];
  const truncated = rows.length > FINANCIAL_LIMITS.listMax;
  const page = truncated ? rows.slice(0, FINANCIAL_LIMITS.listMax) : rows;
  return { items: page.map((r: any) => toFinancialEntry(r, null)), truncated };
}

/** O caixa precisa existir nesta empresa e estar aberto para receber um lançamento. */
async function assertOpenCashRegister(db: any, companyId: string, registerId: string): Promise<void> {
  const { data, error } = await db
    .from('cash_registers')
    .select('id, status')
    .eq('company_id', companyId)
    .eq('id', registerId)
    .maybeSingle();
  if (error) throw error;
  if (!data) {
    throw new TenantAccessError(404, 'CASH_NOT_FOUND', 'Caixa não encontrado nesta empresa.');
  }
  if (data.status !== 'open') {
    throw new TenantAccessError(409, 'CASH_CLOSED', 'Este caixa está fechado. Escolha um caixa aberto.');
  }
}

export async function createFinancialEntry(
  actor: TenantActor,
  accessToken: string,
  companyId: string,
  body: unknown
): Promise<FinancialEntry> {
  const scope = assertCompanyScope(actor, companyId, ['company_admin']);

  const checked = validateFinancialCreate(body);
  if (checked.ok === false) {
    throw new TenantAccessError(400, checked.code, checked.message);
  }
  const fields = checked.update;
  const db = getSupabaseUserClient(accessToken);

  // Cliente (opcional): precisa existir nesta empresa e não ter sido anonimizado.
  if (fields.contact_id) {
    const { data: contact, error: contactErr } = await db
      .from('contacts')
      .select('id, metadata')
      .eq('company_id', scope.companyId)
      .eq('id', fields.contact_id)
      .maybeSingle();
    if (contactErr) throw contactErr;
    if (!contact) {
      throw new TenantAccessError(404, 'CUSTOMER_NOT_FOUND', 'Cliente não encontrado nesta empresa.');
    }
    if (isAnonymizedMetadata(contact.metadata)) {
      throw new TenantAccessError(409, 'CUSTOMER_ARCHIVED', 'Este cadastro foi anonimizado e não pode receber lançamentos.');
    }
  }

  if (fields.cash_register_id) {
    await assertOpenCashRegister(db, scope.companyId, fields.cash_register_id);
  }

  const { data, error } = await db
    .from('financial_entries')
    .insert({ ...fields, company_id: scope.companyId, created_by: actor.userId })
    .select(FINANCIAL_COLUMNS)
    .single();
  if (error) throwFinancialWriteError(error);

  void writeSystemLogIfConfigured({
    company_id: scope.companyId,
    level: 'info',
    source: 'system',
    reason_code: 'FINANCIAL_ENTRY_CREATED',
    message: 'Lançamento financeiro criado.',
    details: { entryId: data.id, kind: data.kind, status: data.status, actorRole: scope.role },
  });

  const customers = data.contact_id
    ? await loadAppointmentCustomers(db, scope.companyId, [data.contact_id])
    : new Map<string, AppointmentCustomer>();
  return toFinancialEntry(data, data.contact_id ? customers.get(data.contact_id) ?? null : null);
}

export async function updateFinancialEntry(
  actor: TenantActor,
  accessToken: string,
  companyId: string,
  entryId: string,
  body: unknown
): Promise<FinancialEntry> {
  const scope = assertCompanyScope(actor, companyId, ['company_admin']);
  const validId = assertValidUuid(entryId, 'entry_id');

  const checked = validateFinancialPatch(body);
  if (checked.ok === false) {
    throw new TenantAccessError(400, checked.code, checked.message);
  }
  const fields = checked.update;
  const db = getSupabaseUserClient(accessToken);

  const { data: current, error: currentErr } = await db
    .from('financial_entries')
    .select('id, contact_id, status, paid_at, payment_method, cash_register_id')
    .eq('company_id', scope.companyId)
    .eq('id', validId)
    .maybeSingle();
  if (currentErr) throw currentErr;
  if (!current) {
    throw new TenantAccessError(404, 'FINANCIAL_ENTRY_NOT_FOUND', 'Lançamento não encontrado ou acesso negado.');
  }

  // Lançamento de caixa fechado é congelado: nada muda (o banco também recusa).
  if (current.cash_register_id) {
    const { data: reg, error: regErr } = await db
      .from('cash_registers')
      .select('status')
      .eq('company_id', scope.companyId)
      .eq('id', current.cash_register_id)
      .maybeSingle();
    if (regErr) throw regErr;
    if (reg?.status === 'closed') {
      const rule = CASH_DB_ERRORS.NF004;
      throw new TenantAccessError(rule.status, rule.code, rule.message);
    }
  }

  // Ligação ao caixa: confere o que ficará salvo (o que não foi enviado vem do lançamento atual).
  const nextStatus = fields.status ?? current.status;
  const nextMethod = fields.payment_method !== undefined ? fields.payment_method : current.payment_method;
  const staysCash = nextStatus === 'paid' && nextMethod === 'cash';
  if (fields.cash_register_id) {
    if (!staysCash) {
      throw new TenantAccessError(400, 'CASH_REQUIRES_PAID_CASH', 'Só um lançamento pago em dinheiro pode entrar em um caixa.');
    }
    if (fields.cash_register_id !== current.cash_register_id) {
      await assertOpenCashRegister(db, scope.companyId, fields.cash_register_id);
    }
  } else if (fields.cash_register_id === undefined && current.cash_register_id && !staysCash) {
    // Cancelou ou trocou o meio de pagamento: o lançamento sai do caixa aberto na mesma alteração.
    fields.cash_register_id = null;
  }

  // Data de pagamento enviada sem status: só vale se o lançamento já está pago.
  if (fields.status === undefined && fields.paid_at !== undefined) {
    if (current.status !== 'paid' && fields.paid_at !== null) {
      throw new TenantAccessError(400, 'PAID_AT_NOT_ALLOWED', 'Só lançamentos pagos têm data de pagamento.');
    }
    if (current.status === 'paid' && fields.paid_at === null) {
      throw new TenantAccessError(400, 'PAID_AT_REQUIRED', 'Um lançamento pago precisa da data do pagamento.');
    }
  }

  const { data, error } = await db
    .from('financial_entries')
    .update(fields)
    .eq('company_id', scope.companyId)
    .eq('id', validId)
    .select(FINANCIAL_COLUMNS)
    .single();
  if (error) throwFinancialWriteError(error);

  const statusChanged = fields.status !== undefined && fields.status !== current.status;
  void writeSystemLogIfConfigured({
    company_id: scope.companyId,
    level: 'info',
    source: 'system',
    reason_code: statusChanged ? 'FINANCIAL_ENTRY_STATUS_CHANGED' : 'FINANCIAL_ENTRY_UPDATED',
    message: 'Lançamento financeiro atualizado.',
    details: {
      entryId: validId,
      changedFields: Object.keys(fields).join(','),
      ...(statusChanged ? { fromStatus: current.status, toStatus: fields.status } : {}),
      actorRole: scope.role,
    },
  });

  const customers = data.contact_id
    ? await loadAppointmentCustomers(db, scope.companyId, [data.contact_id])
    : new Map<string, AppointmentCustomer>();
  return toFinancialEntry(data, data.contact_id ? customers.get(data.contact_id) ?? null : null);
}


// ---------------------------------------------------------------------------
// F6 (fatia 2): fechamento de caixa
// Leitura: administrador e atendente. Escrita: só administrador.
// As regras de dinheiro (saldo, caixa aberto, fechamento) rodam no banco, em
// funções com a linha do caixa travada. O navegador nunca envia o valor do sistema.
// Logs: só ids, tipo, situação e perfil. Nunca valores, motivos ou nomes.
// ---------------------------------------------------------------------------

const CASH_COLUMNS =
  'id, account, status, initial_cents, opened_at, opened_by, closed_at, closed_by, counted_cents, system_cents, difference_cents';

function throwCashError(error: any): never {
  const rule = CASH_DB_ERRORS[error?.code as string];
  if (rule) throw new TenantAccessError(rule.status, rule.code, rule.message);
  if (error?.code === '23505') {
    const open = CASH_DB_ERRORS.NF001;
    throw new TenantAccessError(open.status, open.code, open.message);
  }
  if (error?.code === '23514') {
    throw new TenantAccessError(400, 'INVALID_CASH_REGISTER', 'Os dados do caixa não passaram na validação do banco.');
  }
  throw error;
}

const nullableCents = (v: unknown): number | null => (v === null || v === undefined ? null : Number(v));

/** Nome (só nome, nunca e-mail) de quem abriu, fechou ou movimentou. Usuário removido ou sem nome fica null. */
async function loadCashUserNames(ids: Array<string | null | undefined>): Promise<Map<string, string>> {
  const unique = [...new Set(ids.filter((id): id is string => typeof id === 'string'))];
  const names = new Map<string, string>();
  if (unique.length === 0) return names;
  const { data, error } = await getSupabaseAdminClient()
    .from('platform_profiles')
    .select('id, full_name')
    .in('id', unique);
  if (error) throw error;
  for (const p of (data || []) as any[]) {
    if (typeof p.full_name === 'string' && p.full_name.trim()) names.set(p.id, p.full_name.trim());
  }
  return names;
}

function toCashSummary(row: any, balance: number, names: Map<string, string>): CashRegisterSummary {
  return {
    id: row.id,
    account: row.account,
    status: row.status,
    initial_cents: Number(row.initial_cents),
    balance_cents: balance,
    opened_at: row.opened_at,
    opened_by_name: row.opened_by ? names.get(row.opened_by) ?? null : null,
    closed_at: row.closed_at ?? null,
    closed_by_name: row.closed_by ? names.get(row.closed_by) ?? null : null,
    counted_cents: nullableCents(row.counted_cents),
    system_cents: nullableCents(row.system_cents),
    difference_cents: nullableCents(row.difference_cents),
  };
}

async function readCashBalance(db: any, registerId: string): Promise<number> {
  const { data, error } = await db.rpc('cash_register_balance', { p_register_id: registerId });
  if (error) throwCashError(error);
  return Number(data ?? 0);
}

export async function listCashRegisters(
  actor: TenantActor,
  accessToken: string,
  companyId: string,
  rawQuery?: Record<string, unknown>
): Promise<CashRegisterListResult> {
  const scope = assertCompanyScope(actor, companyId, ['company_admin', 'company_agent']);
  const parsed = parseCashListQuery(rawQuery);
  if (parsed.ok === false) {
    throw new TenantAccessError(400, parsed.code, parsed.message);
  }
  const db = getSupabaseUserClient(accessToken);

  let request = db.from('cash_registers').select(CASH_COLUMNS).eq('company_id', scope.companyId);
  if (parsed.query.status !== 'all') request = request.eq('status', parsed.query.status);
  const { data, error } = await request.order('opened_at', { ascending: false }).limit(CASH_LIMITS.listMax);
  if (error) throw error;

  const rows = (data || []) as any[];
  const names = await loadCashUserNames(rows.flatMap((r) => [r.opened_by, r.closed_by]));
  const items = await Promise.all(
    rows.map(async (r) => {
      // Fechado: vale o valor do sistema guardado no fechamento. Aberto: saldo calculado no banco.
      const balance = r.status === 'closed' ? Number(r.system_cents) : await readCashBalance(db, r.id);
      return toCashSummary(r, balance, names);
    })
  );
  return { items };
}

async function loadCashDetail(db: any, companyId: string, registerId: string): Promise<CashRegisterDetail> {
  const { data: row, error } = await db
    .from('cash_registers')
    .select(CASH_COLUMNS)
    .eq('company_id', companyId)
    .eq('id', registerId)
    .maybeSingle();
  if (error) throw error;
  if (!row) {
    throw new TenantAccessError(404, 'CASH_NOT_FOUND', 'Caixa não encontrado nesta empresa.');
  }

  const { data: movementRows, error: movementErr } = await db
    .from('cash_movements')
    .select('id, kind, amount_cents, reason, created_by, created_at')
    .eq('company_id', companyId)
    .eq('cash_register_id', registerId)
    .order('created_at', { ascending: true })
    .limit(1000);
  if (movementErr) throw movementErr;

  const { data: entryRows, error: entryErr } = await db
    .from('financial_entries')
    .select('id, kind, description, amount_cents, paid_at')
    .eq('company_id', companyId)
    .eq('cash_register_id', registerId)
    .eq('status', 'paid')
    .eq('payment_method', 'cash')
    .order('paid_at', { ascending: true })
    .order('id', { ascending: true })
    .limit(1000);
  if (entryErr) throw entryErr;

  const movements = (movementRows || []) as any[];
  const names = await loadCashUserNames([row.opened_by, row.closed_by, ...movements.map((m) => m.created_by)]);
  const balance = row.status === 'closed' ? Number(row.system_cents) : await readCashBalance(db, registerId);

  const toMovement = (m: any): CashMovement => ({
    id: m.id,
    kind: m.kind,
    amount_cents: Number(m.amount_cents),
    reason: m.reason,
    created_at: m.created_at,
    created_by_name: m.created_by ? names.get(m.created_by) ?? null : null,
  });
  const toLinked = (e: any): CashLinkedEntry => ({
    id: e.id,
    kind: e.kind,
    description: e.description,
    amount_cents: Number(e.amount_cents),
    paid_at: e.paid_at ?? null,
  });

  return {
    ...toCashSummary(row, balance, names),
    movements: movements.map(toMovement),
    entries: ((entryRows || []) as any[]).map(toLinked),
  };
}

export async function getCashRegister(
  actor: TenantActor,
  accessToken: string,
  companyId: string,
  registerId: string
): Promise<CashRegisterDetail> {
  const scope = assertCompanyScope(actor, companyId, ['company_admin', 'company_agent']);
  const validId = assertValidUuid(registerId, 'register_id');
  const db = getSupabaseUserClient(accessToken);
  return loadCashDetail(db, scope.companyId, validId);
}

/** Nome cadastrado (mesma grafia) de uma conta ATIVA da empresa (Ajustes > Contas), ou null. */
async function findActiveAccountName(db: any, companyId: string, account: string): Promise<string | null> {
  const { data, error } = await db
    .from('financial_accounts')
    .select('name')
    .eq('company_id', companyId)
    .eq('is_active', true)
    .limit(ACCOUNT_LIMITS.listMax);
  if (error) throw error;
  const found = ((data || []) as any[]).find((r) => typeof r.name === 'string' && sameAccountName(r.name, account));
  return found ? (found.name as string) : null;
}

export async function openCashRegister(
  actor: TenantActor,
  accessToken: string,
  companyId: string,
  body: unknown
): Promise<CashRegisterDetail> {
  const scope = assertCompanyScope(actor, companyId, ['company_admin']);
  const checked = validateCashOpen(body);
  if (checked.ok === false) {
    throw new TenantAccessError(400, checked.code, checked.message);
  }
  const db = getSupabaseUserClient(accessToken);

  // A conta precisa estar cadastrada e ativa. O banco confere de novo; aqui só se devolve
  // uma mensagem clara. O nome enviado ao banco é o nome cadastrado (mesma grafia).
  const registered = await findActiveAccountName(db, scope.companyId, checked.value.account);
  if (!registered) {
    throw new TenantAccessError(400, 'ACCOUNT_NOT_REGISTERED', ACCOUNT_NOT_REGISTERED_MESSAGE);
  }

  const { data, error } = await db.rpc('open_cash_register', {
    p_company_id: scope.companyId,
    p_account: registered,
    p_initial_cents: checked.value.initial_cents,
  });
  if (error) throwCashError(error);
  const registerId = (data as any)?.id;
  if (typeof registerId !== 'string') {
    throw new TenantAccessError(500, 'CASH_OPEN_FAILED', 'Não foi possível abrir o caixa.');
  }

  void writeSystemLogIfConfigured({
    company_id: scope.companyId,
    level: 'info',
    source: 'system',
    reason_code: 'CASH_REGISTER_OPENED',
    message: 'Caixa aberto.',
    details: { registerId, actorRole: scope.role },
  });

  return loadCashDetail(db, scope.companyId, registerId);
}

export async function addCashMovement(
  actor: TenantActor,
  accessToken: string,
  companyId: string,
  registerId: string,
  body: unknown
): Promise<CashRegisterDetail> {
  const scope = assertCompanyScope(actor, companyId, ['company_admin']);
  const validId = assertValidUuid(registerId, 'register_id');
  const checked = validateCashMovement(body);
  if (checked.ok === false) {
    throw new TenantAccessError(400, checked.code, checked.message);
  }
  const db = getSupabaseUserClient(accessToken);

  const { error } = await db.rpc('add_cash_movement', {
    p_company_id: scope.companyId,
    p_register_id: validId,
    p_kind: checked.value.kind,
    p_amount_cents: checked.value.amount_cents,
    p_reason: checked.value.reason,
  });
  if (error) throwCashError(error);

  void writeSystemLogIfConfigured({
    company_id: scope.companyId,
    level: 'info',
    source: 'system',
    reason_code: 'CASH_MOVEMENT_ADDED',
    message: 'Movimento de caixa registrado.',
    details: { registerId: validId, kind: checked.value.kind, actorRole: scope.role },
  });

  return loadCashDetail(db, scope.companyId, validId);
}

export async function closeCashRegister(
  actor: TenantActor,
  accessToken: string,
  companyId: string,
  registerId: string,
  body: unknown
): Promise<CashRegisterDetail> {
  const scope = assertCompanyScope(actor, companyId, ['company_admin']);
  const validId = assertValidUuid(registerId, 'register_id');
  const checked = validateCashClose(body);
  if (checked.ok === false) {
    throw new TenantAccessError(400, checked.code, checked.message);
  }
  const db = getSupabaseUserClient(accessToken);

  const { error } = await db.rpc('close_cash_register', {
    p_company_id: scope.companyId,
    p_register_id: validId,
    p_counted_cents: checked.value.counted_cents,
  });
  if (error) throwCashError(error);

  void writeSystemLogIfConfigured({
    company_id: scope.companyId,
    level: 'info',
    source: 'system',
    reason_code: 'CASH_REGISTER_CLOSED',
    message: 'Caixa fechado.',
    details: { registerId: validId, actorRole: scope.role },
  });

  return loadCashDetail(db, scope.companyId, validId);
}
