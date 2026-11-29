import crypto from 'crypto';
import {
  AiUsageSummary,
  AgentMonitoringMetrics,
  CommercialPlanRecord,
  CompanyIndicatorsPayload,
  DatabaseStatus,
  SystemHealthSnapshot,
  SupportRequestRecord,
} from '../src/types';

/**
 * Runtime AI Usage, Limit Guard, System Health & Sandbox Telemetry Store (Phase 7).
 * Strictly separates:
 *   - Real API-measured tokens (`api_measured`) vs estimated tokens (`estimated`)
 *   - Real runtime errors/events (scrubbed of secrets & PII)
 *   - Explicit demonstration mode vs real persisted PostgreSQL data
 */

export const DEFAULT_COMMERCIAL_PLANS: CommercialPlanRecord[] = [
  {
    id: 'starter',
    display_name: 'Starter',
    description: 'Atendente inteligente + Widget de site + Inbox para pequenas operações.',
    monthly_price_brl: 197,
    monthly_ai_requests_limit: 1000,
    monthly_tokens_limit: 500000,
    max_team_members: 3,
    default_trial_days: 14,
    is_active: true,
  },
  {
    id: 'pro',
    display_name: 'Pro',
    description: 'Maior capacidade de atendimentos simultâneos, webhooks e equipe ampliada.',
    monthly_price_brl: 497,
    monthly_ai_requests_limit: 5000,
    monthly_tokens_limit: 2500000,
    max_team_members: 10,
    default_trial_days: 14,
    is_active: true,
  },
  {
    id: 'enterprise',
    display_name: 'Enterprise',
    description: 'Operação corporativa com limites estendidos e suporte prioritário Nech Flow.',
    monthly_price_brl: 997,
    monthly_ai_requests_limit: 25000,
    monthly_tokens_limit: 12000000,
    max_team_members: 50,
    default_trial_days: 30,
    is_active: true,
  },
];

// Reference unit rates per 1M tokens (USD) for cost estimation only
const MODEL_REF_RATES_PER_1M: Record<string, { input: number; output: number }> = {
  'gemini-4-hydrogen': { input: 0.15, output: 0.6 },
  'gemini-3.1-flash-lite': { input: 0.075, output: 0.3 },
};

export function sanitizeTelemetryMessage(raw: unknown): string {
  const msg = typeof raw === 'string' ? raw : String(raw || 'Evento registrado');
  return msg
    .replace(/AIza[0-9A-Za-z\-_]{20,}/g, '[REDACTED_KEY]')
    .replace(/Bearer\s+[0-9A-Za-z\-_.=:+/]{8,}/gi, 'Bearer [REDACTED]')
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[REDACTED_EMAIL]')
    .replace(/(secret|password|token|apiKey)\s*[:=]\s*[^\s,;]+/gi, '$1=[REDACTED]')
    .slice(0, 220);
}

export function calculateTokenUsageAndCost(params: {
  usageMetadata?: {
    promptTokenCount?: number;
    candidatesTokenCount?: number;
    totalTokenCount?: number;
  } | null;
  promptChars: number;
  replyChars: number;
  modelUsed: string | null;
  usedFallback: boolean;
}): {
  promptTokens: number;
  candidatesTokens: number;
  totalTokens: number;
  measurementSource: 'api_measured' | 'estimated';
  estimatedCostUsd: number;
} {
  const meta = params.usageMetadata;
  const hasMeasured =
    !params.usedFallback &&
    meta &&
    typeof meta.totalTokenCount === 'number' &&
    meta.totalTokenCount > 0;

  let promptTokens = 0;
  let candidatesTokens = 0;
  let totalTokens = 0;
  let measurementSource: 'api_measured' | 'estimated' = 'estimated';

  if (hasMeasured && meta) {
    promptTokens = Math.max(0, Math.round(meta.promptTokenCount || 0));
    candidatesTokens = Math.max(0, Math.round(meta.candidatesTokenCount || 0));
    totalTokens = Math.max(promptTokens + candidatesTokens, Math.round(meta.totalTokenCount || 0));
    measurementSource = 'api_measured';
  } else if (!params.usedFallback) {
    promptTokens = Math.max(1, Math.ceil(params.promptChars / 4));
    candidatesTokens = Math.max(1, Math.ceil(params.replyChars / 4));
    totalTokens = promptTokens + candidatesTokens;
    measurementSource = 'estimated';
  }

  const rate = MODEL_REF_RATES_PER_1M[params.modelUsed || 'gemini-4-hydrogen'] || {
    input: 0.15,
    output: 0.6,
  };
  const estimatedCostUsd =
    (promptTokens / 1_000_000) * rate.input +
    (candidatesTokens / 1_000_000) * rate.output;

  return {
    promptTokens,
    candidatesTokens,
    totalTokens,
    measurementSource,
    estimatedCostUsd: Number(estimatedCostUsd.toFixed(6)),
  };
}

