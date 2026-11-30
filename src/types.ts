export type LeadTemperature = 'FRIO' | 'MORNO' | 'QUENTE' | 'PRONTO';

export type CustomerIntent =
  | 'CURIOSIDADE'
  | 'INFORMAÇÃO'
  | 'COMPARAÇÃO'
  | 'INTERESSE'
  | 'INTENÇÃO DE COMPRA'
  | 'PRONTO PARA COMPRAR'
  | 'PÓS-VENDA';

export interface BusinessConfig {
  id: string;
  nomeEmpresa: string;
  nicho: string;
  icone: string;
  avatarUrl?: string;
  slogan?: string;
  produtosServicos: string;
  precos: string;
  promocoes: string;
  formasPagamento: string;
  horarios: string;
  endereco: string;
  prazos: string;
  politicaTroca: string;
  garantias: string;
  linkPagamento: string;
  linkSite: string;
  whatsapp: string;
  instagram: string;
  atendimentoHumano: string;
  perguntasFrequentes: string;
  tomDeVoz?: string;
}

export interface InternalAnalysis {
  intent: CustomerIntent;
  leadScore: LeadTemperature;
  customerNeeds: string;
  objectionDetected: string | null;
  objectionStrategy: string | null;
  recommendedProduct: string | null;
  nextStep: string;
  isWarmSignal: boolean;
  requiresHumanHandover: boolean;
  handoverReason?: string;
  suggestedQuickReplies?: string[];
  extractedLeadData: {
    name?: string;
    phone?: string;
    email?: string;
    productInterest?: string;
    budget?: string;
    urgency?: string;
  };
}

export interface AIMetaInfo {
  source: 'gemini' | 'local_fallback';
  modelUsed?: string | null;
  isFallback: boolean;
  fallbackReason?: string | null;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: string;
  analysis?: InternalAnalysis;
  isHandoverTriggered?: boolean;
  meta?: AIMetaInfo;
}

export interface LeadItem {
  id: string;
  nome: string;
  telefone?: string;
  email?: string;
  produtoInteresse?: string;
  temperatura: LeadTemperature;
  intencao: CustomerIntent;
  necessidade?: string;
  orcamento?: string;
  urgencia?: string;
  status: 'em_atendimento' | 'ganho_fechado' | 'encaminhado_humano' | 'recuperacao';
  valorEstimado?: number;
  dataCriacao: string;
  ultimaMensagem: string;
  mensagensTotal: number;
  origem?: 'simulator' | 'web_widget' | 'inbox';
}

export interface ObjectionTestScenario {
  id: string;
  title: string;
  category: string;
  customerPrompt: string;
  contextHint: string;
  expectedTactic: string;
}

export interface WebhookConfig {
  enabled: boolean;
  url: string;
  secretToken?: string;
  secretTokenHint?: string | null;
  events: {
    leadClosed: boolean;
    leadQualified: boolean;
    humanHandover: boolean;
  };
}

export interface WebhookDeliveryLog {
  id: string;
  timestamp: string;
  event: string;
  url: string;
  status: 'success' | 'error';
  statusCode?: number;
  durationMs: number;
  payloadSummary: string;
  response?: string;
}

// ============================================================================
// NECHLABS SMART BUSINESS — FASE 2: MULTI-TENANT & RBAC TYPES
// ============================================================================

export type PlatformRole = 'superadmin_nech' | 'standard_user';
export type CompanyRole = 'company_admin' | 'company_agent' | 'company_viewer';
export type CompanyStatus = 'active' | 'inactive' | 'suspended';
export type AttendanceMode = 'bot' | 'human' | 'closed';
export type ChannelType = 'simulator' | 'whatsapp' | 'web_widget' | 'instagram' | 'api';

export interface TenantActor {
  userId: string;
  globalRole: PlatformRole;
  memberships: Array<{
    companyId: string;
    role: CompanyRole;
    isActive: boolean;
  }>;
}