export function evaluateCompanyUsageLimits(params: {
  aiRequestsCount: number;
  totalTokens: number;
  aiRequestsLimit: number;
  tokensLimit: number;
}): {
  allowed: boolean;
  alertLevel: 'ok' | 'approaching' | 'limit_reached';
  requestsPct: number;
  tokensPct: number;
  reason: string | null;
} {
  const reqLimit = Math.max(1, params.aiRequestsLimit || 1000);
  const tokLimit = Math.max(1, params.tokensLimit || 500000);
  const requestsPct = Math.round((params.aiRequestsCount / reqLimit) * 100);
  const tokensPct = Math.round((params.totalTokens / tokLimit) * 100);

  if (params.aiRequestsCount >= reqLimit) {
    return {
      allowed: false,
      alertLevel: 'limit_reached',
      requestsPct,
      tokensPct,
      reason: 'Limite mensal de requisições de IA da empresa atingido.',
    };
  }
  if (params.totalTokens >= tokLimit) {
    return {
      allowed: false,
      alertLevel: 'limit_reached',
      requestsPct,
      tokensPct,
      reason: 'Limite mensal de tokens da empresa atingido.',
    };
  }
  if (requestsPct >= 80 || tokensPct >= 80) {
    return {
      allowed: true,
      alertLevel: 'approaching',
      requestsPct,
      tokensPct,
      reason: 'Consumo acima de 80% do limite configurado.',
    };
  }
  return {
    allowed: true,
    alertLevel: 'ok',
    requestsPct,
    tokensPct,
    reason: null,
  };
}

interface RuntimeAiUsageRecord {
  id: string;
  scopeId: string; // companyId or sandbox businessId
  channelType: 'simulator' | 'web_widget' | 'inbox' | 'summary' | 'other';
  modelUsed: string | null;
  promptTokens: number;
  candidatesTokens: number;
  totalTokens: number;
  measurementSource: 'api_measured' | 'estimated';
  estimatedCostUsd: number;
  usedFallback: boolean;
  errorCode: string | null;
  createdAt: string;
}

interface RuntimeTechnicalEvent {
  id: string;
  timestamp: string;
  level: 'info' | 'warn' | 'error';
  source: 'server' | 'db' | 'ai' | 'webhook' | 'widget' | 'auth';
  code: string;
  message: string;
}

const SERVER_STARTED_AT = Date.now();
const RUNTIME_AI_EVENTS: RuntimeAiUsageRecord[] = [];
const RUNTIME_TECHNICAL_EVENTS: RuntimeTechnicalEvent[] = [];
const RUNTIME_WEBHOOK_ERRORS: Array<{ timestamp: string; statusCode: number; targetHost: string; message: string }> = [];
const SANDBOX_SUPPORT_REQUESTS: SupportRequestRecord[] = [];

export function recordRuntimeAiEvent(params: {
  scopeId: string;
  channelType: RuntimeAiUsageRecord['channelType'];
  modelUsed: string | null;
  promptTokens: number;
  candidatesTokens: number;
  totalTokens: number;
  measurementSource: 'api_measured' | 'estimated';
  estimatedCostUsd: number;
  usedFallback: boolean;
  errorCode?: string | null;
}) {
  RUNTIME_AI_EVENTS.unshift({
    id: crypto.randomUUID(),
    scopeId: params.scopeId || 'unknown',
    channelType: params.channelType,
    modelUsed: params.modelUsed,
    promptTokens: params.promptTokens,
    candidatesTokens: params.candidatesTokens,
    totalTokens: params.totalTokens,
    measurementSource: params.measurementSource,
    estimatedCostUsd: params.estimatedCostUsd,
    usedFallback: params.usedFallback,
    errorCode: params.errorCode || null,
    createdAt: new Date().toISOString(),
  });
  if (RUNTIME_AI_EVENTS.length > 500) RUNTIME_AI_EVENTS.pop();
}

export function recordRuntimeTechnicalEvent(params: {
  level: 'info' | 'warn' | 'error';
  source: RuntimeTechnicalEvent['source'];
  code: string;
  message: unknown;
}) {
  RUNTIME_TECHNICAL_EVENTS.unshift({
    id: crypto.randomUUID(),
    timestamp: new Date().toISOString(),
    level: params.level,
    source: params.source,
    code: String(params.code || 'EVENT').slice(0, 60),
    message: sanitizeTelemetryMessage(params.message),
  });
  if (RUNTIME_TECHNICAL_EVENTS.length > 100) RUNTIME_TECHNICAL_EVENTS.pop();
}

export function recordRuntimeWebhookError(params: {
  statusCode: number;
  targetUrl: string;
  message: unknown;
}) {
  let host = 'endpoint';
  try {
    host = new URL(params.targetUrl).host;
  } catch {
    host = 'url-invalida';
  }
  const safeMessage = sanitizeTelemetryMessage(params.message);
  RUNTIME_WEBHOOK_ERRORS.unshift({
    timestamp: new Date().toISOString(),
    statusCode: params.statusCode || 500,
    targetHost: host,
    message: safeMessage,
  });
  if (RUNTIME_WEBHOOK_ERRORS.length > 30) RUNTIME_WEBHOOK_ERRORS.pop();

  recordRuntimeTechnicalEvent({
    level: 'error',
    source: 'webhook',
    code: `WEBHOOK_HTTP_${params.statusCode || 500}`,
    message: `Falha no envio para ${host}: ${safeMessage}`,
  });
}

// ----------------------------------------------------------------------------
// Observed route health (in memory, resets when the server restarts).
// Stores only the route group, HTTP status code and time. Never paths with ids,
// bodies, headers, IPs or any personal data.
// ----------------------------------------------------------------------------
export type RuntimeRouteGroup = 'chat' | 'widget' | 'auth';

const ROUTE_ACTIVITY_WINDOW_MS = 15 * 60 * 1000;
const ROUTE_ACTIVITY_MAX_HITS = 500;

const RUNTIME_ROUTE_HITS: Record<RuntimeRouteGroup, Array<{ at: number; statusCode: number }>> = {
  chat: [],
  widget: [],
  auth: [],
};
const RUNTIME_ROUTE_LAST: Record<RuntimeRouteGroup, { at: number; statusCode: number } | null> = {
  chat: null,
  widget: null,
  auth: null,
};

export function resolveRuntimeRouteGroup(method: string, path: string): RuntimeRouteGroup | null {
  const m = method.toUpperCase();
  if (m === 'POST' && path === '/api/chat') return 'chat';
  if (m === 'POST' && /^\/api\/companies\/[^/]+\/inbox\/conversations\/[^/]+\/messages$/.test(path)) return 'chat';
  if (path.startsWith('/api/widget/')) return 'widget';
  if (path.startsWith('/api/auth/')) return 'auth';
  return null;
}

export function recordRuntimeRouteResult(group: RuntimeRouteGroup, statusCode: number): void {
  const now = Date.now();
  const hits = RUNTIME_ROUTE_HITS[group];
  hits.push({ at: now, statusCode });
  while (hits.length > ROUTE_ACTIVITY_MAX_HITS || (hits.length > 0 && now - hits[0].at > ROUTE_ACTIVITY_WINDOW_MS)) {
    hits.shift();
  }
  RUNTIME_ROUTE_LAST[group] = { at: now, statusCode };
}

function summarizeRuntimeRoute(group: RuntimeRouteGroup): SystemHealthSnapshot['routeActivity'][RuntimeRouteGroup] {
  const now = Date.now();
  const recent = RUNTIME_ROUTE_HITS[group].filter((h) => now - h.at <= ROUTE_ACTIVITY_WINDOW_MS);
  const failures = recent.filter((h) => h.statusCode >= 500).length;
  const last = RUNTIME_ROUTE_LAST[group];
  return {
    status: recent.length === 0 ? 'no_recent_use' : failures > 0 ? 'degraded' : 'operational',
    requestsLast15Min: recent.length,
    failuresLast15Min: failures,
    lastRequestAt: last ? new Date(last.at).toISOString() : null,
    lastStatusCode: last ? last.statusCode : null,
  };
}