export interface CompanyRecord {
  id: string;
  slug: string;
  name: string;
  niche: string;
  status: CompanyStatus;
  plan_tier: 'starter' | 'pro' | 'enterprise';
  onboarding_status?: OnboardingStatus;
  subscription_status?: SubscriptionStatus;
  trial_ends_at?: string | null;
  monthly_ai_requests_limit?: number;
  monthly_tokens_limit?: number;
  vertical?: CompanyVertical;
  /** null/ausente = módulos padrão do setor; lista = só esses módulos. */
  enabled_modules?: string[] | null;
  display_name?: string | null;
  document?: string | null;
  responsible_name?: string | null;
  opening_time?: string | null;
  closing_time?: string | null;
  timezone?: string;
  created_by?: string | null;
  created_at: string;
  updated_at: string;
}

export type CompanyVertical =
  | 'odontologia'
  | 'medicina'
  | 'veterinaria'
  | 'fisioterapia'
  | 'psicologia'
  | 'estetica'
  | 'restaurante'
  | 'padaria'
  | 'loja'
  | 'servicos';

export interface CompanySettings {
  companyId: string;
  name: string;
  vertical: CompanyVertical;
  display_name: string | null;
  document: string | null;
  responsible_name: string | null;
  opening_time: string | null;
  closing_time: string | null;
  timezone: string;
}