export function getRuntimeSystemHealthSnapshot(params: {
  dbStatus: DatabaseStatus;
  aiConfigured: boolean;
  recentAiErrors: Array<{ timestamp: string; model: string; reasonCode: string; message: string }>;
}): SystemHealthSnapshot {
  const uptimeSeconds = Math.floor((Date.now() - SERVER_STARTED_AT) / 1000);
  const serverErrors = RUNTIME_TECHNICAL_EVENTS.filter(
    (e) => e.level === 'error' && e.source === 'server'
  ).slice(0, 10);

  return {
    checkedAt: new Date().toISOString(),
    uptimeSeconds,
    apis: {
      status: 'operational',
      chatRoute: summarizeRuntimeRoute('chat').status,
      widgetRoute: summarizeRuntimeRoute('widget').status,
      authRoute: params.dbStatus.configured ? summarizeRuntimeRoute('auth').status : 'awaiting_external_config',
    },
    routeActivity: {
      chat: summarizeRuntimeRoute('chat'),
      widget: summarizeRuntimeRoute('widget'),
      auth: summarizeRuntimeRoute('auth'),
    },
    database: {
      status: params.dbStatus.configured ? 'connected' : 'unconfigured',
      provider: params.dbStatus.provider,
      missingEnvVars: params.dbStatus.missingEnvVars,
      encryptionConfigured: params.dbStatus.encryptionConfigured,
    },
    ai: {
      status: params.aiConfigured ? 'configured' : 'missing_api_key',
      recentErrorsCount: params.recentAiErrors.length,
      recentErrors: params.recentAiErrors.slice(0, 10),
    },
    webhooks: {
      recentErrorsCount: RUNTIME_WEBHOOK_ERRORS.length,
      recentErrors: RUNTIME_WEBHOOK_ERRORS.slice(0, 10),
    },
    serverErrors,
    recentEvents: RUNTIME_TECHNICAL_EVENTS.slice(0, 20),
  };
}

export function summarizeRuntimeUsageForScope(
  scopeId: string,
  requestsLimit = 1000,
  tokensLimit = 500000
): AiUsageSummary {
  const events = RUNTIME_AI_EVENTS.filter((e) => e.scopeId === scopeId);
  const requestsTotal = events.length;
  const fallbackCount = events.filter((e) => e.usedFallback).length;
  const measuredTokens = events
    .filter((e) => e.measurementSource === 'api_measured')
    .reduce((sum, e) => sum + e.totalTokens, 0);
  const estimatedTokens = events
    .filter((e) => e.measurementSource === 'estimated')
    .reduce((sum, e) => sum + e.totalTokens, 0);
  const totalTokens = measuredTokens + estimatedTokens;
  const estimatedCostUsd = Number(
    events.reduce((sum, e) => sum + e.estimatedCostUsd, 0).toFixed(6)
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

export function buildSandboxCompanyIndicators(params: {
  businessId: string;
  businessName: string;
  messagesReceived: number;
  aiReplies: number;
  conversationsStarted: number;
  conversationsResolved: number;
  qualifiedLeads: number;
  humanHandovers: number;
}): CompanyIndicatorsPayload {
  const usage = summarizeRuntimeUsageForScope(params.businessId, 1000, 500000);
  const metrics: AgentMonitoringMetrics = {
    messagesReceived: params.messagesReceived,
    aiReplies: params.aiReplies,
    conversationsStarted: params.conversationsStarted,
    conversationsResolved: params.conversationsResolved,
    qualifiedLeads: params.qualifiedLeads,
    humanHandovers: params.humanHandovers,
    attendanceErrors: usage.fallbackCount,
  };

  return {
    companyId: params.businessId,
    companyName: params.businessName,
    dataOrigin: 'sandbox_session',
    metrics,
    usage,
    plan: DEFAULT_COMMERCIAL_PLANS[0],
    commercial: {
      onboardingStatus: 'configuring',
      subscriptionStatus: 'trial',
      trialEndsAt: null,
      monthlyAiRequestsLimit: 1000,
      monthlyTokensLimit: 500000,
    },
    supportRequests: SANDBOX_SUPPORT_REQUESTS.filter((r) => r.company_id === params.businessId),
  };
}

export function createSandboxSupportRequest(params: {
  companyId: string;
  subject: string;
  category: SupportRequestRecord['category'];
  message: string;
  priority: SupportRequestRecord['priority'];
}): SupportRequestRecord {
  const now = new Date().toISOString();
  const created: SupportRequestRecord = {
    id: crypto.randomUUID(),
    company_id: params.companyId,
    subject: sanitizeTelemetryMessage(params.subject).slice(0, 120),
    category: params.category,
    message: sanitizeTelemetryMessage(params.message).slice(0, 1000),
    priority: params.priority,
    status: 'open',
    admin_response: null,
    created_at: now,
    updated_at: now,
  };
  SANDBOX_SUPPORT_REQUESTS.unshift(created);
  recordRuntimeTechnicalEvent({
    level: 'info',
    source: 'server',
    code: 'SUPPORT_REQUEST_SANDBOX',
    message: `Solicitação de ajuda criada no modo sandbox (${created.category}).`,
  });
  return created;
}

export function listAllSandboxSupportRequests(): SupportRequestRecord[] {
  return [...SANDBOX_SUPPORT_REQUESTS];
}