export interface CompanyMemberRecord {
  id: string;
  company_id: string;
  user_id: string;
  role: CompanyRole;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface AgentConfigRecord {
  id: string;
  company_id: string;
  agent_name: string;
  is_active: boolean;
  ai_model: string;
  voice_tone: string;
  business_data: BusinessConfig;
  fallback_message: string;
  version: number;
  updated_by?: string | null;
  created_at: string;
  updated_at: string;
}

export interface ContactRecord {
  id: string;
  company_id: string;
  name: string;
  phone?: string | null;
  email?: string | null;
  external_id?: string | null;
  metadata: Record<string, any>;
  created_at: string;
  updated_at: string;
}

export interface ConversationRecord {
  id: string;
  company_id: string;
  contact_id: string;
  channel_id?: string | null;
  channel_type: ChannelType;
  attendance_mode: AttendanceMode;
  paused_until?: string | null;
  assigned_user_id?: string | null;
  last_message_at: string;
  created_at: string;
  updated_at: string;
}

export interface MessageRecord {
  id: string;
  company_id: string;
  conversation_id: string;
  sender_type: 'contact' | 'bot' | 'human_agent' | 'system';
  sender_user_id?: string | null;
  content: string;
  ai_analysis?: InternalAnalysis | null;
  ai_model_used?: string | null;
  used_fallback: boolean;
  fallback_reason?: string | null;
  created_at: string;
}

export interface HandoverRecord {
  id: string;
  company_id: string;
  conversation_id: string;
  lead_id?: string | null;
  assigned_user_id?: string | null;
  reason: string;
  summary: Record<string, any>;
  status: 'pending' | 'in_progress' | 'resolved';
  resolved_at?: string | null;
  created_at: string;
  updated_at: string;
}

export interface ChannelRecord {
  id: string;
  company_id: string;
  channel_type: ChannelType;
  is_enabled: boolean;
  external_identifier?: string | null;
  allowed_origins: string[];
  config_public: Record<string, any>;
  created_at: string;
  updated_at: string;
}

export interface SystemLogRecord {
  id: string;
  company_id?: string | null;
  level: 'info' | 'warn' | 'error';
  source: 'ai' | 'webhook' | 'auth' | 'db' | 'channel' | 'system';
  reason_code?: string | null;
  message: string;
  details: Record<string, any>;
  created_at: string;
}

export interface DatabaseStatus {
  provider: 'supabase_postgres';
  configured: boolean;
  mode: 'supabase_ready' | 'unconfigured_sandbox';
  missingEnvVars: string[];
  encryptionConfigured: boolean;
}

// ============================================================================
// NECHLABS SMART BUSINESS — FASE 3: AUTH, CENTRAL PANEL & WORKSPACE TYPES
// ============================================================================

export interface AuthMembershipSummary {
  companyId: string;
  companyName: string;
  companySlug: string;
  companyStatus: CompanyStatus;
  role: CompanyRole;
  isActive: boolean;
}

export interface AuthSessionProfile {
  userId: string;
  email: string;
  fullName: string;
  globalRole: PlatformRole;
  memberships: AuthMembershipSummary[];
}

export interface AuthStatusInfo {
  configured: boolean;
  mode: 'supabase_ready' | 'unconfigured_sandbox';
  authProvider: 'supabase_auth';
  missingEnvVars: string[];
  rolesSupported: Array<PlatformRole | CompanyRole>;
}

export interface CentralCompanySummary {
  id: string;
  slug: string;
  name: string;
  niche: string;
  status: CompanyStatus;
  plan_tier: 'starter' | 'pro' | 'enterprise';
  onboarding_status: OnboardingStatus;
  subscription_status: SubscriptionStatus;
  trial_ends_at: string | null;
  monthly_ai_requests_limit: number;
  monthly_tokens_limit: number;
  vertical?: CompanyVertical;
  enabled_modules?: string[] | null;
  created_at: string;
  updated_at: string;
  agentActive: boolean;
  agentName: string;
  aiModel: string;
  totalLeads: number;
  totalConversations: number;
  totalMembers: number;
  metrics: AgentMonitoringMetrics;
  usage: AiUsageSummary;
}

export interface CentralDashboardOverview {
  totals: {
    companiesTotal: number;
    companiesActive: number;
    companiesSuspended: number;
    agentsActive: number;
    totalLeads: number;
    totalConversations: number;
    pendingHandovers: number;
    messagesReceived: number;
    aiReplies: number;
    qualifiedLeads: number;
    attendanceErrors: number;
    aiRequestsTotal: number;
    totalTokens: number;
    estimatedCostUsd: number;
    openSupportRequests: number;
  };
  companies: CentralCompanySummary[];
  recentLogs: SystemLogRecord[];
  plans: CommercialPlanRecord[];
  supportRequests: SupportRequestRecord[];
  isDemonstrationData?: boolean;
}

export interface CompanyWorkspacePayload {
  company: CompanyRecord;
  role: CompanyRole | 'superadmin_nech';
  agentConfig: AgentConfigRecord | null;
  leads: LeadItem[];
  conversationsCount: number;
  membersCount: number;
  webhookConfigSummary: {
    enabled: boolean;
    url: string;
    secretTokenHint: string | null;
    events: WebhookConfig['events'];
  } | null;
}

// ============================================================================
// NECHLABS SMART BUSINESS — FASE 4 & 5: WEBHOOK SECURITY, LGPD & INBOX TYPES
// ============================================================================

export type ConversationStatus = 'open' | 'waiting_human' | 'in_human_care' | 'resolved';

export interface WebhookServerConfigView {
  enabled: boolean;
  url: string;
  hasSecretToken: boolean;
  secretTokenHint: string | null;
  events: WebhookConfig['events'];
  logs: WebhookDeliveryLog[];
}

export interface LgpdRetentionPolicy {
  companyId: string;
  retentionDays: number;
}

export interface ConversationCrmNote {
  id: string;
  company_id: string;
  conversation_id: string;
  lead_id?: string | null;
  author_user_id?: string | null;
  note_type: 'note' | 'mode_change' | 'status_change' | 'lead_update';
  content: string;
  metadata?: Record<string, any>;
  created_at: string;
}

export interface InboxConversationSummary {
  id: string;
  company_id: string;
  contact_id: string;
  contactName: string;
  contactPhone?: string | null;
  contactEmail?: string | null;
  channel_type: ChannelType;
  attendance_mode: AttendanceMode;
  status: ConversationStatus;
  last_message_at: string;
  last_message_preview: string;
  last_sender_type: 'contact' | 'bot' | 'human_agent' | 'system';
  assigned_user_id?: string | null;
  leadTemperature?: LeadTemperature | null;
  leadStatus?: LeadItem['status'] | null;
  leadId?: string | null;
}

export interface InboxConversationDetail {
  conversation: InboxConversationSummary;
  contact: ContactRecord;
  messages: MessageRecord[];
  lead: LeadItem | null;
  crmNotes: ConversationCrmNote[];
}

// ============================================================================
// NECHLABS SMART BUSINESS — FASE 6: WEB WIDGET CHANNEL TYPES
// ============================================================================

export interface WebWidgetAppearanceConfig {
  title: string;
  subtitle: string;
  welcomeMessage: string;
  primaryColor: string;
  position: 'bottom-right' | 'bottom-left';
  placeholder: string;
  allowPreviewOrigin: boolean;
}

export interface WebWidgetChannelView {
  id: string;
  companyId: string;
  widgetId: string;
  isEnabled: boolean;
  allowedOrigins: string[];
  config: WebWidgetAppearanceConfig;
  updatedAt?: string;
}

export interface WidgetPublicBootstrap {
  widgetId: string;
  companyName: string;
  config: WebWidgetAppearanceConfig;
  environmentMode: 'supabase_ready' | 'sandbox_test';
}

export interface WidgetVisibleMessage {
  id: string;
  senderType: 'contact' | 'bot' | 'human_agent';
  content: string;
  createdAt: string;
}

// ============================================================================
// NECHLABS SMART BUSINESS — FASE 7: MONITORING, COMMERCIAL PREP & SUPPORT
// ============================================================================

export type OnboardingStatus = 'setup_pending' | 'configuring' | 'live' | 'paused';
export type SubscriptionStatus = 'trial' | 'active' | 'past_due' | 'suspended' | 'cancelled';

export interface CommercialPlanRecord {
  id: 'starter' | 'pro' | 'enterprise';
  display_name: string;
  description: string;
  monthly_price_brl: number;
  monthly_ai_requests_limit: number;
  monthly_tokens_limit: number;
  max_team_members: number;
  default_trial_days: number;
  is_active: boolean;
}

export interface AgentMonitoringMetrics {
  messagesReceived: number;
  aiReplies: number;
  conversationsStarted: number;
  conversationsResolved: number;
  qualifiedLeads: number;
  humanHandovers: number;
  attendanceErrors: number;
}

export interface AiUsageSummary {
  requestsTotal: number;
  measuredTokens: number;
  estimatedTokens: number;
  totalTokens: number;
  estimatedCostUsd: number;
  fallbackCount: number;
  requestsLimit: number;
  tokensLimit: number;
  requestsPct: number;
  tokensPct: number;
  alertLevel: 'ok' | 'approaching' | 'limit_reached';
  hasMeasuredData: boolean;
}

export interface PaymentRecord {
  id: string;
  company_id: string;
  reference_month: string;
  amount_brl: number;
  status: 'pending' | 'paid' | 'overdue' | 'waived';
  payment_method_note: string;
  paid_at?: string | null;
  notes: string;
  created_at: string;
  updated_at: string;
}

export interface SupportRequestRecord {
  id: string;
  company_id: string;
  companyName?: string;
  requested_by?: string | null;
  subject: string;
  category: 'duvida' | 'configuracao' | 'erro_tecnico' | 'ajuste_comercial';
  message: string;
  priority: 'normal' | 'alta';
  status: 'open' | 'in_progress' | 'resolved';
  admin_response?: string | null;
  created_at: string;
  updated_at: string;
}

export interface SystemHealthSnapshot {
  checkedAt: string;
  uptimeSeconds: number;
  apis: {
    status: string;
    chatRoute: string;
    widgetRoute: string;
    authRoute: string;
  };
  routeActivity: Record<
    'chat' | 'widget' | 'auth',
    {
      status: 'operational' | 'degraded' | 'no_recent_use';
      requestsLast15Min: number;
      failuresLast15Min: number;
      lastRequestAt: string | null;
      lastStatusCode: number | null;
    }
  >;
  database: {
    status: string;
    provider: string;
    missingEnvVars: string[];
    encryptionConfigured: boolean;
  };
  ai: {
    status: string;
    recentErrorsCount: number;
    recentErrors: Array<{ timestamp: string; model: string; reasonCode: string; message: string }>;
  };
  webhooks: {
    recentErrorsCount: number;
    recentErrors: Array<{ timestamp: string; statusCode: number; targetHost: string; message: string }>;
  };
  serverErrors: Array<{
    id: string;
    timestamp: string;
    level: string;
    source: string;
    code: string;
    message: string;
  }>;
  recentEvents: Array<{
    id: string;
    timestamp: string;
    level: string;
    source: string;
    code: string;
    message: string;
  }>;
}

export interface CompanyIndicatorsPayload {
  companyId: string;
  companyName: string;
  dataOrigin: 'supabase_postgres' | 'sandbox_session';
  metrics: AgentMonitoringMetrics;
  usage: AiUsageSummary;
  plan: CommercialPlanRecord | null;
  commercial: {
    onboardingStatus: OnboardingStatus;
    subscriptionStatus: SubscriptionStatus;
    trialEndsAt: string | null;
    monthlyAiRequestsLimit: number;
    monthlyTokensLimit: number;
  };
  supportRequests: SupportRequestRecord[];
  paymentRecords?: PaymentRecord[];
}

export interface CentralCompanyMonitoringDetail {
  company: CentralCompanySummary;
  membersCount: number;
  paymentRecords: PaymentRecord[];
  supportRequests: SupportRequestRecord[];
  recentLogs: SystemLogRecord[];
}





// ---------------------------------------------------------------------------
// F2: clientes (paciente, tutor, cliente) — ficha sobre public.contacts
// ---------------------------------------------------------------------------

export type CustomerStatus = 'active' | 'archived';

/** Linha da lista: sem CPF nem observações. */
export interface CustomerSummary {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
  birth_date: string | null;
  status: CustomerStatus;
  tags: string[];
  /** Contato anonimizado por pedido LGPD: somente leitura. */
  anonymized: boolean;
  created_at: string;
  updated_at: string;
}

/** Ficha completa. */
export interface Customer extends CustomerSummary {
  document: string | null;
  notes: string | null;
}

export interface CustomerListResult {
  items: CustomerSummary[];
  page: number;
  pageSize: number;
  total: number;
}

// ---------------------------------------------------------------------------
// F3: agenda (consultas, sessões, agendamentos)
// ---------------------------------------------------------------------------

export type AppointmentStatus =
  | 'scheduled'
  | 'confirmed'
  | 'cancelled'
  | 'no_show'
  | 'completed'
  | 'rescheduled';

/** Dados do cliente que a agenda precisa para exibir e para o botão de WhatsApp. */
export interface AppointmentCustomer {
  id: string;
  name: string;
  phone: string | null;
  /** Cliente anonimizado por pedido LGPD: nome e telefone já foram apagados. */
  anonymized: boolean;
}

/** F8: pedido de horário feito pelo robô do site, ainda sem agendamento. */
export interface AppointmentRequestItem {
  id: string;
  conversation_id: string;
  contact_id: string;
  customer: AppointmentCustomer;
  service: string;
  preference: string;
  requested_at: string;
}

export interface Appointment {
  id: string;
  contact_id: string;
  customer: AppointmentCustomer | null;
  professional_name: string | null;
  service: string | null;
  /** Instantes em UTC (ISO). Exiba no fuso da empresa. */
  starts_at: string;
  ends_at: string;
  status: AppointmentStatus;
  notes: string | null;
  confirmation_sent_at: string | null;
  /** Verdadeiro quando o agendamento ocupa o dia inteiro. */
  all_day: boolean;
  created_at: string;
  updated_at: string;
}

export interface AppointmentListResult {
  items: Appointment[];
  from: string;
  to: string;
  /** Verdadeiro quando o período tinha mais agendamentos do que o limite da lista. */
  truncated: boolean;
}

// ---------------------------------------------------------------------------
// F6: financeiro (lançamentos de receita e despesa)
// ---------------------------------------------------------------------------

export type FinancialKind = 'income' | 'expense';
export type FinancialStatus = 'planned' | 'paid' | 'cancelled';
export type PaymentMethod =
  | 'cash'
  | 'pix'
  | 'credit_card'
  | 'debit_card'
  | 'bank_slip'
  | 'transfer'
  | 'check'
  | 'other';

export interface FinancialEntry {
  id: string;
  kind: FinancialKind;
  description: string;
  /** Valor em centavos (inteiro). R$ 10,50 = 1050. */
  amount_cents: number;
  /** Datas de calendário AAAA-MM-DD, sem fuso. */
  due_date: string;
  paid_at: string | null;
  status: FinancialStatus;
  payment_method: PaymentMethod | null;
  category: string | null;
  contact_id: string | null;
  customer: AppointmentCustomer | null;
  notes: string | null;
  /** Caixa em que o lançamento em dinheiro entrou; null = não entrou em nenhum caixa. */
  cash_register_id: string | null;
  created_at: string;
  updated_at: string;
}

/** Débitos em aberto de um cliente: receitas previstas (ainda não pagas), de qualquer data. */
export interface CustomerDebitsResult {
  items: FinancialEntry[];
  /** Verdadeiro quando há mais débitos do que o limite da lista (os totais ficam incompletos). */
  truncated: boolean;
}

export interface FinancialListResult {
  items: FinancialEntry[];
  from: string;
  to: string;
  /** Verdadeiro quando o período tinha mais lançamentos do que o limite da lista (os totais ficam incompletos). */
  truncated: boolean;
  /** Caixas fechados citados pelos lançamentos do período (para travar edição e cancelamento). */
  closed_register_ids: string[];
}

// ---------------------------------------------------------------------------
// F6 (fatia 2): fechamento de caixa. Valores sempre em centavos inteiros.
// ---------------------------------------------------------------------------

export type CashRegisterStatus = 'open' | 'closed';
export type CashMovementKind = 'contribution' | 'withdrawal';

export interface CashRegisterSummary {
  id: string;
  account: string;
  status: CashRegisterStatus;
  initial_cents: number;
  /** Saldo atual calculado no banco (aberto) ou valor do sistema no fechamento (fechado). */
  balance_cents: number;
  opened_at: string;
  /** Nome de quem abriu; null quando o usuário foi removido ou não tem nome cadastrado. */
  opened_by_name: string | null;
  closed_at: string | null;
  closed_by_name: string | null;
  counted_cents: number | null;
  system_cents: number | null;
  /** contado − sistema: negativo = falta, positivo = sobra. */
  difference_cents: number | null;
}

export interface CashMovement {
  id: string;
  kind: CashMovementKind;
  amount_cents: number;
  reason: string;
  created_at: string;
  created_by_name: string | null;
}

export interface CashLinkedEntry {
  id: string;
  kind: FinancialKind;
  description: string;
  amount_cents: number;
  paid_at: string | null;
}

export interface CashRegisterDetail extends CashRegisterSummary {
  movements: CashMovement[];
  entries: CashLinkedEntry[];
}

export interface CashRegisterListResult {
  items: CashRegisterSummary[];
}

// Contas da empresa (Ajustes > Contas). O nome nunca muda; só se ativa ou desativa.
export interface FinancialAccount {
  id: string;
  name: string;
  is_active: boolean;
  created_at: string;
}

export interface FinancialAccountListResult {
  items: FinancialAccount[];
}

// F10: equipe da empresa.
export interface TeamMember {
  id: string;
  user_id: string;
  role: CompanyRole;
  is_active: boolean;
  created_at: string;
  /** Nome e e-mail vêm do cadastro da plataforma; podem faltar. */
  full_name: string | null;
  email: string | null;
  /** Verdadeiro quando este membro é a própria pessoa logada. */
  is_self: boolean;
}

export interface TeamListResult {
  members: TeamMember[];
  activeCount: number;
  /** Limite de membros ativos do plano; null quando desconhecido. */
  maxTeamMembers: number | null;
}

// ---------------------------------------------------------------------------
// F6: meta de vendas do mês. Valores sempre em centavos inteiros.
// ---------------------------------------------------------------------------
export interface SalesGoalProgress {
  /** Primeiro dia do mês (AAAA-MM-01). */
  month: string;
  /** Meta do mês; null = ainda não definida. */
  target_cents: number | null;
  /** Receitas PAGAS no mês (pelo dia do pagamento). É o que conta para a meta. */
  paid_cents: number;
  /** Receitas previstas no mês (pelo vencimento). Não entram na meta. */
  planned_cents: number;
}
