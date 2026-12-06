import 'dotenv/config';
import express, { Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import path from 'path';
import dns from 'dns/promises';
import net from 'net';
import http from 'http';
import https from 'https';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import { createServer as createViteServer } from 'vite';
import { buildSystemPrompt } from './src/utils/promptGenerator';
import { NICHE_PRESETS } from './src/data/presets';
import { BusinessConfig } from './src/types';
import { getSupabaseStatus, getSupabaseAdminClient } from './server/supabaseClient';
import { getClientIp } from './server/clientIp';
import { parseTourStatusBody, readTourStatus, saveTourStatus } from './server/userOnboarding';
import {
  APP_ASSISTANT_FALLBACK_REPLY,
  buildAppAssistantSystemPrompt,
  buildManualText,
  parseAppAssistantOutput,
  sanitizeHistory,
  sanitizeUserMessage,
} from './server/appAssistant';
import {
  clearModulesCache,
  isAllowedByModules,
  moduleRequirementForRoute,
  readModulesCache,
  writeModulesCache,
} from './server/moduleGuard';
import {
  validateDemoLeadInput,
  validateUpdateLeadStatusInput,
} from './server/platformLeads';
import {
  buildActorFromProfile,
  extractBearerToken,
  getAuthStatusInfo,
  requireAuth,
  requireSuperAdmin,
  resolveSessionProfile,
  signInWithSupabasePassword,
  refreshSupabaseSession,
  parseCookieHeader,
  buildRefreshCookie,
  buildClearRefreshCookie,
  REFRESH_COOKIE_NAME,
} from './server/authService';
import {
  TenantAccessError,
  addInboxCrmNote,
  anonymizeContactForCompany,
  assertCompanyScope,
  checkCompanyAiLimitBeforeCall,
  createCompanyInboxConversation,
  createCompanyPaymentRecordAdmin,
  createCompanySupportRequest,
  createCompanyWithAdminLogin,
  createCompanyWithDefaultAgent,
  deleteCompanyLead,
  ensureWidgetVisitorConversation,
  evaluateInboxAiPolicy,
  getActiveAgentConfigForCompany,
  getCompanyEnabledModules,
  getCentralOverviewForSuperAdmin,
  getCompanyDetailedMonitoringForSuperAdmin,
  getCompanyInboxConversationDetail,
  getCompanyIndicators,
  getCompanyLgpdPolicy,
  getCompanyWebhookConfigSafe,
  getCompanyWidgetChannel,
  getCompanySettings,
  getCompanyWorkspace,
  getWidgetVisibleHistory,
  insertInboxMessage,
  listCommercialPlansAdmin,
  listModulePricesAdmin,
  updateModulePriceAdmin,
  listCompanyInboxConversations,
  listCompanyMembersForAdmin,
  listCompanyTeam,
  updateCompanyMember,
  listLeadsForCompany,
  listSupportRequestsAdmin,
  updateLeadTemperature,
  recordAiUsageEventIfConfigured,
  recordCompanyWebhookDelivery,
  recordWidgetMessageAndLead,
  releaseInboxConversationToAi,
  resolveActiveWidgetChannelForPublic,
  resolveCompanyWebhookDispatchSecret,
  resolveInboxConversation,
  saveCompanyLead,
  takeoverInboxConversation,
  updateCommercialPlanAdmin,
  updateCompanyAdmin,
  updateCompanyLgpdPolicy,
  updateCompanySettings,
  listCustomers,
  getCustomer,
  createCustomer,
  updateCustomer,
  listAppointments,
  listAppointmentRequests,
  getAppointment,
  createAppointment,
  createFinancialEntry,
  listCustomerDebits,
  listFinancialEntries,
  updateFinancialEntry,
  listCashRegisters,
  getCashRegister,
  openCashRegister,
  addCashMovement,
  closeCashRegister,
  updateAppointment,
  updatePaymentRecordAdmin,
  updateSupportRequestAdmin,
  upsertAgentConfigForCompany,
  upsertCompanyWebhookConfig,
  upsertCompanyWidgetChannel,
  writeSystemLogIfConfigured,
  resetCompanyAdminPasswordAsSuperAdmin,
} from './server/tenantRepository';
import { parseLeadTemperature } from './server/leadTemperature';
import {
  createFinancialAccount,
  listFinancialAccounts,
  setFinancialAccountActive,
} from './server/financialAccountsRepository';
import { getBusinessIndicators } from './server/businessIndicatorsRepository';
import { getPendingItems } from './server/pendingItemsRepository';
import {
  createCatalogItem,
  createPriceTable,
  getCustomerPriceTable,
  listCatalogItems,
  listPriceTablePrices,
  listPriceTables,
  setCustomerPriceTable,
  setPriceTablePrice,
  updateCatalogItem,
  updatePriceTable,
} from './server/catalogRepository';
// ▼▼▼ ORÇAMENTOS — IMPORTS NOVOS ▼▼▼
import {
  addQuoteItem,
  createQuote,
  listQuoteItems,
  listQuotesForCustomer,
  removeQuoteItem,
  updateQuoteStatus,
} from './server/quotesRepository';
import {
  createDocument,
  listDocumentsForCustomer,
  updateDocument,
} from './server/documentsRepository';
import { validateDocumentCreate, validateDocumentUpdate } from './server/documents';
import { isOriginAllowed } from './server/originGuard';
import {
  createDocumentTemplate,
  deleteDocumentTemplate,
  listDocumentTemplates,
  updateDocumentTemplate,
} from './server/documentTemplatesRepository';
import { validateDocumentTemplateInput } from './server/documentTemplates';
import {
  createPhoto,
  deletePhoto,
  listPhotosForCustomer,
  updatePhoto,
} from './server/photosRepository';
import { PHOTO_MAX_BYTES, validatePhotoMeta, validatePhotoUpdate } from './server/photos';
import {
  createQuestionnaire,
  createTemplate,
  deleteTemplate,
  finalizeQuestionnaire,
  listQuestionnairesForCustomer,
  listTemplates,
  updateAnswers,
  updateTemplate,
} from './server/questionnairesRepository';
import {
  validateAnswers,
  validateQuestionnaireCreate,
  validateStatus as validateQuestionnaireStatus,
  validateTemplateInput,
} from './server/questionnaires';
import { validateQuoteInput, validateQuoteItem, validateStatus } from './server/quotes';
// ▲▲▲ FIM ORÇAMENTOS — IMPORTS ▲▲▲
import { getSalesGoalProgress, setSalesGoal } from './server/salesGoalsRepository';
import {
  addStockMovement,
  createStockItem,
  listStockItems,
  listStockMovements,
  updateStockItem,
} from './server/stockRepository';
import {
  normalizeAllowedOrigins,
  sanitizeWidgetText,
  signWidgetVisitorToken,
  validateWidgetOrigin,
  verifyWidgetVisitorToken,
} from './server/widgetSecurity';
import {
  addSandboxWidgetHumanAgentReply,
  appendSandboxWidgetMessage,
  createOrResumeSandboxWidgetConversation,
  deleteSandboxWidgetLead,
  getOrCreateSandboxWidgetChannel,
  getSandboxWidgetAggregateMetrics,
  getSandboxWidgetConversation,
  getSandboxWidgetVisibleMessages,
  listSandboxWidgetInbox,
  listSandboxWidgetLeads,
  releaseSandboxWidgetConversationToAi,
  resolveSandboxWidgetChannelByWidgetId,
  resolveSandboxWidgetConversation,
  takeoverSandboxWidgetConversation,
  updateSandboxWidgetChannel,
  updateSandboxWidgetLead,
} from './server/sandboxWidgetStore';
import {
  buildEmbeddableWidgetScript,
  buildStandaloneWidgetTestHtml,
} from './server/widgetAssets';
import {
  buildSandboxCompanyIndicators,
  calculateTokenUsageAndCost,
  createSandboxSupportRequest,
  getRuntimeSystemHealthSnapshot,
  listAllSandboxSupportRequests,
  recordRuntimeAiEvent,
  recordRuntimeRouteResult,
  recordRuntimeTechnicalEvent,
  recordRuntimeWebhookError,
  resolveRuntimeRouteGroup,
  sanitizeTelemetryMessage,
} from './server/telemetryStore';

const app = express();
const PORT = Number(process.env.PORT) || 3000;

// Enforce tight JSON payload limit to prevent oversized body abuse
app.use(express.json({ limit: '100kb' }));
app.set('trust proxy', 1);

// Observed route health: records only route group + status code + time (no path ids, bodies or IPs)
app.use((req, res, next) => {
  const group = resolveRuntimeRouteGroup(req.method, req.path);
  if (group) {
    res.on('finish', () => recordRuntimeRouteResult(group, res.statusCode));
  }
  next();
});

// ============================================================================
// 1. TEST-ENVIRONMENT ORIGIN GUARD & IN-MEMORY RATE LIMITER
// NOTE: Full user authentication (Phase 2) is NOT yet implemented.
// Routes remain restricted to same-origin / test-environment usage with rate limits.
// ============================================================================

const ALLOWED_LOCAL_ORIGINS = new Set([
  'http://localhost:3000',
  'http://127.0.0.1:3000',
]);

function sameOriginTestGuard(req: Request, res: Response, next: NextFunction) {
  const origin = req.headers.origin;
  if (origin) {
    const forwardedHost = (req.headers['x-forwarded-host'] as string)?.split(',')[0]?.trim();
    const host = req.headers.host;
    const result = isOriginAllowed({
      origin,
      forwardedHost,
      host,
      appUrl: process.env.APP_URL,
      localOrigins: ALLOWED_LOCAL_ORIGINS,
    });

    if (result.invalidOrigin) {
      return res.status(403).json({ error: 'Cabeçalho Origin inválido.' });
    }
    if (!result.allowed) {
      return res.status(403).json({
        error: 'Origem não autorizada para esta rota em ambiente de testes.',
      });
    }
  }
  return next();
}

function isProductionEnvironment(): boolean {
  return process.env.NODE_ENV === 'production';
}

function isSandboxDisabled(): boolean {
  return isProductionEnvironment() || getSupabaseStatus().configured;
}

function guardSandboxRoute(_req: Request, res: Response, next: NextFunction) {
  if (isSandboxDisabled()) {
    return res.status(403).json({
      code: 'SANDBOX_DISABLED_IN_PRODUCTION',
      error: 'Rotas de sandbox e testes locais estão desativadas neste ambiente.',
    });
  }
  return next();
}

function guardDiagnosticRoute(req: Request, res: Response, next: NextFunction) {
  if (!isSandboxDisabled()) {
    return next();
  }
  return requireAuth(req, res, () => requireSuperAdmin(req, res, next));
}

interface RateBucket {
  count: number;
  resetAt: number;
}

function createRateLimiter(options: { windowMs: number; maxRequests: number; name: string }) {
  const buckets = new Map<string, RateBucket>();

  return (req: Request, res: Response, next: NextFunction) => {
    const ip = getClientIp({
      headers: req.headers as Record<string, string | string[] | undefined>,
      remoteAddress: req.socket.remoteAddress,
      reqIp: req.ip,
      onVercel: Boolean(process.env.VERCEL),
      trustedProxyHops: Number(process.env.TRUSTED_PROXY_HOPS) || 0,
    });
    const key = `${options.name}:${ip}`;
    const now = Date.now();

    let bucket = buckets.get(key);
    if (!bucket || now >= bucket.resetAt) {
      bucket = { count: 0, resetAt: now + options.windowMs };
      buckets.set(key, bucket);
    }

    bucket.count += 1;

    // Periodic cleanup to avoid unbounded memory growth
    if (buckets.size > 1000) {
      for (const [k, v] of buckets.entries()) {
        if (now >= v.resetAt) buckets.delete(k);
      }
    }

    if (bucket.count > options.maxRequests) {
      const retryAfterSec = Math.max(1, Math.ceil((bucket.resetAt - now) / 1000));
      res.setHeader('Retry-After', String(retryAfterSec));
      return res.status(429).json({
        error: `Limite de requisições excedido (${options.maxRequests} por minuto). Tente novamente em ${retryAfterSec}s.`,
      });
    }

    return next();
  };
}

const aiRateLimiter = createRateLimiter({ windowMs: 60_000, maxRequests: 20, name: 'ai' });
const webhookRateLimiter = createRateLimiter({ windowMs: 60_000, maxRequests: 10, name: 'webhook' });
const configRateLimiter = createRateLimiter({ windowMs: 60_000, maxRequests: 15, name: 'config' });
const authRateLimiter = createRateLimiter({ windowMs: 60_000, maxRequests: 15, name: 'auth' });
const widgetIpRateLimiter = createRateLimiter({ windowMs: 60_000, maxRequests: 30, name: 'widget_ip' });
const leadMoveRateLimiter = createRateLimiter({ windowMs: 60_000, maxRequests: 60, name: 'lead_move' });

const MAX_WIDGET_MESSAGE_CHARS = 1000;
const widgetSessionBuckets = new Map<string, RateBucket>();

function checkWidgetVisitorSessionRate(widgetId: string, visitorKey: string): { allowed: boolean; retryAfterSec?: number } {
  const key = `${widgetId}:${visitorKey}`;
  const now = Date.now();
  let bucket = widgetSessionBuckets.get(key);
  if (!bucket || now >= bucket.resetAt) {
    bucket = { count: 0, resetAt: now + 60_000 };
    widgetSessionBuckets.set(key, bucket);
  }
  bucket.count += 1;

  if (widgetSessionBuckets.size > 2000) {
    for (const [k, v] of widgetSessionBuckets.entries()) {
      if (now >= v.resetAt) widgetSessionBuckets.delete(k);
    }
  }

  if (bucket.count > 12) {
    return { allowed: false, retryAfterSec: Math.max(1, Math.ceil((bucket.resetAt - now) / 1000)) };
  }
  return { allowed: true };
}

// ============================================================================
// 2. SERVER-SIDE OFFICIAL CONFIGS & SANDBOX TEST CONFIG REGISTRY
// Official NICHE_PRESETS are immutable on the server and cannot be altered by clients.
// ============================================================================

const OFFICIAL_PRESETS_MAP = new Map<string, BusinessConfig>(
  NICHE_PRESETS.map((preset) => [preset.id, preset])
);

const SANDBOX_CONFIGS_MAP = new Map<string, BusinessConfig>();
const MAX_SANDBOX_CONFIGS = 100;

function sanitizeShortText(value: unknown, maxLen: number, fallback = ''): string {
  if (typeof value !== 'string') return fallback;
  return value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim().slice(0, maxLen);
}

function validateAndNormalizeSandboxConfig(raw: any): { valid: true; config: BusinessConfig } | { valid: false; error: string } {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { valid: false, error: 'Objeto de configuração inválido.' };
  }

  const nomeEmpresa = sanitizeShortText(raw.nomeEmpresa, 120);
  const nicho = sanitizeShortText(raw.nicho, 120);
  const produtosServicos = sanitizeShortText(raw.produtosServicos, 4000);
  const precos = sanitizeShortText(raw.precos, 2500);

  if (!nomeEmpresa || !nicho || !produtosServicos) {
    return {
      valid: false,
      error: 'Campos obrigatórios ausentes: nomeEmpresa, nicho e produtosServicos.',
    };
  }

  const rawId = sanitizeShortText(raw.id, 80);
  if (rawId && OFFICIAL_PRESETS_MAP.has(rawId)) {
    return {
      valid: false,
      error: 'Configurações oficiais pré-definidas não podem ser sobrescritas pelo navegador.',
    };
  }

  const safeId =
    rawId && /^sandbox_[a-zA-Z0-9_-]{3,70}$/.test(rawId)
      ? rawId
      : `sandbox_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

  const config: BusinessConfig = {
    id: safeId,
    nomeEmpresa,
    nicho,
    icone: sanitizeShortText(raw.icone, 40, 'Store'),
    avatarUrl: sanitizeShortText(raw.avatarUrl, 300) || undefined,
    slogan: sanitizeShortText(raw.slogan, 250) || undefined,
    produtosServicos,
    precos: precos || 'Sob consulta',
    promocoes: sanitizeShortText(raw.promocoes, 1500),
    formasPagamento: sanitizeShortText(raw.formasPagamento, 600),
    horarios: sanitizeShortText(raw.horarios, 400),
    endereco: sanitizeShortText(raw.endereco, 400),
    prazos: sanitizeShortText(raw.prazos, 600),
    politicaTroca: sanitizeShortText(raw.politicaTroca, 1000),
    garantias: sanitizeShortText(raw.garantias, 1000),
    linkPagamento: sanitizeShortText(raw.linkPagamento, 300),
    linkSite: sanitizeShortText(raw.linkSite, 300),
    whatsapp: sanitizeShortText(raw.whatsapp, 40),
    instagram: sanitizeShortText(raw.instagram, 80),
    atendimentoHumano: sanitizeShortText(raw.atendimentoHumano, 400),
    perguntasFrequentes: sanitizeShortText(raw.perguntasFrequentes, 3000),
    tomDeVoz: sanitizeShortText(raw.tomDeVoz, 300) || undefined,
  };

  return { valid: true, config };
}

function storeSandboxConfig(config: BusinessConfig) {
  if (SANDBOX_CONFIGS_MAP.size >= MAX_SANDBOX_CONFIGS && !SANDBOX_CONFIGS_MAP.has(config.id)) {
    const oldestKey = SANDBOX_CONFIGS_MAP.keys().next().value;
    if (oldestKey) SANDBOX_CONFIGS_MAP.delete(oldestKey);
  }
  SANDBOX_CONFIGS_MAP.set(config.id, config);
}

function resolveBusinessConfigById(businessId: unknown): BusinessConfig | null {
  if (typeof businessId !== 'string' || !businessId.trim() || businessId.length > 100) {
    return null;
  }
  const cleanId = businessId.trim();
  return OFFICIAL_PRESETS_MAP.get(cleanId) || SANDBOX_CONFIGS_MAP.get(cleanId) || null;
}

// ============================================================================
// 3. SAFE ERROR SANITIZATION & GEMINI AI ENGINE
// Installed SDK version verified in node_modules/@google/genai/package.json: 2.32.0
// Models justified by SDK reference: 'gemini-4-hydrogen' (active Flash >= 2.29.1)
// and 'gemini-3.1-flash-lite' (active Flash Lite fallback).
// ============================================================================

const CANDIDATE_GEMINI_MODELS = ['gemini-4-hydrogen', 'gemini-3.1-flash-lite'] as const;

interface SanitizedAiErrorEntry {
  timestamp: string;
  model: string;
  reasonCode: string;
  message: string;
}

const recentAiErrors: SanitizedAiErrorEntry[] = [];

function sanitizeErrorText(rawMessage: unknown): string {
  const msg = typeof rawMessage === 'string' ? rawMessage : String(rawMessage || 'Erro desconhecido');
  return msg
    .replace(/AIza[0-9A-Za-z\-_]{20,}/g, '[REDACTED_API_KEY]')
    .replace(/Bearer\s+[0-9A-Za-z\-_.=:+/]{8,}/gi, 'Bearer [REDACTED_TOKEN]')
    .replace(/apiKey["']?\s*[:=]\s*["']?[^"'\s,}]+/gi, 'apiKey=[REDACTED]')
    .slice(0, 220);
}

function recordSafeAiError(model: string, reasonCode: string, message: unknown) {
  const entry: SanitizedAiErrorEntry = {
    timestamp: new Date().toISOString(),
    model,
    reasonCode,
    message: sanitizeErrorText(message),
  };
  recentAiErrors.unshift(entry);
  if (recentAiErrors.length > 30) recentAiErrors.pop();
  console.error(`[Gemini SafeLog] model=${model} code=${reasonCode} msg="${entry.message}"`);
  recordRuntimeTechnicalEvent({
    level: 'error',
    source: 'ai',
    code: reasonCode,
    message: `${model}: ${entry.message}`,
  });
  void writeSystemLogIfConfigured({
    company_id: null,
    level: 'error',
    source: 'ai',
    reason_code: reasonCode,
    message: entry.message,
    details: { model },
  });
}

function getGenAIClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  return new GoogleGenAI({
    apiKey: apiKey || '',
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) =>
      setTimeout(() => reject(new Error(`Timeout after ${timeoutMs}ms`)), timeoutMs)
    ),
  ]);
}

class GeminiUnavailableError extends Error {
  reasonCode: string;
  constructor(reasonCode: string, message: string) {
    super(message);
    this.reasonCode = reasonCode;
  }
}

interface GeminiUsageMetadata {
  promptTokenCount?: number;
  candidatesTokenCount?: number;
  totalTokenCount?: number;
}

async function generateContentWithRetryAndFallback(params: {
  contents: any;
  systemInstruction?: string;
  responseMimeType?: string;
}): Promise<{ text: string; modelUsed: string; usageMetadata: GeminiUsageMetadata | null }> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || !apiKey.trim()) {
    recordSafeAiError('none', 'API_KEY_MISSING', 'GEMINI_API_KEY is not configured in environment.');
    throw new GeminiUnavailableError('API_KEY_MISSING', 'Chave da API Gemini não configurada no servidor.');
  }

  const ai = getGenAIClient();
  let lastReasonCode = 'UPSTREAM_ERROR';

  for (const model of CANDIDATE_GEMINI_MODELS) {
    try {
      const response = await withTimeout(
        ai.models.generateContent({
          model,
          contents: params.contents,
          config: {
            ...(params.systemInstruction ? { systemInstruction: params.systemInstruction } : {}),
            ...(params.responseMimeType ? { responseMimeType: params.responseMimeType } : {}),
            ...(model === 'gemini-4-hydrogen' ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } } : {}),
          },
        }),
        12000
      );

      if (response.text) {
        const rawMeta = (response as any).usageMetadata;
        const usageMetadata: GeminiUsageMetadata | null = rawMeta
          ? {
              promptTokenCount: typeof rawMeta.promptTokenCount === 'number' ? rawMeta.promptTokenCount : undefined,
              candidatesTokenCount:
                typeof rawMeta.candidatesTokenCount === 'number' ? rawMeta.candidatesTokenCount : undefined,
              totalTokenCount: typeof rawMeta.totalTokenCount === 'number' ? rawMeta.totalTokenCount : undefined,
            }
          : null;
        return { text: response.text, modelUsed: model, usageMetadata };
      }

      lastReasonCode = 'EMPTY_RESPONSE';
      recordSafeAiError(model, lastReasonCode, 'Empty text returned by Gemini model.');
    } catch (err: any) {
      const safeMsg = sanitizeErrorText(err?.message);
      const isTimeout = safeMsg.includes('Timeout after');
      const status = err?.status || err?.code;
      lastReasonCode = isTimeout
        ? 'TIMEOUT'
        : status === 429 || safeMsg.includes('429')
        ? 'RATE_LIMITED'
        : status === 404 || safeMsg.includes('404')
        ? 'MODEL_UNAVAILABLE'
        : 'UPSTREAM_ERROR';

      recordSafeAiError(model, lastReasonCode, safeMsg);
    }
  }

  throw new GeminiUnavailableError(lastReasonCode, 'Serviço Gemini indisponível no momento.');
}

function trackAiCallUsage(params: {
  scopeId: string;
  persistToCompanyDb?: boolean;
  conversationId?: string | null;
  channelType: 'simulator' | 'web_widget' | 'inbox' | 'summary' | 'other';
  usageMetadata?: GeminiUsageMetadata | null;
  promptChars: number;
  replyChars: number;
  modelUsed: string | null;
  usedFallback: boolean;
  errorCode?: string | null;
}) {
  const calc = calculateTokenUsageAndCost({
    usageMetadata: params.usageMetadata,
    promptChars: params.promptChars,
    replyChars: params.replyChars,
    modelUsed: params.modelUsed,
    usedFallback: params.usedFallback,
  });

  recordRuntimeAiEvent({
    scopeId: params.scopeId,
    channelType: params.channelType,
    modelUsed: params.modelUsed,
    promptTokens: calc.promptTokens,
    candidatesTokens: calc.candidatesTokens,
    totalTokens: calc.totalTokens,
    measurementSource: calc.measurementSource,
    estimatedCostUsd: calc.estimatedCostUsd,
    usedFallback: params.usedFallback,
    errorCode: params.errorCode || null,
  });

  if (params.persistToCompanyDb) {
    void recordAiUsageEventIfConfigured({
      companyId: params.scopeId,
      conversationId: params.conversationId,
      channelType: params.channelType,
      modelUsed: params.modelUsed,
      promptTokens: calc.promptTokens,
      candidatesTokens: calc.candidatesTokens,
      totalTokens: calc.totalTokens,
      measurementSource: calc.measurementSource,
      estimatedCostUsd: calc.estimatedCostUsd,
      usedFallback: params.usedFallback,
      errorCode: params.errorCode || null,
    });
  }
}

// ============================================================================
// 4. TRANSPARENT LOCAL FALLBACK ENGINE (used only when Gemini fails)
// ============================================================================

function generateFallbackChatResponse(businessConfig: BusinessConfig, messages: any[]): any {
  const lastUserMsg = [...messages].reverse().find((m) => m.role === 'user')?.content?.toLowerCase() || '';

  let intent = 'INFORMAÇÃO';
  let leadScore = 'MORNO';
  let customerNeeds = 'Dúvidas e entendimento sobre as opções';
  let objectionDetected: string | null = null;
  let objectionStrategy: string | null = null;
  const recommendedProduct = businessConfig.nicho || 'Serviços Principais';
  let nextStep = 'Entender o objetivo principal do cliente';
  let isWarmSignal = false;
  let requiresHumanHandover = false;
  let reply = '';
  let suggestedQuickReplies = ['Quero saber mais', 'Falar com atendente'];

  if (lastUserMsg.includes('caro') || lastUserMsg.includes('puxado') || lastUserMsg.includes('desconto')) {
    intent = 'COMPARAÇÃO';
    leadScore = 'MORNO';
    objectionDetected = 'Preço / Valor';
    objectionStrategy = 'Validação empática da expectativa de investimento antes de argumentar';
    customerNeeds = 'Avaliação de custo-benefício e condições flexíveis';
    nextStep = 'Verificar expectativa de orçamento';
    reply = `Entendo perfeitamente. 😊\n\nO valor ficou acima do que você estava planejando investir no momento?`;
    suggestedQuickReplies = ['Ficou um pouco acima', 'Gostaria de parcelar'];
  } else if (lastUserMsg.includes('pensar') || lastUserMsg.includes('depois')) {
    intent = 'INTERESSE';
    leadScore = 'MORNO';
    objectionDetected = 'Vou pensar';
    objectionStrategy = 'Esclarecimento acolhedor sem pressão comercial';
    customerNeeds = 'Tempo para análise e esclarecimento de pontos críticos';
    nextStep = 'Identificar ponto específico para ajudar na decisão';
    reply = `Sem problemas! É importante avaliar com calma. 😊\n\nQual é o principal ponto que você gostaria de analisar antes de decidir?`;
    suggestedQuickReplies = ['Quero ver a garantia', 'Falar com atendente'];
  } else if (lastUserMsg.includes('humano') || lastUserMsg.includes('atendente') || lastUserMsg.includes('pessoa') || lastUserMsg.includes('falar com')) {
    intent = 'INFORMAÇÃO';
    leadScore = 'QUENTE';
    requiresHumanHandover = true;
    customerNeeds = 'Atendimento personalizado com especialista humano';
    nextStep = 'Encaminhar para contato no WhatsApp';
    reply = `Com certeza! Estou te transferindo agora mesmo para nosso atendimento especializado com **${businessConfig.atendimentoHumano || 'nossa equipe'}**.\n\nVocê também pode nos chamar diretamente pelo WhatsApp: **${businessConfig.whatsapp}**.`;
    suggestedQuickReplies = ['Abrir WhatsApp'];
  } else if (lastUserMsg.includes('comprar') || lastUserMsg.includes('fechar') || lastUserMsg.includes('pagar') || lastUserMsg.includes('pix') || lastUserMsg.includes('agendar') || lastUserMsg.includes('quero fazer') || lastUserMsg.includes('horário')) {
    intent = 'PRONTO PARA COMPRAR';
    leadScore = 'PRONTO';
    isWarmSignal = true;
    customerNeeds = 'Finalização de compra ou agendamento imediato';
    nextStep = 'Enviar link de pagamento ou confirmação';
    reply = `Perfeito! 😊 Vou te ajudar com o próximo passo.\n\n${businessConfig.linkPagamento ? `Você pode prosseguir diretamente pelo link seguro: ${businessConfig.linkPagamento}\n\n` : ''}Podemos confirmar seus dados para agendamento?`;
    suggestedQuickReplies = ['Confirmar dados', 'Ver formas de pagamento'];
  } else if (lastUserMsg.includes('preço') || lastUserMsg.includes('quanto') || lastUserMsg.includes('valor') || lastUserMsg.includes('custa') || lastUserMsg.includes('tabela')) {
    intent = 'INTENÇÃO DE COMPRA';
    leadScore = 'QUENTE';
    isWarmSignal = true;
    customerNeeds = 'Consulta direta de valores e opções';
    nextStep = 'Apresentar valor e perguntar interesse em entender o procedimento';
    reply = `Nossas opções na **${businessConfig.nomeEmpresa}** são:\n\n${businessConfig.precos || 'Temos opções personalizadas para cada caso.'}\n\nQuer que eu te explique como funciona?`;
    suggestedQuickReplies = ['Sim, como funciona?', 'Quais as formas de pagamento?'];
  } else if (lastUserMsg.includes('garantia') || lastUserMsg.includes('seguro') || lastUserMsg.includes('confiança')) {
    intent = 'INFORMAÇÃO';
    leadScore = 'MORNO';
    customerNeeds = 'Segurança e garantias do serviço/produto';
    nextStep = 'Esclarecer garantias e verificar dúvidas';
    reply = `Sua tranquilidade é nossa prioridade!\n\n🛡️ **Nossa Garantia:** ${businessConfig.garantias || 'Garantia total de satisfação e conformidade.'}\n\nFicou alguma dúvida sobre como funciona a cobertura?`;
    suggestedQuickReplies = ['Ficou claro, obrigado', 'Quero agendar'];
  } else {
    reply = `Olá! Seja bem-vindo(a) à **${businessConfig.nomeEmpresa}**! 😊\n\nNo momento estamos operando em modo de contingência simplificado. Você gostaria de saber preços, garantias ou falar com um atendente?`;
    suggestedQuickReplies = ['Ver preços', 'Falar com atendente'];
  }

  return {
    reply,
    analysis: {
      intent,
      leadScore,
      customerNeeds,
      objectionDetected,
      objectionStrategy,
      recommendedProduct,
      nextStep,
      isWarmSignal,
      requiresHumanHandover,
      handoverReason: requiresHumanHandover ? 'Solicitação de atendimento humano' : null,
      suggestedQuickReplies,
      extractedLeadData: {
        productInterest: recommendedProduct,
      },
    },
  };
}

// ============================================================================
// 5. MESSAGE VALIDATION HELPERS
// ============================================================================

const MAX_MESSAGES_PER_CHAT = 30;
const MAX_SINGLE_MESSAGE_CHARS = 2000;
const MAX_TOTAL_CHAT_CHARS = 15000;

function validateMessagesArray(
  messages: unknown,
  maxItems: number
): { valid: true; normalized: Array<{ role: 'user' | 'assistant'; content: string }> } | { valid: false; error: string } {
  if (!Array.isArray(messages) || messages.length === 0) {
    return { valid: false, error: 'O histórico de mensagens é obrigatório e deve conter ao menos 1 mensagem.' };
  }
  if (messages.length > maxItems) {
    return { valid: false, error: `Limite excedido: máximo de ${maxItems} mensagens por requisição.` };
  }

  const normalized: Array<{ role: 'user' | 'assistant'; content: string }> = [];
  let totalChars = 0;

  for (const item of messages) {
    if (!item || typeof item !== 'object') {
      return { valid: false, error: 'Formato de mensagem inválido.' };
    }
    const role = (item as any).role;
    const content = (item as any).content;

    if (role !== 'user' && role !== 'assistant') {
      return { valid: false, error: 'Papel (role) de mensagem não permitido. Use apenas user ou assistant.' };
    }
    if (typeof content !== 'string' || !content.trim()) {
      return { valid: false, error: 'Conteúdo da mensagem deve ser texto não vazio.' };
    }
    if (content.length > MAX_SINGLE_MESSAGE_CHARS) {
      return {
        valid: false,
        error: `Mensagem excede o limite de ${MAX_SINGLE_MESSAGE_CHARS} caracteres.`,
      };
    }

    totalChars += content.length;
    if (totalChars > MAX_TOTAL_CHAT_CHARS) {
      return {
        valid: false,
        error: `Tamanho total da conversa excede o limite de ${MAX_TOTAL_CHAT_CHARS} caracteres.`,
      };
    }

    normalized.push({ role, content: content.trim() });
  }

  return { valid: true, normalized };
}

// ============================================================================
// 6. SSRF PROTECTION FOR WEBHOOK DISPATCH (IPv4, IPv6, DNS & Redirect Guard)
// ============================================================================

function ipv4ToInt(ip: string): number {
  const parts = ip.split('.').map(Number);
  return (((parts[0] << 24) >>> 0) + ((parts[1] << 16) >>> 0) + ((parts[2] << 8) >>> 0) + (parts[3] >>> 0)) >>> 0;
}

function isBlockedIpv4(ip: string): boolean {
  const parts = ip.split('.');
  if (parts.length !== 4 || parts.some((p) => !/^\d+$/.test(p) || Number(p) < 0 || Number(p) > 255)) {
    return true;
  }
  const num = ipv4ToInt(ip);
  const inRange = (startIp: string, maskBits: number) => {
    const start = ipv4ToInt(startIp);
    const mask = maskBits === 0 ? 0 : (~((1 << (32 - maskBits)) - 1)) >>> 0;
    return (num & mask) === (start & mask);
  };

  return (
    inRange('0.0.0.0', 8) ||       // Current network
    inRange('10.0.0.0', 8) ||      // RFC1918 Private
    inRange('100.64.0.0', 10) ||   // CGNAT
    inRange('127.0.0.0', 8) ||     // Loopback
    inRange('169.254.0.0', 16) ||  // Link-local / Cloud Metadata
    inRange('172.16.0.0', 12) ||   // RFC1918 Private
    inRange('192.0.0.0', 24) ||    // IETF Protocol Assignments
    inRange('192.0.2.0', 24) ||    // TEST-NET-1
    inRange('192.168.0.0', 16) ||  // RFC1918 Private
    inRange('198.18.0.0', 15) ||   // Benchmarking
    inRange('198.51.100.0', 24) || // TEST-NET-2
    inRange('203.0.113.0', 24) ||  // TEST-NET-3
    inRange('224.0.0.0', 4) ||     // Multicast
    inRange('240.0.0.0', 4)        // Reserved / Broadcast
  );
}

function expandIpv6(ip: string): string[] | null {
  const clean = ip.split('%')[0].toLowerCase();
  if (clean.includes('.')) {
    // Handle IPv4-embedded IPv6 such as ::ffff:127.0.0.1
    const lastColon = clean.lastIndexOf(':');
    if (lastColon === -1) return null;
    const ipv4Part = clean.slice(lastColon + 1);
    const parts = ipv4Part.split('.').map(Number);
    if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) return null;
    const hi = ((parts[0] << 8) | parts[1]).toString(16);
    const lo = ((parts[2] << 8) | parts[3]).toString(16);
    return expandIpv6(`${clean.slice(0, lastColon)}:${hi}:${lo}`);
  }

  const halves = clean.split('::');
  if (halves.length > 2) return null;

  const left = halves[0] ? halves[0].split(':') : [];
  const right = halves[1] ? halves[1].split(':') : [];
  const missing = 8 - (left.length + right.length);
  if ((halves.length === 1 && missing !== 0) || missing < 0) return null;

  const full = [...left, ...Array(missing).fill('0'), ...right];
  if (full.length !== 8) return null;

  return full.map((h) => h.padStart(4, '0'));
}

function isBlockedIp(ip: string): boolean {
  const cleanIp = ip.trim().replace(/^\[|\]$/g, '');
  const ipVersion = net.isIP(cleanIp);
  if (ipVersion === 4) {
    return isBlockedIpv4(cleanIp);
  }
  if (ipVersion === 6) {
    const groups = expandIpv6(cleanIp);
    if (!groups) return true;

    const hex = groups.join('');
    // :: (unspecified) or ::1 (loopback)
    if (hex === '00000000000000000000000000000000' || hex === '00000000000000000000000000000001') {
      return true;
    }

    // IPv4-mapped ::ffff:0:0/96 or ::/96 compatible
    const prefix96 = groups.slice(0, 6).join('');
    if (prefix96 === '00000000000000000000ffff' || prefix96 === '000000000000000000000000') {
      const hi = parseInt(groups[6], 16);
      const lo = parseInt(groups[7], 16);
      const v4 = `${(hi >> 8) & 0xff}.${hi & 0xff}.${(lo >> 8) & 0xff}.${lo & 0xff}`;
      return isBlockedIpv4(v4);
    }

    const firstByte = parseInt(groups[0].slice(0, 2), 16);
    const first10Bits = parseInt(groups[0].slice(0, 3), 16) >> 2;

    // fc00::/7 (Unique Local Addresses)
    if ((firstByte & 0xfe) === 0xfc) return true;
    // fe80::/10 (Link-Local)
    if ((first10Bits & 0x3ff) === 0x3fa || groups[0].startsWith('fe8') || groups[0].startsWith('fe9') || groups[0].startsWith('fea') || groups[0].startsWith('feb')) {
      return true;
    }
    // ff00::/8 (Multicast)
    if (firstByte === 0xff) return true;

    return false;
  }
  return true;
}

function isBlockedHostname(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/\.$/, '').replace(/^\[|\]$/g, '');
  if (!host) return true;

  if (
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host.endsWith('.localdomain') ||
    host === 'metadata' ||
    host === 'metadata.google.internal' ||
    host === '169.254.169.254' ||
    host === '0.0.0.0'
  ) {
    return true;
  }

  if (net.isIP(host)) {
    return isBlockedIp(host);
  }

  return false;
}

async function resolveAndValidateTargetUrl(rawUrl: string): Promise<{
  url: URL;
  validatedIp: string;
  ipFamily: 4 | 6;
}> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error('URL do webhook malformada.');
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Protocolo não permitido. Utilize apenas http:// ou https://.');
  }

  if (process.env.NODE_ENV === 'production' && parsed.protocol !== 'https:') {
    throw new Error('Em ambiente de produção, apenas URLs HTTPS são permitidas para webhooks.');
  }

  if (parsed.username || parsed.password) {
    throw new Error('Credenciais embutidas na URL não são permitidas.');
  }

  const hostname = parsed.hostname.replace(/^\[|\]$/g, '');
  if (isBlockedHostname(hostname)) {
    throw new Error('Destino de webhook bloqueado: endereço local, privado ou interno não permitido.');
  }

  if (net.isIP(hostname)) {
    if (isBlockedIp(hostname)) {
      throw new Error('Destino de webhook bloqueado: endereço IP privado, loopback ou reservado.');
    }
    return {
      url: parsed,
      validatedIp: hostname,
      ipFamily: net.isIP(hostname) === 6 ? 6 : 4,
    };
  }

  let records: Array<{ address: string; family: number }>;
  try {
    records = await dns.lookup(hostname, { all: true, verbatim: true });
  } catch {
    throw new Error('Não foi possível resolver o DNS do destino informado.');
  }

  if (!records || records.length === 0) {
    throw new Error('Nenhum endereço IP retornado pelo DNS para o destino informado.');
  }

  for (const rec of records) {
    if (isBlockedIp(rec.address)) {
      throw new Error('Destino de webhook bloqueado: DNS resolveu para endereço privado, local ou reservado.');
    }
  }

  const chosen = records[0];
  return {
    url: parsed,
    validatedIp: chosen.address,
    ipFamily: chosen.family === 6 ? 6 : 4,
  };
}

function performPinnedHttpRequest(params: {
  url: URL;
  validatedIp: string;
  ipFamily: 4 | 6;
  headers: Record<string, string>;
  body: string;
  timeoutMs: number;
}): Promise<{ statusCode: number; statusMessage: string; location?: string; bodyText: string }> {
  return new Promise((resolve, reject) => {
    const isHttps = params.url.protocol === 'https:';
    const transport = isHttps ? https : http;
    const defaultPort = isHttps ? 443 : 80;
    const port = params.url.port ? Number(params.url.port) : defaultPort;

    const req = transport.request(
      {
        hostname: params.url.hostname,
        port,
        path: `${params.url.pathname}${params.url.search}`,
        method: 'POST',
        headers: {
          ...params.headers,
          'Content-Length': String(Buffer.byteLength(params.body, 'utf8')),
        },
        lookup: (_hostname, _opts, cb) => {
          cb(null, params.validatedIp, params.ipFamily);
        },
        ...(isHttps ? { servername: params.url.hostname } : {}),
      },
      (res) => {
        const chunks: Buffer[] = [];
        let totalBytes = 0;

        res.on('data', (chunk: Buffer) => {
          if (totalBytes < 8192) {
            chunks.push(chunk);
            totalBytes += chunk.length;
          }
        });

        res.on('end', () => {
          const locationHeader = Array.isArray(res.headers.location)
            ? res.headers.location[0]
            : res.headers.location;
          resolve({
            statusCode: res.statusCode || 500,
            statusMessage: res.statusMessage || '',
            location: locationHeader,
            bodyText: Buffer.concat(chunks).toString('utf8').slice(0, 400),
          });
        });
      }
    );

    req.setTimeout(params.timeoutMs, () => {
      req.destroy(new Error('Timeout ao aguardar resposta do webhook (7s).'));
    });

    req.on('error', (err) => reject(err));
    req.write(params.body);
    req.end();
  });
}

async function safeDispatchWebhook(params: {
  initialUrl: string;
  headers: Record<string, string>;
  body: string;
}): Promise<{ statusCode: number; statusMessage: string; bodyText: string }> {
  const MAX_REDIRECTS = 2;
  let currentUrl = params.initialUrl;

  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const target = await resolveAndValidateTargetUrl(currentUrl);
    const response = await performPinnedHttpRequest({
      url: target.url,
      validatedIp: target.validatedIp,
      ipFamily: target.ipFamily,
      headers: params.headers,
      body: params.body,
      timeoutMs: 7000,
    });

    const isRedirect = [301, 302, 303, 307, 308].includes(response.statusCode);
    if (!isRedirect) {
      return response;
    }

    if (!response.location) {
      throw new Error('Redirecionamento HTTP sem cabeçalho Location.');
    }
    if (hop === MAX_REDIRECTS) {
      throw new Error('Limite máximo de redirecionamentos atingido no webhook.');
    }

    // Resolve relative Location against current URL, then loop to fully re-validate DNS/IP
    currentUrl = new URL(response.location, target.url).toString();
  }

  throw new Error('Falha inesperada no envio do webhook.');
}

// ============================================================================
// 7. API ROUTES
// ============================================================================

function handleTenantRouteError(res: Response, err: any, fallbackMessage: string) {
  if (err instanceof TenantAccessError) {
    return res.status(err.statusCode).json({
      code: err.code,
      error: err.message,
    });
  }
  const safeMsg = sanitizeErrorText(err?.message);
  recordRuntimeTechnicalEvent({
    level: 'error',
    source: 'server',
    code: 'INTERNAL_SERVER_ERROR',
    message: safeMsg || fallbackMessage,
  });
  return res.status(500).json({
    code: 'INTERNAL_SERVER_ERROR',
    error: fallbackMessage || safeMsg || 'Erro interno no servidor.',
  });
}

async function resolveTargetBusinessConfigForAi(
  req: Request
): Promise<{ config: BusinessConfig; isRealCompany: boolean } | { status: number; code: string; error: string }> {
  const { businessId, companyId } = req.body || {};

  if (companyId !== undefined && companyId !== null && String(companyId).trim() !== '') {
    const dbStatus = getSupabaseStatus();
    if (!dbStatus.configured) {
      return {
        status: 503,
        code: 'SUPABASE_AUTH_NOT_CONFIGURED',
        error: 'Autenticação e empresas reais aguardam configuração do Supabase no servidor.',
      };
    }

    const token = extractBearerToken(req);
    if (!token) {
      return {
        status: 401,
        code: 'UNAUTHENTICATED',
        error: 'Autenticação obrigatória para operar o agente de uma empresa cadastrada.',
      };
    }

    try {
      const profile = await resolveSessionProfile(token);
      const actor = buildActorFromProfile(profile);
      const scope = assertCompanyScope(actor, String(companyId), ['company_admin', 'company_agent']);
      const limitCheck = await checkCompanyAiLimitBeforeCall(scope.companyId);
      if (!limitCheck.allowed) {
        return {
          status: limitCheck.code === 'COMPANY_USAGE_LIMIT_REACHED' ? 429 : 403,
          code: limitCheck.code || 'COMPANY_BLOCKED',
          error: limitCheck.reason || 'Operação indisponível para esta empresa.',
        };
      }
      const agentCfg = await getActiveAgentConfigForCompany(actor, token, scope.companyId);
      if (!agentCfg || !agentCfg.business_data) {
        return {
          status: 404,
          code: 'AGENT_CONFIG_NOT_FOUND',
          error: 'Configuração ativa do atendente não encontrada para esta empresa.',
        };
      }
      if (!agentCfg.is_active) {
        return {
          status: 403,
          code: 'AGENT_INACTIVE',
          error: 'O atendente desta empresa está pausado/desativado.',
        };
      }
      return { config: { ...agentCfg.business_data, id: scope.companyId }, isRealCompany: true };
    } catch (err: any) {
      if (err instanceof TenantAccessError) {
        return { status: err.statusCode, code: err.code, error: err.message };
      }
      return {
        status: 403,
        code: 'TENANT_RESOLUTION_FAILED',
        error: 'Não foi possível validar acesso à empresa informada.',
      };
    }
  }

  if (isSandboxDisabled()) {
    return {
      status: 403,
      code: 'SANDBOX_DISABLED_IN_PRODUCTION',
      error: 'Modo sandbox desativado neste ambiente. Informe um companyId autenticado.',
    };
  }

  const sandboxConfig = resolveBusinessConfigById(businessId);
  if (!sandboxConfig) {
    return {
      status: 404,
      code: 'CONFIG_NOT_FOUND',
      error: 'Empresa/configuração não encontrada no servidor. Selecione um modelo oficial ou salve a base de testes novamente.',
    };
  }
  return { config: sandboxConfig, isRealCompany: false };
}

// Health check for Railway (no auth, no same-origin guard, rate limited)
const healthRateLimiter = createRateLimiter({ windowMs: 60_000, maxRequests: 60, name: 'health' });

app.get('/api/health', healthRateLimiter, (req, res) => {
  const ip = getClientIp({
    headers: req.headers as Record<string, string | string[] | undefined>,
    remoteAddress: req.socket.remoteAddress,
    reqIp: req.ip,
    onVercel: Boolean(process.env.VERCEL),
    trustedProxyHops: Number(process.env.TRUSTED_PROXY_HOPS) || 0,
  });
  return res.json({ status: 'ok', ip });
});

// Sanitized technical health snapshot (requires SuperAdmin in production or configured Supabase)
app.get('/api/system/health-runtime', sameOriginTestGuard, guardDiagnosticRoute, (_req, res) => {
  const dbStatus = getSupabaseStatus();
  const aiConfigured = Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim());
  return res.json(
    getRuntimeSystemHealthSnapshot({
      dbStatus,
      aiConfigured,
      recentAiErrors,
    })
  );
});

// Phase 2-8 read-only architecture & Supabase readiness inspection (requires SuperAdmin in production or configured Supabase)
app.get('/api/architecture/db-status', sameOriginTestGuard, guardDiagnosticRoute, (_req, res) => {
  res.json({
    database: getSupabaseStatus(),
    schemaTables: [
      'platform_profiles',
      'companies',
      'company_members',
      'agent_configs',
      'contacts',
      'channels',
      'conversations',
      'messages',
      'leads',
      'handovers',
      'webhook_configs',
      'webhook_logs',
      'system_logs',
      'conversation_crm_notes',
      'lgpd_erasure_logs',
      'commercial_plans',
      'ai_usage_events',
      'payment_records',
      'support_requests',
    ],
    roles: ['superadmin_nech', 'company_admin', 'company_agent', 'company_viewer'],
    migrationsPresent: [
      '001_initial_multitenant_schema.sql',
      '002_rls_policies_and_roles.sql',
      '004_fase4_lgpd_and_fase5_inbox.sql',
      '006_fase6_web_widget_channel.sql',
      '007_fase7_monitoring_commercial_and_support.sql',
      '009_fase8_security_and_inbox_fixes.sql',
    ],
    verificationScriptsPresent: [
      '003_isolation_verification_tests.sql',
      '005_fase4_fase5_verification_tests.sql',
      '008_fase7_isolation_and_commercial_tests.sql',
    ],
    isolationGuarantees: {
      compositeTenantForeignKeys: true,
      forcedRowLevelSecurity: true,
      serverSideScopeGuard: true,
      atRestSecretEncryption: 'AES-256-GCM',
    },
  });
});

// ============================================================================
// 7A. SUPABASE AUTH ROUTES (No fake users/passwords; server-mediated JWT)
// ============================================================================

app.get('/api/auth/status', sameOriginTestGuard, (_req, res) => {
  return res.json(getAuthStatusInfo());
});

app.post('/api/auth/login', sameOriginTestGuard, authRateLimiter, async (req, res) => {
  const { email, password } = req.body || {};
  if (typeof email !== 'string' || !email.includes('@') || email.length > 200) {
    return res.status(400).json({ code: 'INVALID_EMAIL', error: 'Informe um e-mail válido.' });
  }
  if (typeof password !== 'string' || password.length < 6 || password.length > 256) {
    return res.status(400).json({ code: 'INVALID_PASSWORD', error: 'Informe uma senha válida (mínimo 6 caracteres).' });
  }

  try {
    const session = await signInWithSupabasePassword(email, password);
    // Refresh token vai só no cookie HttpOnly; nunca no JSON devolvido ao front.
    const { refreshToken, ...frontendSession } = session;
    res.setHeader('Set-Cookie', buildRefreshCookie(refreshToken, process.env.NODE_ENV === 'production'));
    return res.json(frontendSession);
  } catch (err: any) {
    return handleTenantRouteError(res, err, 'Falha na autenticação.');
  }
});

app.get('/api/auth/me', sameOriginTestGuard, requireAuth, (req, res) => {
  return res.json({ profile: req.authContext!.profile });
});

// POST /api/auth/refresh - renova o access token usando o cookie HttpOnly nech_rt
// Mesmos guards do login: sameOriginTestGuard + authRateLimiter
app.post('/api/auth/refresh', sameOriginTestGuard, authRateLimiter, async (req, res) => {
  const isProduction = process.env.NODE_ENV === 'production';
  const refreshToken = parseCookieHeader(req.headers.cookie, REFRESH_COOKIE_NAME);

  if (!refreshToken) {
    // Visitante sem sessão: 401 silencioso, sem detalhes e sem log de erro.
    return res.status(401).json({ code: 'NO_REFRESH_TOKEN', error: 'Sem sessão.' });
  }

  try {
    const session = await refreshSupabaseSession(refreshToken);
    // O Supabase troca o refresh token a cada uso: grava o novo no cookie.
    const { refreshToken: newRefreshToken, ...frontendSession } = session;
    res.setHeader('Set-Cookie', buildRefreshCookie(newRefreshToken, isProduction));
    return res.json(frontendSession);
  } catch (err: any) {
    // Qualquer falha: apaga o cookie e responde 401/403 (nunca 500).
    res.setHeader('Set-Cookie', buildClearRefreshCookie(isProduction));
    if (err instanceof TenantAccessError && (err.statusCode === 401 || err.statusCode === 403 || err.statusCode === 503)) {
      return res.status(err.statusCode).json({ code: err.code, error: err.message });
    }
    return res.status(401).json({ code: 'INVALID_OR_EXPIRED_TOKEN', error: 'Sessão expirada. Faça login novamente.' });
  }
});

// POST /api/auth/logout - SEMPRE apaga o cookie, mesmo com token expirado/inválido (sem requireAuth)
// Tenta revogar a sessão no Supabase (best effort) se houver token Bearer
app.post('/api/auth/logout', sameOriginTestGuard, async (req, res) => {
  res.setHeader('Set-Cookie', buildClearRefreshCookie(process.env.NODE_ENV === 'production'));

  const token = extractBearerToken(req);
  if (token) {
    try {
      await getSupabaseAdminClient().auth.admin.signOut(token, 'local');
    } catch {
      // Engole qualquer erro: token vencido/inválido, Supabase não configurado, etc.
      // Nunca impede a limpeza do cookie nem muda o JSON de resposta.
    }
  }

  return res.json({ success: true });
});

// ============================================================================
// 7B. CENTRAL NECHLABS ADMIN PANEL ROUTES (SuperAdmin only)
// ============================================================================

app.get('/api/central/overview', sameOriginTestGuard, requireAuth, requireSuperAdmin, async (req, res) => {
  try {
    const overview = await getCentralOverviewForSuperAdmin(
      req.authContext!.actor,
      req.authContext!.accessToken
    );
    return res.json(overview);
  } catch (err: any) {
    return handleTenantRouteError(res, err, 'Erro ao carregar visão geral do Painel Central Nech Flow.');
  }
});

app.post('/api/central/companies', sameOriginTestGuard, configRateLimiter, requireAuth, requireSuperAdmin, async (req, res) => {
  try {
    const result = await createCompanyWithAdminLogin(
      req.authContext!.actor,
      req.authContext!.accessToken,
      req.body || {}
    );
    res.setHeader('Cache-Control', 'no-store');
    return res.status(201).json(result);
  } catch (err: any) {
    return handleTenantRouteError(res, err, 'Erro ao criar empresa.');
  }
});

app.patch('/api/central/companies/:companyId', sameOriginTestGuard, requireAuth, requireSuperAdmin, async (req, res) => {
  try {
    const updated = await updateCompanyAdmin(
      req.authContext!.actor,
      req.authContext!.accessToken,
      req.params.companyId,
      req.body || {}
    );
    // Vale na hora: o SuperAdmin acabou de mudar os módulos.
    clearModulesCache(req.params.companyId);
    return res.json({ company: updated });
  } catch (err: any) {
    return handleTenantRouteError(res, err, 'Erro ao atualizar empresa.');
  }
});

app.post('/api/central/companies/:companyId/reset-admin-password', sameOriginTestGuard, configRateLimiter, requireAuth, requireSuperAdmin, async (req, res) => {
  try {
    const result = await resetCompanyAdminPasswordAsSuperAdmin(
      req.authContext!.actor,
      req.authContext!.accessToken,
      req.params.companyId,
      req.body || {}
    );
    res.setHeader('Cache-Control', 'no-store');
    return res.json(result);
  } catch (err: any) {
    return handleTenantRouteError(res, err, 'Erro ao redefinir a senha.');
  }
});

// Phase 7 SuperAdmin monitoring, plans, manual payments, support & system health routes
app.get('/api/central/system-health', sameOriginTestGuard, requireAuth, requireSuperAdmin, async (_req, res) => {
  try {
    const dbStatus = getSupabaseStatus();
    const aiConfigured = Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim());
    return res.json(
      getRuntimeSystemHealthSnapshot({
        dbStatus,
        aiConfigured,
        recentAiErrors,
      })
    );
  } catch (err: any) {
    return handleTenantRouteError(res, err, 'Erro ao consultar saúde técnica do sistema.');
  }
});

app.get('/api/central/companies/:companyId/monitoring', sameOriginTestGuard, requireAuth, requireSuperAdmin, async (req, res) => {
  try {
    const detail = await getCompanyDetailedMonitoringForSuperAdmin(
      req.authContext!.actor,
      req.authContext!.accessToken,
      req.params.companyId
    );
    return res.json(detail);
  } catch (err: any) {
    return handleTenantRouteError(res, err, 'Erro ao consultar detalhamento da empresa.');
  }
});

app.get('/api/central/plans', sameOriginTestGuard, requireAuth, requireSuperAdmin, async (req, res) => {
  try {
    const plans = await listCommercialPlansAdmin(
      req.authContext!.actor,
      req.authContext!.accessToken
    );
    return res.json({ plans });
  } catch (err: any) {
    return handleTenantRouteError(res, err, 'Erro ao listar planos comerciais.');
  }
});

app.patch('/api/central/plans/:planId', sameOriginTestGuard, requireAuth, requireSuperAdmin, async (req, res) => {
  try {
    const plan = await updateCommercialPlanAdmin(
      req.authContext!.actor,
      req.authContext!.accessToken,
      req.params.planId,
      req.body || {}
    );
    return res.json({ plan });
  } catch (err: any) {
    return handleTenantRouteError(res, err, 'Erro ao atualizar plano comercial.');
  }
});

app.get('/api/central/module-prices', sameOriginTestGuard, requireAuth, requireSuperAdmin, async (req, res) => {
  try {
    const prices = await listModulePricesAdmin(req.authContext!.actor, req.authContext!.accessToken);
    return res.json({ prices });
  } catch (err: any) {
    return handleTenantRouteError(res, err, 'Erro ao listar os preços dos módulos.');
  }
});

app.patch('/api/central/module-prices/:moduleKey', sameOriginTestGuard, requireAuth, requireSuperAdmin, async (req, res) => {
  try {
    const price = await updateModulePriceAdmin(
      req.authContext!.actor,
      req.authContext!.accessToken,
      req.params.moduleKey,
      req.body
    );
    return res.json({ price });
  } catch (err: any) {
    return handleTenantRouteError(res, err, 'Erro ao atualizar o preço do módulo.');
  }
});

app.post('/api/central/companies/:companyId/payments', sameOriginTestGuard, requireAuth, requireSuperAdmin, async (req, res) => {
  try {
    const record = await createCompanyPaymentRecordAdmin(
      req.authContext!.actor,
      req.authContext!.accessToken,
      req.params.companyId,
      req.body || {}
    );
    return res.status(201).json({ payment: record });
  } catch (err: any) {
    return handleTenantRouteError(res, err, 'Erro ao registrar pagamento manual.');
  }
});

app.patch('/api/central/payments/:paymentId', sameOriginTestGuard, requireAuth, requireSuperAdmin, async (req, res) => {
  try {
    const payment = await updatePaymentRecordAdmin(
      req.authContext!.actor,
      req.authContext!.accessToken,
      req.params.paymentId,
      req.body || {}
    );
    return res.json({ payment });
  } catch (err: any) {
    return handleTenantRouteError(res, err, 'Erro ao atualizar registro de pagamento.');
  }
});

app.get('/api/central/support-requests', sameOriginTestGuard, requireAuth, requireSuperAdmin, async (req, res) => {
  try {
    const requests = await listSupportRequestsAdmin(
      req.authContext!.actor,
      req.authContext!.accessToken
    );
    return res.json({ requests });
  } catch (err: any) {
    return handleTenantRouteError(res, err, 'Erro ao listar chamados de suporte.');
  }
});

app.patch('/api/central/support-requests/:requestId', sameOriginTestGuard, requireAuth, requireSuperAdmin, async (req, res) => {
  try {
    const request = await updateSupportRequestAdmin(
      req.authContext!.actor,
      req.authContext!.accessToken,
      req.params.requestId,
      req.body || {}
    );
    return res.json({ request });
  } catch (err: any) {
    return handleTenantRouteError(res, err, 'Erro ao responder chamado de suporte.');
  }
});

// ============================================================================
// 7B. PLATFORM LEADS — Leads públicos da demonstração (sem login) + Admin (SuperAdmin)
// ============================================================================

// POST /api/public/demo-lead — Público, com rate limit e honeypot
const demoLeadRateLimiter = createRateLimiter({ windowMs: 60_000, maxRequests: 5, name: 'demo_lead' });

app.post('/api/public/demo-lead', sameOriginTestGuard, demoLeadRateLimiter, async (req, res) => {
  try {
    const validation = validateDemoLeadInput(req.body);
    // Honeypot: website preenchido -> responde 200 OK sem salvar
    if (validation.error === 'HONEYPOT_TRIGGERED') {
      return res.json({ ok: true });
    }
    if (!validation.ok) {
      return res.status(400).json({ error: validation.error });
    }

    const lead = validation.sanitized!;

    // Usa service role para salvar (bypassa RLS)
    const adminClient = getSupabaseAdminClient();
    const { error } = await adminClient.from('platform_leads').insert({
      name: lead.name,
      whatsapp: lead.whatsapp,
      sector: lead.sector,
      team_size: lead.team_size ?? null,
      recommended_modules: lead.recommended_modules ?? [],
      message: lead.message ?? null,
      consent: lead.consent,
      status: 'new',
      source: 'demo',
    });

    if (error) {
      console.error('[demo-lead] Erro ao salvar lead:', error.message);
      return res.status(500).json({ error: 'Não foi possível registrar seu interesse. Tente novamente.' });
    }

    return res.json({ ok: true });
  } catch (err: any) {
    console.error('[demo-lead] Erro inesperado:', err?.message);
    return res.status(500).json({ error: 'Erro interno. Tente novamente.' });
  }
});

// GET /api/platform/demo-leads — Só SuperAdmin
app.get('/api/platform/demo-leads', sameOriginTestGuard, requireAuth, requireSuperAdmin, async (req, res) => {
  try {
    const adminClient = getSupabaseAdminClient();
    const { data, error } = await adminClient
      .from('platform_leads')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(200);

    if (error) {
      return res.status(500).json({ error: 'Erro ao buscar leads.' });
    }

    return res.json({ leads: data || [] });
  } catch (err: any) {
    console.error('[platform/demo-leads] Erro:', err?.message);
    return res.status(500).json({ error: 'Erro interno.' });
  }
});

// PATCH /api/platform/demo-leads/:id — Só SuperAdmin (muda status)
app.patch('/api/platform/demo-leads/:id', sameOriginTestGuard, requireAuth, requireSuperAdmin, async (req, res) => {
  try {
    // Valida UUID do parâmetro :id antes de consultar o banco
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
    if (!uuidRegex.test(req.params.id)) {
      return res.status(404).json({ error: 'Lead não encontrado.' });
    }

    const validation = validateUpdateLeadStatusInput(req.body);
    if (!validation.ok) {
      return res.status(400).json({ error: validation.error });
    }

    const { status } = validation.sanitized!;
    const adminClient = getSupabaseAdminClient();

    const { data, error } = await adminClient
      .from('platform_leads')
      .update({ status })
      .eq('id', req.params.id)
      .select()
      .single();

    if (error) {
      if (error.code === 'PGRST116') {
        return res.status(404).json({ error: 'Lead não encontrado.' });
      }
      return res.status(500).json({ error: 'Erro ao atualizar lead.' });
    }

    return res.json({ lead: data });
  } catch (err: any) {
    console.error('[platform/demo-leads PATCH] Erro:', err?.message);
    return res.status(500).json({ error: 'Erro interno.' });
  }
});

// ============================================================================
// 7C. ISOLATED PER-COMPANY WORKSPACE ROUTES (RLS + company_id + RBAC)
// ============================================================================

// ============================================================================
// Módulos por empresa (parte 2): o servidor recusa (403) as rotas de um módulo desligado.
// Vale para toda rota /api/companies/:companyId/... que o mapa de moduleGuard.ts liga a um módulo.
// Rotas livres passam direto. Empresa sem lista (padrão do setor) não é bloqueada aqui.
// ============================================================================
async function requireCompanyModule(req: Request, res: Response, next: NextFunction) {
  const required = moduleRequirementForRoute(req.method, req.path);
  if (!required) return next();

  // Valida a sessão antes (a rota não repete a validação). Sem sessão válida, responde 401 como a própria rota.
  return requireAuth(req, res, async () => {
    try {
      const companyId = String(req.params.companyId || '').trim();
      const actor = req.authContext!.actor;
      const isSuperAdmin = actor.globalRole === 'superadmin_nech';
      const isMember = actor.memberships.some((m) => m.companyId === companyId && m.isActive);
      // Quem não pertence à empresa não descobre nada sobre os módulos: a própria rota responde 403 de acesso.
      if (!isSuperAdmin && !isMember) return next();

      const cached = readModulesCache(companyId);
      let enabled = cached.value;
      if (!cached.hit) {
        enabled = await getCompanyEnabledModules(req.authContext!.accessToken, companyId);
        writeModulesCache(companyId, enabled);
      }

      if (!isAllowedByModules(enabled, required)) {
        return res.status(403).json({
          code: 'MODULE_DISABLED',
          error: 'Este módulo está desligado para esta empresa.',
          modules: required,
        });
      }
      return next();
    } catch (err: any) {
      if (err instanceof TenantAccessError) {
        return res.status(err.statusCode).json({ code: err.code, error: err.message });
      }
      // Não conseguiu conferir os módulos: por segurança, não libera.
      return res.status(503).json({
        code: 'MODULES_LOOKUP_FAILED',
        error: 'Não foi possível conferir os módulos desta empresa agora. Tente novamente.',
      });
    }
  });
}
app.use('/api/companies/:companyId', sameOriginTestGuard, requireCompanyModule);

app.get('/api/companies/:companyId/workspace', sameOriginTestGuard, requireAuth, async (req, res) => {
  try {
    const workspace = await getCompanyWorkspace(
      req.authContext!.actor,
      req.authContext!.accessToken,
      req.params.companyId
    );
    return res.json(workspace);
  } catch (err: any) {
    return handleTenantRouteError(res, err, 'Erro ao carregar espaço da empresa.');
  }
});

app.put('/api/companies/:companyId/agent-config', sameOriginTestGuard, configRateLimiter, requireAuth, async (req, res) => {
  try {
    const scope = assertCompanyScope(req.authContext!.actor, req.params.companyId, ['company_admin']);
    const validated = validateAndNormalizeSandboxConfig({
      ...(req.body?.businessData || req.body?.config || req.body),
      id: `sandbox_company_${scope.companyId.slice(0, 8)}`,
    });
    if ('error' in validated) {
      return res.status(400).json({ code: 'INVALID_AGENT_CONFIG', error: validated.error });
    }
    const cleanConfig: BusinessConfig = { ...validated.config, id: scope.companyId };
    const saved = await upsertAgentConfigForCompany(
      req.authContext!.actor,
      req.authContext!.accessToken,
      scope.companyId,
      cleanConfig
    );
    return res.json({ agentConfig: saved });
  } catch (err: any) {
    return handleTenantRouteError(res, err, 'Erro ao salvar configuração do atendente da empresa.');
  }
});

app.get('/api/companies/:companyId/leads', sameOriginTestGuard, requireAuth, async (req, res) => {
  try {
    const leads = await listLeadsForCompany(
      req.authContext!.actor,
      req.authContext!.accessToken,
      req.params.companyId
    );
    return res.json({ leads });
  } catch (err: any) {
    return handleTenantRouteError(res, err, 'Erro ao listar leads da empresa.');
  }
});

app.post('/api/companies/:companyId/leads', sameOriginTestGuard, requireAuth, async (req, res) => {
  try {
    const savedLead = await saveCompanyLead(
      req.authContext!.actor,
      req.authContext!.accessToken,
      req.params.companyId,
      req.body?.lead || req.body || {}
    );
    return res.status(201).json({ lead: savedLead });
  } catch (err: any) {
    return handleTenantRouteError(res, err, 'Erro ao salvar lead da empresa.');
  }
});

app.patch('/api/companies/:companyId/leads/:leadId/temperature', sameOriginTestGuard, leadMoveRateLimiter, requireAuth, async (req, res) => {
  const temperature = parseLeadTemperature(req.body?.temperature);
  if (!temperature) {
    return res.status(400).json({ code: 'INVALID_TEMPERATURE', error: 'Temperatura inválida.' });
  }
  try {
    await updateLeadTemperature(
      req.authContext!.actor,
      req.authContext!.accessToken,
      req.params.companyId,
      req.params.leadId,
      temperature
    );
    return res.json({ success: true });
  } catch (err: any) {
    return handleTenantRouteError(res, err, 'Erro ao mover o lead.');
  }
});

app.delete('/api/companies/:companyId/leads/:leadId', sameOriginTestGuard, requireAuth, async (req, res) => {
  try {
    await deleteCompanyLead(
      req.authContext!.actor,
      req.authContext!.accessToken,
      req.params.companyId,
      req.params.leadId
    );
    return res.json({ success: true });
  } catch (err: any) {
    return handleTenantRouteError(res, err, 'Erro ao remover lead da empresa.');
  }
});

app.get('/api/companies/:companyId/members', sameOriginTestGuard, requireAuth, async (req, res) => {
  try {
    const members = await listCompanyMembersForAdmin(
      req.authContext!.actor,
      req.authContext!.accessToken,
      req.params.companyId
    );
    return res.json({ members });
  } catch (err: any) {
    return handleTenantRouteError(res, err, 'Erro ao consultar equipe da empresa.');
  }
});

app.get('/api/companies/:companyId/team', sameOriginTestGuard, requireAuth, async (req, res) => {
  try {
    const team = await listCompanyTeam(
      req.authContext!.actor,
      req.authContext!.accessToken,
      req.params.companyId
    );
    return res.json(team);
  } catch (err: any) {
    return handleTenantRouteError(res, err, 'Erro ao consultar a equipe da empresa.');
  }
});

app.patch('/api/companies/:companyId/team/:memberId', sameOriginTestGuard, configRateLimiter, requireAuth, async (req, res) => {
  try {
    const member = await updateCompanyMember(
      req.authContext!.actor,
      req.authContext!.accessToken,
      req.params.companyId,
      req.params.memberId,
      req.body
    );
    return res.json(member);
  } catch (err: any) {
    return handleTenantRouteError(res, err, 'Erro ao atualizar membro da equipe.');
  }
});

app.get('/api/companies/:companyId/indicators/business', sameOriginTestGuard, requireAuth, async (req, res) => {
  try {
    const result = await getBusinessIndicators(
      req.authContext!.actor,
      req.authContext!.accessToken,
      req.params.companyId,
      req.query as Record<string, unknown>
    );
    return res.json(result);
  } catch (err: any) {
    return handleTenantRouteError(res, err, 'Erro ao consultar os indicadores do negócio.');
  }
});

app.get('/api/companies/:companyId/indicators/pending', sameOriginTestGuard, requireAuth, async (req, res) => {
  try {
    const result = await getPendingItems(
      req.authContext!.actor,
      req.authContext!.accessToken,
      req.params.companyId
    );
    return res.json(result);
  } catch (err: any) {
    return handleTenantRouteError(res, err, 'Erro ao consultar as pendências.');
  }
});

app.get('/api/companies/:companyId/indicators', sameOriginTestGuard, requireAuth, async (req, res) => {
  try {
    const indicators = await getCompanyIndicators(
      req.authContext!.actor,
      req.authContext!.accessToken,
      req.params.companyId
    );
    return res.json(indicators);
  } catch (err: any) {
    return handleTenantRouteError(res, err, 'Erro ao carregar indicadores da empresa.');
  }
});

app.post('/api/companies/:companyId/support-requests', sameOriginTestGuard, requireAuth, async (req, res) => {
  try {
    const created = await createCompanySupportRequest(
      req.authContext!.actor,
      req.authContext!.accessToken,
      req.params.companyId,
      req.body || {}
    );
    return res.status(201).json({ request: created });
  } catch (err: any) {
    return handleTenantRouteError(res, err, 'Erro ao enviar solicitação de suporte para a Nech Flow.');
  }
});

// ============================================================================
// 7D. FASE 4 — ENCRYPTED COMPANY WEBHOOKS & LGPD PROTECTION
// ============================================================================

app.get('/api/companies/:companyId/webhook-config', sameOriginTestGuard, requireAuth, async (req, res) => {
  try {
    const view = await getCompanyWebhookConfigSafe(
      req.authContext!.actor,
      req.authContext!.accessToken,
      req.params.companyId
    );
    return res.json(view);
  } catch (err: any) {
    return handleTenantRouteError(res, err, 'Erro ao carregar configuração de webhook da empresa.');
  }
});

app.put('/api/companies/:companyId/webhook-config', sameOriginTestGuard, configRateLimiter, requireAuth, async (req, res) => {
  try {
    const { enabled, url, secretToken, clearSecretToken, events } = req.body || {};
    if (url && typeof url === 'string' && url.trim()) {
      await resolveAndValidateTargetUrl(url.trim());
    }
    const saved = await upsertCompanyWebhookConfig(
      req.authContext!.actor,
      req.authContext!.accessToken,
      req.params.companyId,
      {
        enabled: Boolean(enabled),
        url: typeof url === 'string' ? url.trim() : '',
        secretToken: typeof secretToken === 'string' ? secretToken : undefined,
        clearSecretToken: Boolean(clearSecretToken),
        events: events || { leadClosed: true, leadQualified: true, humanHandover: true },
      }
    );
    return res.json(saved);
  } catch (err: any) {
    if (err instanceof TenantAccessError) {
      return handleTenantRouteError(res, err, 'Erro ao salvar webhook.');
    }
    const msg = sanitizeErrorText(err?.message);
    const isBlocked = msg.includes('bloqueado') || msg.includes('Protocolo') || msg.includes('HTTPS') || msg.includes('Credenciais');
    return res.status(isBlocked ? 403 : 400).json({ error: msg || 'Configuração de webhook inválida.' });
  }
});

app.post('/api/companies/:companyId/webhook-dispatch', sameOriginTestGuard, webhookRateLimiter, requireAuth, async (req, res) => {
  const { event, data } = req.body || {};
  if (!event || typeof event !== 'string' || !ALLOWED_WEBHOOK_EVENTS.has(event)) {
    return res.status(400).json({ success: false, statusCode: 400, error: 'Evento de webhook não permitido.', durationMs: 0 });
  }

  let resolvedCfg: Awaited<ReturnType<typeof resolveCompanyWebhookDispatchSecret>>;
  try {
    resolvedCfg = await resolveCompanyWebhookDispatchSecret(
      req.authContext!.actor,
      req.authContext!.accessToken,
      req.params.companyId
    );
  } catch (err: any) {
    return handleTenantRouteError(res, err, 'Erro ao carregar webhook da empresa.');
  }

  if (!resolvedCfg.url) {
    return res.status(400).json({ success: false, statusCode: 400, error: 'URL do webhook não configurada para esta empresa.', durationMs: 0 });
  }
  if (event !== 'lead.test' && !resolvedCfg.enabled) {
    return res.status(200).json({ success: true, skipped: true, statusCode: 200, durationMs: 0 });
  }

  const payloadString = JSON.stringify({
    event,
    timestamp: new Date().toISOString(),
    source: 'Nech Flow',
    companyId: req.params.companyId,
    data: data && typeof data === 'object' && !Array.isArray(data) ? data : {},
  });

  if (Buffer.byteLength(payloadString, 'utf8') > 32768) {
    return res.status(400).json({ success: false, statusCode: 400, error: 'Payload excede limite de 32KB.', durationMs: 0 });
  }

  const requestHeaders: Record<string, string> = {
    'Content-Type': 'application/json',
    'User-Agent': 'Nech Flow-Webhook/1.0',
  };
  if (resolvedCfg.secretToken) {
    requestHeaders['Authorization'] = `Bearer ${resolvedCfg.secretToken}`;
    requestHeaders['X-Webhook-Secret'] = resolvedCfg.secretToken;
  }

  const startTime = Date.now();
  try {
    const response = await safeDispatchWebhook({
      initialUrl: resolvedCfg.url,
      headers: requestHeaders,
      body: payloadString,
    });
    const durationMs = Date.now() - startTime;
    const isOk = response.statusCode >= 200 && response.statusCode < 300;

    await recordCompanyWebhookDelivery({
      companyId: req.params.companyId,
      webhookConfigId: resolvedCfg.webhookConfigId,
      event,
      targetUrl: resolvedCfg.url,
      status: isOk ? 'success' : 'error',
      statusCode: response.statusCode,
      durationMs,
      payloadSummary: 'Disparo autenticado da empresa',
      responseSnippet: response.bodyText,
    });

    if (!isOk) {
      recordRuntimeWebhookError({
        statusCode: response.statusCode,
        targetUrl: resolvedCfg.url,
        message: response.bodyText || `HTTP ${response.statusCode}`,
      });
    }

    return res.json({
      success: isOk,
      statusCode: response.statusCode,
      statusText: response.statusMessage,
      durationMs,
      response: response.bodyText,
    });
  } catch (err: any) {
    const durationMs = Date.now() - startTime;
    const safeMsg = sanitizeErrorText(err?.message);
    const isBlocked = safeMsg.includes('bloqueado') || safeMsg.includes('Protocolo') || safeMsg.includes('HTTPS') || safeMsg.includes('Credenciais') || safeMsg.includes('Redirecionamento');
    const statusCode = isBlocked ? 403 : 400;

    recordRuntimeWebhookError({
      statusCode,
      targetUrl: resolvedCfg.url,
      message: safeMsg,
    });

    await recordCompanyWebhookDelivery({
      companyId: req.params.companyId,
      webhookConfigId: resolvedCfg.webhookConfigId,
      event,
      targetUrl: resolvedCfg.url,
      status: 'error',
      statusCode,
      durationMs,
      payloadSummary: 'Disparo autenticado da empresa',
      responseSnippet: safeMsg,
    });

    return res.status(statusCode).json({
      success: false,
      statusCode,
      error: safeMsg || 'Falha ao conectar com endpoint do webhook.',
      durationMs,
    });
  }
});

app.get('/api/companies/:companyId/lgpd/policy', sameOriginTestGuard, requireAuth, async (req, res) => {
  try {
    const policy = await getCompanyLgpdPolicy(
      req.authContext!.actor,
      req.authContext!.accessToken,
      req.params.companyId
    );
    return res.json(policy);
  } catch (err: any) {
    return handleTenantRouteError(res, err, 'Erro ao consultar política LGPD.');
  }
});

app.patch('/api/companies/:companyId/lgpd/policy', sameOriginTestGuard, requireAuth, async (req, res) => {
  try {
    const policy = await updateCompanyLgpdPolicy(
      req.authContext!.actor,
      req.authContext!.accessToken,
      req.params.companyId,
      req.body?.retentionDays
    );
    return res.json(policy);
  } catch (err: any) {
    return handleTenantRouteError(res, err, 'Erro ao atualizar retenção LGPD.');
  }
});

app.get('/api/companies/:companyId/settings', sameOriginTestGuard, requireAuth, async (req, res) => {
  try {
    const settings = await getCompanySettings(
      req.authContext!.actor,
      req.authContext!.accessToken,
      req.params.companyId
    );
    return res.json(settings);
  } catch (err: any) {
    return handleTenantRouteError(res, err, 'Erro ao consultar dados da empresa.');
  }
});

app.patch('/api/companies/:companyId/settings', sameOriginTestGuard, configRateLimiter, requireAuth, async (req, res) => {
  try {
    const settings = await updateCompanySettings(
      req.authContext!.actor,
      req.authContext!.accessToken,
      req.params.companyId,
      req.body
    );
    return res.json(settings);
  } catch (err: any) {
    return handleTenantRouteError(res, err, 'Erro ao atualizar dados da empresa.');
  }
});

app.get('/api/companies/:companyId/customers', sameOriginTestGuard, requireAuth, async (req, res) => {
  try {
    const result = await listCustomers(
      req.authContext!.actor,
      req.authContext!.accessToken,
      req.params.companyId,
      req.query as Record<string, unknown>
    );
    return res.json(result);
  } catch (err: any) {
    return handleTenantRouteError(res, err, 'Erro ao listar clientes.');
  }
});

app.post('/api/companies/:companyId/customers', sameOriginTestGuard, configRateLimiter, requireAuth, async (req, res) => {
  try {
    const customer = await createCustomer(
      req.authContext!.actor,
      req.authContext!.accessToken,
      req.params.companyId,
      req.body
    );
    return res.status(201).json(customer);
  } catch (err: any) {
    return handleTenantRouteError(res, err, 'Erro ao cadastrar cliente.');
  }
});

app.get('/api/companies/:companyId/customers/:customerId', sameOriginTestGuard, requireAuth, async (req, res) => {
  try {
    const customer = await getCustomer(
      req.authContext!.actor,
      req.authContext!.accessToken,
      req.params.companyId,
      req.params.customerId
    );
    return res.json(customer);
  } catch (err: any) {
    return handleTenantRouteError(res, err, 'Erro ao consultar cliente.');
  }
});

app.get('/api/companies/:companyId/customers/:customerId/debits', sameOriginTestGuard, requireAuth, async (req, res) => {
  try {
    const result = await listCustomerDebits(
      req.authContext!.actor,
      req.authContext!.accessToken,
      req.params.companyId,
      req.params.customerId
    );
    return res.json(result);
  } catch (err: any) {
    return handleTenantRouteError(res, err, 'Erro ao consultar os débitos do cliente.');
  }
});

app.patch('/api/companies/:companyId/customers/:customerId', sameOriginTestGuard, configRateLimiter, requireAuth, async (req, res) => {
  try {
    const customer = await updateCustomer(
      req.authContext!.actor,
      req.authContext!.accessToken,
      req.params.companyId,
      req.params.customerId,
      req.body
    );
    return res.json(customer);
  } catch (err: any) {
    return handleTenantRouteError(res, err, 'Erro ao atualizar cliente.');
  }
});

app.get('/api/companies/:companyId/appointment-requests', sameOriginTestGuard, requireAuth, async (req, res) => {
  try {
    const result = await listAppointmentRequests(
      req.authContext!.actor,
      req.authContext!.accessToken,
      req.params.companyId
    );
    return res.json(result);
  } catch (err: any) {
    return handleTenantRouteError(res, err, 'Erro ao listar pedidos de horário.');
  }
});

app.get('/api/companies/:companyId/appointments', sameOriginTestGuard, requireAuth, async (req, res) => {
  try {
    const result = await listAppointments(
      req.authContext!.actor,
      req.authContext!.accessToken,
      req.params.companyId,
      req.query as Record<string, unknown>
    );
    return res.json(result);
  } catch (err: any) {
    return handleTenantRouteError(res, err, 'Erro ao listar a agenda.');
  }
});

app.post('/api/companies/:companyId/appointments', sameOriginTestGuard, configRateLimiter, requireAuth, async (req, res) => {
  try {
    const appointment = await createAppointment(
      req.authContext!.actor,
      req.authContext!.accessToken,
      req.params.companyId,
      req.body
    );
    return res.status(201).json(appointment);
  } catch (err: any) {
    return handleTenantRouteError(res, err, 'Erro ao criar agendamento.');
  }
});

app.get('/api/companies/:companyId/appointments/:appointmentId', sameOriginTestGuard, requireAuth, async (req, res) => {
  try {
    const appointment = await getAppointment(
      req.authContext!.actor,
      req.authContext!.accessToken,
      req.params.companyId,
      req.params.appointmentId
    );
    return res.json(appointment);
  } catch (err: any) {
    return handleTenantRouteError(res, err, 'Erro ao consultar agendamento.');
  }
});

app.patch('/api/companies/:companyId/appointments/:appointmentId', sameOriginTestGuard, configRateLimiter, requireAuth, async (req, res) => {
  try {
    const appointment = await updateAppointment(
      req.authContext!.actor,
      req.authContext!.accessToken,
      req.params.companyId,
      req.params.appointmentId,
      req.body
    );
    return res.json(appointment);
  } catch (err: any) {
    return handleTenantRouteError(res, err, 'Erro ao atualizar agendamento.');
  }
});

app.get('/api/companies/:companyId/financial-entries', sameOriginTestGuard, requireAuth, async (req, res) => {
  try {
    const result = await listFinancialEntries(
      req.authContext!.actor,
      req.authContext!.accessToken,
      req.params.companyId,
      req.query as Record<string, unknown>
    );
    return res.json(result);
  } catch (err: any) {
    return handleTenantRouteError(res, err, 'Erro ao listar o financeiro.');
  }
});

app.post('/api/companies/:companyId/financial-entries', sameOriginTestGuard, configRateLimiter, requireAuth, async (req, res) => {
  try {
    const entry = await createFinancialEntry(
      req.authContext!.actor,
      req.authContext!.accessToken,
      req.params.companyId,
      req.body
    );
    return res.status(201).json(entry);
  } catch (err: any) {
    return handleTenantRouteError(res, err, 'Erro ao criar lançamento.');
  }
});

app.patch('/api/companies/:companyId/financial-entries/:entryId', sameOriginTestGuard, configRateLimiter, requireAuth, async (req, res) => {
  try {
    const entry = await updateFinancialEntry(
      req.authContext!.actor,
      req.authContext!.accessToken,
      req.params.companyId,
      req.params.entryId,
      req.body
    );
    return res.json(entry);
  } catch (err: any) {
    return handleTenantRouteError(res, err, 'Erro ao atualizar lançamento.');
  }
});

app.get('/api/companies/:companyId/cash-registers', sameOriginTestGuard, requireAuth, async (req, res) => {
  try {
    const result = await listCashRegisters(
      req.authContext!.actor,
      req.authContext!.accessToken,
      req.params.companyId,
      req.query as Record<string, unknown>
    );
    return res.json(result);
  } catch (err: any) {
    return handleTenantRouteError(res, err, 'Erro ao listar os caixas.');
  }
});

app.get('/api/companies/:companyId/cash-registers/:registerId', sameOriginTestGuard, requireAuth, async (req, res) => {
  try {
    const result = await getCashRegister(
      req.authContext!.actor,
      req.authContext!.accessToken,
      req.params.companyId,
      req.params.registerId
    );
    return res.json(result);
  } catch (err: any) {
    return handleTenantRouteError(res, err, 'Erro ao consultar o caixa.');
  }
});

app.post('/api/companies/:companyId/cash-registers', sameOriginTestGuard, configRateLimiter, requireAuth, async (req, res) => {
  try {
    const result = await openCashRegister(
      req.authContext!.actor,
      req.authContext!.accessToken,
      req.params.companyId,
      req.body
    );
    return res.status(201).json(result);
  } catch (err: any) {
    return handleTenantRouteError(res, err, 'Erro ao abrir o caixa.');
  }
});

app.post('/api/companies/:companyId/cash-registers/:registerId/movements', sameOriginTestGuard, configRateLimiter, requireAuth, async (req, res) => {
  try {
    const result = await addCashMovement(
      req.authContext!.actor,
      req.authContext!.accessToken,
      req.params.companyId,
      req.params.registerId,
      req.body
    );
    return res.status(201).json(result);
  } catch (err: any) {
    return handleTenantRouteError(res, err, 'Erro ao registrar o movimento de caixa.');
  }
});

app.post('/api/companies/:companyId/cash-registers/:registerId/close', sameOriginTestGuard, configRateLimiter, requireAuth, async (req, res) => {
  try {
    const result = await closeCashRegister(
      req.authContext!.actor,
      req.authContext!.accessToken,
      req.params.companyId,
      req.params.registerId,
      req.body
    );
    return res.json(result);
  } catch (err: any) {
    return handleTenantRouteError(res, err, 'Erro ao fechar o caixa.');
  }
});

app.get('/api/companies/:companyId/financial-accounts', sameOriginTestGuard, requireAuth, async (req, res) => {
  try {
    const result = await listFinancialAccounts(
      req.authContext!.actor,
      req.authContext!.accessToken,
      req.params.companyId
    );
    return res.json(result);
  } catch (err: any) {
    return handleTenantRouteError(res, err, 'Erro ao listar as contas.');
  }
});

app.post('/api/companies/:companyId/financial-accounts', sameOriginTestGuard, configRateLimiter, requireAuth, async (req, res) => {
  try {
    const result = await createFinancialAccount(
      req.authContext!.actor,
      req.authContext!.accessToken,
      req.params.companyId,
      req.body
    );
    return res.status(201).json(result);
  } catch (err: any) {
    return handleTenantRouteError(res, err, 'Erro ao cadastrar a conta.');
  }
});

app.patch('/api/companies/:companyId/financial-accounts/:accountId', sameOriginTestGuard, configRateLimiter, requireAuth, async (req, res) => {
  try {
    const result = await setFinancialAccountActive(
      req.authContext!.actor,
      req.authContext!.accessToken,
      req.params.companyId,
      req.params.accountId,
      req.body
    );
    return res.json(result);
  } catch (err: any) {
    return handleTenantRouteError(res, err, 'Erro ao atualizar a conta.');
  }
});

app.get('/api/companies/:companyId/catalog-items', sameOriginTestGuard, requireAuth, async (req, res) => {
  try {
    const result = await listCatalogItems(
      req.authContext!.actor,
      req.authContext!.accessToken,
      req.params.companyId
    );
    return res.json(result);
  } catch (err: any) {
    return handleTenantRouteError(res, err, 'Erro ao listar o catálogo.');
  }
});

app.post('/api/companies/:companyId/catalog-items', sameOriginTestGuard, configRateLimiter, requireAuth, async (req, res) => {
  try {
    const result = await createCatalogItem(
      req.authContext!.actor,
      req.authContext!.accessToken,
      req.params.companyId,
      req.body
    );
    return res.status(201).json(result);
  } catch (err: any) {
    return handleTenantRouteError(res, err, 'Erro ao cadastrar o item.');
  }
});

app.patch('/api/companies/:companyId/catalog-items/:itemId', sameOriginTestGuard, configRateLimiter, requireAuth, async (req, res) => {
  try {
    const result = await updateCatalogItem(
      req.authContext!.actor,
      req.authContext!.accessToken,
      req.params.companyId,
      req.params.itemId,
      req.body
    );
    return res.json(result);
  } catch (err: any) {
    return handleTenantRouteError(res, err, 'Erro ao atualizar o item.');
  }
});

app.get('/api/companies/:companyId/price-tables', sameOriginTestGuard, requireAuth, async (req, res) => {
  try {
    const result = await listPriceTables(
      req.authContext!.actor,
      req.authContext!.accessToken,
      req.params.companyId
    );
    return res.json(result);
  } catch (err: any) {
    return handleTenantRouteError(res, err, 'Erro ao listar as tabelas de preço.');
  }
});

app.post('/api/companies/:companyId/price-tables', sameOriginTestGuard, configRateLimiter, requireAuth, async (req, res) => {
  try {
    const result = await createPriceTable(
      req.authContext!.actor,
      req.authContext!.accessToken,
      req.params.companyId,
      req.body
    );
    return res.status(201).json(result);
  } catch (err: any) {
    return handleTenantRouteError(res, err, 'Erro ao cadastrar a tabela de preço.');
  }
});

app.patch('/api/companies/:companyId/price-tables/:tableId', sameOriginTestGuard, configRateLimiter, requireAuth, async (req, res) => {
  try {
    const result = await updatePriceTable(
      req.authContext!.actor,
      req.authContext!.accessToken,
      req.params.companyId,
      req.params.tableId,
      req.body
    );
    return res.json(result);
  } catch (err: any) {
    return handleTenantRouteError(res, err, 'Erro ao atualizar a tabela de preço.');
  }
});

app.get('/api/companies/:companyId/price-tables/:tableId/prices', sameOriginTestGuard, requireAuth, async (req, res) => {
  try {
    const result = await listPriceTablePrices(
      req.authContext!.actor,
      req.authContext!.accessToken,
      req.params.companyId,
      req.params.tableId
    );
    return res.json(result);
  } catch (err: any) {
    return handleTenantRouteError(res, err, 'Erro ao consultar os preços da tabela.');
  }
});

app.put('/api/companies/:companyId/price-tables/:tableId/prices/:itemId', sameOriginTestGuard, configRateLimiter, requireAuth, async (req, res) => {
  try {
    const result = await setPriceTablePrice(
      req.authContext!.actor,
      req.authContext!.accessToken,
      req.params.companyId,
      req.params.tableId,
      req.params.itemId,
      req.body
    );
    return res.json(result);
  } catch (err: any) {
    return handleTenantRouteError(res, err, 'Erro ao salvar o preço da tabela.');
  }
});

app.get('/api/companies/:companyId/customers/:customerId/price-table', sameOriginTestGuard, requireAuth, async (req, res) => {
  try {
    const result = await getCustomerPriceTable(
      req.authContext!.actor,
      req.authContext!.accessToken,
      req.params.companyId,
      req.params.customerId
    );
    return res.json(result);
  } catch (err: any) {
    return handleTenantRouteError(res, err, 'Erro ao consultar a tabela de preço do cliente.');
  }
});

app.put('/api/companies/:companyId/customers/:customerId/price-table', sameOriginTestGuard, configRateLimiter, requireAuth, async (req, res) => {
  try {
    const result = await setCustomerPriceTable(
      req.authContext!.actor,
      req.authContext!.accessToken,
      req.params.companyId,
      req.params.customerId,
      req.body
    );
    return res.json(result);
  } catch (err: any) {
    return handleTenantRouteError(res, err, 'Erro ao salvar a tabela de preço do cliente.');
  }
});

// ▼▼▼ ORÇAMENTOS — 6 ROTAS NOVAS ▼▼▼
app.get('/api/companies/:companyId/customers/:customerId/quotes', sameOriginTestGuard, requireAuth, async (req, res) => {
  try {
    const quotes = await listQuotesForCustomer(
      req.authContext!.actor,
      req.authContext!.accessToken,
      req.params.companyId,
      req.params.customerId,
    );
    return res.json({ quotes });
  } catch (err: any) {
    return handleTenantRouteError(res, err, 'Erro ao listar orçamentos.');
  }
});

app.post('/api/companies/:companyId/customers/:customerId/quotes', sameOriginTestGuard, configRateLimiter, requireAuth, async (req, res) => {
  const v = validateQuoteInput(req.body);
  if ('error' in v) {
    return res.status(400).json({ code: 'INVALID_QUOTE', error: v.error });
  }
  try {
    const quote = await createQuote(
      req.authContext!.actor,
      req.authContext!.accessToken,
      req.params.companyId,
      req.params.customerId,
      v.value,
    );
    return res.status(201).json({ quote });
  } catch (err: any) {
    return handleTenantRouteError(res, err, 'Erro ao criar orçamento.');
  }
});

app.patch('/api/companies/:companyId/quotes/:quoteId', sameOriginTestGuard, configRateLimiter, requireAuth, async (req, res) => {
  const status = validateStatus((req.body ?? {}).status);
  if (!status) return res.status(400).json({ code: 'INVALID_STATUS', error: 'status invalido' });
  try {
    const quote = await updateQuoteStatus(
      req.authContext!.actor,
      req.authContext!.accessToken,
      req.params.companyId,
      req.params.quoteId,
      status,
    );
    return res.json({ quote });
  } catch (err: any) {
    return handleTenantRouteError(res, err, 'Erro ao atualizar orçamento.');
  }
});

app.get('/api/companies/:companyId/quotes/:quoteId/items', sameOriginTestGuard, requireAuth, async (req, res) => {
  try {
    const items = await listQuoteItems(
      req.authContext!.actor,
      req.authContext!.accessToken,
      req.params.companyId,
      req.params.quoteId,
    );
    return res.json({ items });
  } catch (err: any) {
    return handleTenantRouteError(res, err, 'Erro ao listar itens do orçamento.');
  }
});

app.post('/api/companies/:companyId/quotes/:quoteId/items', sameOriginTestGuard, configRateLimiter, requireAuth, async (req, res) => {
  const v = validateQuoteItem(req.body);
  if ('error' in v) {
    return res.status(400).json({ code: 'INVALID_QUOTE_ITEM', error: v.error });
  }
  try {
    const item = await addQuoteItem(
      req.authContext!.actor,
      req.authContext!.accessToken,
      req.params.companyId,
      req.params.quoteId,
      v.value,
    );
    return res.status(201).json({ item });
  } catch (err: any) {
    const msg = String(err?.message ?? '');
    if (msg.includes('nao esta em aberto')) {
      return res.status(409).json({ code: 'QUOTE_NOT_OPEN', error: 'Orçamento não está em aberto.' });
    }
    return handleTenantRouteError(res, err, 'Erro ao adicionar item.');
  }
});

app.delete('/api/companies/:companyId/quotes/:quoteId/items/:itemId', sameOriginTestGuard, configRateLimiter, requireAuth, async (req, res) => {
  try {
    await removeQuoteItem(
      req.authContext!.actor,
      req.authContext!.accessToken,
      req.params.companyId,
      req.params.quoteId,
      req.params.itemId,
    );
    return res.status(204).end();
  } catch (err: any) {
    return handleTenantRouteError(res, err, 'Erro ao remover item.');
  }
});
// ▲▲▲ FIM ORÇAMENTOS — 6 ROTAS ▲▲▲

// ▼▼▼ QUESTIONÁRIOS — MODELOS (Ajustes) ▼▼▼
app.get('/api/companies/:companyId/questionnaire-templates', sameOriginTestGuard, requireAuth, async (req, res) => {
  try {
    const templates = await listTemplates(req.authContext!.actor, req.authContext!.accessToken, req.params.companyId);
    return res.json({ templates });
  } catch (err: any) {
    return handleTenantRouteError(res, err, 'Erro ao listar modelos de questionário.');
  }
});

app.post('/api/companies/:companyId/questionnaire-templates', sameOriginTestGuard, configRateLimiter, requireAuth, async (req, res) => {
  const v = validateTemplateInput(req.body);
  if ('error' in v) return res.status(400).json({ code: 'INVALID_TEMPLATE', error: v.error });
  try {
    const template = await createTemplate(req.authContext!.actor, req.authContext!.accessToken, req.params.companyId, v.value);
    return res.status(201).json({ template });
  } catch (err: any) {
    return handleTenantRouteError(res, err, 'Erro ao criar modelo de questionário.');
  }
});

app.patch('/api/companies/:companyId/questionnaire-templates/:templateId', sameOriginTestGuard, configRateLimiter, requireAuth, async (req, res) => {
  const v = validateTemplateInput(req.body);
  if ('error' in v) return res.status(400).json({ code: 'INVALID_TEMPLATE', error: v.error });
  try {
    const template = await updateTemplate(req.authContext!.actor, req.authContext!.accessToken, req.params.companyId, req.params.templateId, v.value);
    return res.json({ template });
  } catch (err: any) {
    return handleTenantRouteError(res, err, 'Erro ao atualizar modelo de questionário.');
  }
});

app.delete('/api/companies/:companyId/questionnaire-templates/:templateId', sameOriginTestGuard, configRateLimiter, requireAuth, async (req, res) => {
  try {
    await deleteTemplate(req.authContext!.actor, req.authContext!.accessToken, req.params.companyId, req.params.templateId);
    return res.status(204).end();
  } catch (err: any) {
    return handleTenantRouteError(res, err, 'Erro ao remover modelo de questionário.');
  }
});
// ▲▲▲ FIM QUESTIONÁRIOS — MODELOS ▲▲▲

// ▼▼▼ QUESTIONÁRIOS — PREENCHIMENTOS (ficha) ▼▼▼
app.get('/api/companies/:companyId/customers/:customerId/questionnaires', sameOriginTestGuard, requireAuth, async (req, res) => {
  try {
    const questionnaires = await listQuestionnairesForCustomer(req.authContext!.actor, req.authContext!.accessToken, req.params.companyId, req.params.customerId);
    return res.json({ questionnaires });
  } catch (err: any) {
    return handleTenantRouteError(res, err, 'Erro ao listar questionários.');
  }
});

app.post('/api/companies/:companyId/customers/:customerId/questionnaires', sameOriginTestGuard, configRateLimiter, requireAuth, async (req, res) => {
  const v = validateQuestionnaireCreate(req.body);
  if ('error' in v) return res.status(400).json({ code: 'INVALID_QUESTIONNAIRE', error: v.error });
  try {
    const questionnaire = await createQuestionnaire(
      req.authContext!.actor, req.authContext!.accessToken,
      req.params.companyId, req.params.customerId,
      v.value.template_id, v.value.filled_by, v.value.filled_at,
    );
    return res.status(201).json({ questionnaire });
  } catch (err: any) {
    return handleTenantRouteError(res, err, 'Erro ao criar questionário.');
  }
});

app.patch('/api/companies/:companyId/questionnaires/:questionnaireId', sameOriginTestGuard, configRateLimiter, requireAuth, async (req, res) => {
  const statusRaw = (req.body ?? {}).status;
  if (statusRaw !== undefined) {
    const status = validateQuestionnaireStatus(statusRaw);
    if (!status) return res.status(400).json({ code: 'INVALID_STATUS', error: 'status invalido' });
    if (status === 'finalized') {
      try {
        const q = await finalizeQuestionnaire(req.authContext!.actor, req.authContext!.accessToken, req.params.companyId, req.params.questionnaireId);
        return res.json({ questionnaire: q });
      } catch (err: any) {
        return handleTenantRouteError(res, err, 'Erro ao finalizar questionário.');
      }
    }
    return res.status(400).json({ code: 'INVALID_STATUS', error: 'reenvio para rascunho nao permitido' });
  }
  const v = validateAnswers(req.body);
  if ('error' in v) return res.status(400).json({ code: 'INVALID_ANSWERS', error: v.error });
  try {
    const q = await updateAnswers(req.authContext!.actor, req.authContext!.accessToken, req.params.companyId, req.params.questionnaireId, v.value);
    return res.json({ questionnaire: q });
  } catch (err: any) {
    return handleTenantRouteError(res, err, 'Erro ao salvar respostas.');
  }
});
// ▲▲▲ FIM QUESTIONÁRIOS — PREENCHIMENTOS ▲▲▲

// ▼▼▼ FOTOS ANTES/DEPOIS (ficha) ▼▼▼
app.get('/api/companies/:companyId/customers/:customerId/photos', sameOriginTestGuard, requireAuth, async (req, res) => {
  try {
    const photos = await listPhotosForCustomer(req.authContext!.actor, req.authContext!.accessToken, req.params.companyId, req.params.customerId);
    return res.json({ photos });
  } catch (err: any) {
    return handleTenantRouteError(res, err, 'Erro ao listar fotos.');
  }
});

// O corpo é a própria imagem (image/jpeg, image/png ou image/webp); os dados vão na URL.
app.post('/api/companies/:companyId/customers/:customerId/photos', sameOriginTestGuard, configRateLimiter, requireAuth, express.raw({ type: ['image/jpeg', 'image/png', 'image/webp'], limit: PHOTO_MAX_BYTES + 1024 }), async (req, res) => {
  const v = validatePhotoMeta(req.query);
  if (v.ok === false) return res.status(400).json({ code: 'INVALID_PHOTO', error: v.error });
  if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
    return res.status(400).json({ code: 'INVALID_PHOTO', error: 'Envie uma imagem JPG, PNG ou WebP.' });
  }
  try {
    const photo = await createPhoto(req.authContext!.actor, req.authContext!.accessToken, req.params.companyId, req.params.customerId, req.body, v.value);
    return res.status(201).json({ photo });
  } catch (err: any) {
    return handleTenantRouteError(res, err, 'Erro ao salvar foto.');
  }
});

app.patch('/api/companies/:companyId/photos/:photoId', sameOriginTestGuard, configRateLimiter, requireAuth, async (req, res) => {
  const v = validatePhotoUpdate(req.body);
  if (v.ok === false) return res.status(400).json({ code: 'INVALID_PHOTO', error: v.error });
  try {
    const photo = await updatePhoto(req.authContext!.actor, req.authContext!.accessToken, req.params.companyId, req.params.photoId, v.value);
    return res.json({ photo });
  } catch (err: any) {
    return handleTenantRouteError(res, err, 'Erro ao atualizar foto.');
  }
});

app.delete('/api/companies/:companyId/photos/:photoId', sameOriginTestGuard, configRateLimiter, requireAuth, async (req, res) => {
  try {
    await deletePhoto(req.authContext!.actor, req.authContext!.accessToken, req.params.companyId, req.params.photoId);
    return res.status(204).end();
  } catch (err: any) {
    return handleTenantRouteError(res, err, 'Erro ao excluir foto.');
  }
});
// ▲▲▲ FIM FOTOS ANTES/DEPOIS ▲▲▲

// ▼▼▼ DOCUMENTOS — MODELOS (Ajustes) ▼▼▼
app.get('/api/companies/:companyId/document-templates', sameOriginTestGuard, requireAuth, async (req, res) => {
  try {
    const templates = await listDocumentTemplates(req.authContext!.actor, req.authContext!.accessToken, req.params.companyId);
    return res.json({ templates });
  } catch (err: any) {
    return handleTenantRouteError(res, err, 'Erro ao listar modelos de documento.');
  }
});

app.post('/api/companies/:companyId/document-templates', sameOriginTestGuard, configRateLimiter, requireAuth, async (req, res) => {
  const v = validateDocumentTemplateInput(req.body);
  if (v.ok === false) return res.status(400).json({ code: 'INVALID_DOCUMENT_TEMPLATE', error: v.error });
  try {
    const template = await createDocumentTemplate(req.authContext!.actor, req.authContext!.accessToken, req.params.companyId, v.value);
    return res.status(201).json({ template });
  } catch (err: any) {
    return handleTenantRouteError(res, err, 'Erro ao criar modelo de documento.');
  }
});

app.patch('/api/companies/:companyId/document-templates/:templateId', sameOriginTestGuard, configRateLimiter, requireAuth, async (req, res) => {
  const v = validateDocumentTemplateInput(req.body);
  if (v.ok === false) return res.status(400).json({ code: 'INVALID_DOCUMENT_TEMPLATE', error: v.error });
  try {
    const template = await updateDocumentTemplate(req.authContext!.actor, req.authContext!.accessToken, req.params.companyId, req.params.templateId, v.value);
    return res.json({ template });
  } catch (err: any) {
    return handleTenantRouteError(res, err, 'Erro ao atualizar modelo de documento.');
  }
});

app.delete('/api/companies/:companyId/document-templates/:templateId', sameOriginTestGuard, configRateLimiter, requireAuth, async (req, res) => {
  try {
    await deleteDocumentTemplate(req.authContext!.actor, req.authContext!.accessToken, req.params.companyId, req.params.templateId);
    return res.status(204).end();
  } catch (err: any) {
    return handleTenantRouteError(res, err, 'Erro ao remover modelo de documento.');
  }
});
// ▲▲▲ FIM DOCUMENTOS — MODELOS ▲▲▲

// ▼▼▼ DOCUMENTOS ▼▼▼
app.get('/api/companies/:companyId/customers/:customerId/documents', sameOriginTestGuard, requireAuth, async (req, res) => {
  try {
    const documents = await listDocumentsForCustomer(req.authContext!.actor, req.authContext!.accessToken, req.params.companyId, req.params.customerId);
    return res.json({ documents });
  } catch (err: any) {
    return handleTenantRouteError(res, err, 'Erro ao listar documentos.');
  }
});

app.post('/api/companies/:companyId/customers/:customerId/documents', sameOriginTestGuard, configRateLimiter, requireAuth, async (req, res) => {
  const v = validateDocumentCreate(req.body);
  if ('error' in v) return res.status(400).json({ code: 'INVALID_DOCUMENT', error: v.error });
  try {
    const document = await createDocument(req.authContext!.actor, req.authContext!.accessToken, req.params.companyId, req.params.customerId, v.value);
    return res.status(201).json({ document });
  } catch (err: any) {
    return handleTenantRouteError(res, err, 'Erro ao criar documento.');
  }
});

app.patch('/api/companies/:companyId/documents/:documentId', sameOriginTestGuard, configRateLimiter, requireAuth, async (req, res) => {
  const v = validateDocumentUpdate(req.body);
  if ('error' in v) return res.status(400).json({ code: 'INVALID_DOCUMENT', error: v.error });
  try {
    const document = await updateDocument(req.authContext!.actor, req.authContext!.accessToken, req.params.companyId, req.params.documentId, v.value);
    return res.json({ document });
  } catch (err: any) {
    return handleTenantRouteError(res, err, 'Erro ao atualizar documento.');
  }
});
// ▲▲▲ FIM DOCUMENTOS ▲▲▲

app.get('/api/companies/:companyId/sales-goal', sameOriginTestGuard, requireAuth, async (req, res) => {
  try {
    const result = await getSalesGoalProgress(
      req.authContext!.actor,
      req.authContext!.accessToken,
      req.params.companyId,
      req.query as Record<string, unknown>
    );
    return res.json(result);
  } catch (err: any) {
    return handleTenantRouteError(res, err, 'Erro ao consultar a meta de vendas.');
  }
});

app.put('/api/companies/:companyId/sales-goal', sameOriginTestGuard, configRateLimiter, requireAuth, async (req, res) => {
  try {
    const result = await setSalesGoal(
      req.authContext!.actor,
      req.authContext!.accessToken,
      req.params.companyId,
      req.body
    );
    return res.json(result);
  } catch (err: any) {
    return handleTenantRouteError(res, err, 'Erro ao salvar a meta de vendas.');
  }
});

app.get('/api/companies/:companyId/stock-items', sameOriginTestGuard, requireAuth, async (req, res) => {
  try {
    const result = await listStockItems(
      req.authContext!.actor,
      req.authContext!.accessToken,
      req.params.companyId
    );
    return res.json(result);
  } catch (err: any) {
    return handleTenantRouteError(res, err, 'Erro ao listar o estoque.');
  }
});

app.post('/api/companies/:companyId/stock-items', sameOriginTestGuard, configRateLimiter, requireAuth, async (req, res) => {
  try {
    const result = await createStockItem(
      req.authContext!.actor,
      req.authContext!.accessToken,
      req.params.companyId,
      req.body
    );
    return res.status(201).json(result);
  } catch (err: any) {
    return handleTenantRouteError(res, err, 'Erro ao cadastrar o produto.');
  }
});

app.patch('/api/companies/:companyId/stock-items/:itemId', sameOriginTestGuard, configRateLimiter, requireAuth, async (req, res) => {
  try {
    const result = await updateStockItem(
      req.authContext!.actor,
      req.authContext!.accessToken,
      req.params.companyId,
      req.params.itemId,
      req.body
    );
    return res.json(result);
  } catch (err: any) {
    return handleTenantRouteError(res, err, 'Erro ao atualizar o produto.');
  }
});

app.get('/api/companies/:companyId/stock-movements', sameOriginTestGuard, requireAuth, async (req, res) => {
  try {
    const result = await listStockMovements(
      req.authContext!.actor,
      req.authContext!.accessToken,
      req.params.companyId,
      req.query as Record<string, unknown>
    );
    return res.json(result);
  } catch (err: any) {
    return handleTenantRouteError(res, err, 'Erro ao listar os movimentos de estoque.');
  }
});

app.post('/api/companies/:companyId/stock-movements', sameOriginTestGuard, configRateLimiter, requireAuth, async (req, res) => {
  try {
    const result = await addStockMovement(
      req.authContext!.actor,
      req.authContext!.accessToken,
      req.params.companyId,
      req.body
    );
    return res.status(201).json(result);
  } catch (err: any) {
    return handleTenantRouteError(res, err, 'Erro ao registrar o movimento de estoque.');
  }
});

app.post('/api/companies/:companyId/lgpd/anonymize-contact/:contactId', sameOriginTestGuard, requireAuth, async (req, res) => {
  try {
    const result = await anonymizeContactForCompany(
      req.authContext!.actor,
      req.authContext!.accessToken,
      req.params.companyId,
      req.params.contactId,
      req.body?.reason
    );
    return res.json(result);
  } catch (err: any) {
    return handleTenantRouteError(res, err, 'Erro ao anonimizar dados do contato.');
  }
});

// ============================================================================
// 7E. FASE 5 — INBOX, HISTÓRICO E CONTROLE IA / HUMANO
// ============================================================================

app.get('/api/companies/:companyId/inbox', sameOriginTestGuard, requireAuth, async (req, res) => {
  try {
    const conversations = await listCompanyInboxConversations(
      req.authContext!.actor,
      req.authContext!.accessToken,
      req.params.companyId,
      {
        q: typeof req.query.q === 'string' ? req.query.q : undefined,
        status: typeof req.query.status === 'string' ? req.query.status : undefined,
        period:
          req.query.period === 'today' || req.query.period === '7d' || req.query.period === '30d'
            ? req.query.period
            : 'all',
      }
    );
    return res.json({ conversations });
  } catch (err: any) {
    return handleTenantRouteError(res, err, 'Erro ao carregar Inbox da empresa.');
  }
});

app.post('/api/companies/:companyId/inbox/conversations', sameOriginTestGuard, requireAuth, async (req, res) => {
  try {
    const detail = await createCompanyInboxConversation(
      req.authContext!.actor,
      req.authContext!.accessToken,
      req.params.companyId,
      req.body || {}
    );
    return res.status(201).json(detail);
  } catch (err: any) {
    return handleTenantRouteError(res, err, 'Erro ao criar conversa na Inbox.');
  }
});

app.get('/api/companies/:companyId/inbox/conversations/:conversationId', sameOriginTestGuard, requireAuth, async (req, res) => {
  try {
    const detail = await getCompanyInboxConversationDetail(
      req.authContext!.actor,
      req.authContext!.accessToken,
      req.params.companyId,
      req.params.conversationId
    );
    return res.json(detail);
  } catch (err: any) {
    return handleTenantRouteError(res, err, 'Erro ao carregar histórico da conversa.');
  }
});

app.post('/api/companies/:companyId/inbox/conversations/:conversationId/messages', sameOriginTestGuard, aiRateLimiter, requireAuth, async (req, res) => {
  const { senderType, content } = req.body || {};
  if (senderType !== 'contact' && senderType !== 'human_agent') {
    return res.status(400).json({ code: 'INVALID_SENDER', error: 'senderType deve ser contact ou human_agent.' });
  }
  if (typeof content !== 'string' || !content.trim() || content.length > MAX_SINGLE_MESSAGE_CHARS) {
    return res.status(400).json({
      code: 'INVALID_MESSAGE_CONTENT',
      error: `A mensagem deve ter entre 1 e ${MAX_SINGLE_MESSAGE_CHARS} caracteres.`,
    });
  }

  try {
    const actor = req.authContext!.actor;
    const token = req.authContext!.accessToken;
    const companyId = req.params.companyId;
    const conversationId = req.params.conversationId;

    const currentDetail = await getCompanyInboxConversationDetail(actor, token, companyId, conversationId);
    if (currentDetail.conversation.status === 'resolved') {
      return res.status(409).json({
        code: 'CONVERSATION_RESOLVED',
        error: 'Esta conversa já foi concluída. Reabra para a IA se precisar enviar novas mensagens.',
      });
    }
    const policy = evaluateInboxAiPolicy({
      attendanceMode: currentDetail.conversation.attendance_mode,
      senderType,
    });

    await insertInboxMessage(actor, token, companyId, conversationId, {
      senderType,
      content: content.trim(),
    });

    let aiMeta: any = null;
    if (policy.aiAllowed) {
      const limitCheck = await checkCompanyAiLimitBeforeCall(companyId);
      if (!limitCheck.allowed) {
        return res.status(limitCheck.code === 'COMPANY_USAGE_LIMIT_REACHED' ? 429 : 403).json({
          code: limitCheck.code,
          error: limitCheck.reason,
        });
      }
      const agentCfg = await getActiveAgentConfigForCompany(actor, token, companyId);
      if (agentCfg?.business_data && agentCfg.is_active) {
        const refreshed = await getCompanyInboxConversationDetail(actor, token, companyId, conversationId);
        const historyForAi = refreshed.messages
          .filter((m) => m.sender_type === 'contact' || m.sender_type === 'bot' || m.sender_type === 'human_agent')
          .slice(-MAX_MESSAGES_PER_CHAT)
          .map((m) => ({
            role: (m.sender_type === 'contact' ? 'user' : 'model') as 'user' | 'model',
            parts: [{ text: m.content.slice(0, MAX_SINGLE_MESSAGE_CHARS) }],
          }));

        let replyText = '';
        let analysis: any = null;
        let modelUsed: string | null = null;
        let usedFallback = false;
        let fallbackReason: string | null = null;
        const systemInstruction = buildSystemPrompt(agentCfg.business_data);
        const promptChars = systemInstruction.length + JSON.stringify(historyForAi).length;

        try {
          const aiOut = await generateContentWithRetryAndFallback({
            contents: historyForAi,
            systemInstruction,
            responseMimeType: 'application/json',
          });
          modelUsed = aiOut.modelUsed;
          const parsed = JSON.parse(aiOut.text || '{}');
          replyText = parsed.reply || aiOut.text;
          analysis = parsed.analysis || null;
          trackAiCallUsage({
            scopeId: companyId,
            persistToCompanyDb: true,
            conversationId,
            channelType: 'inbox',
            usageMetadata: aiOut.usageMetadata,
            promptChars,
            replyChars: (aiOut.text || '').length,
            modelUsed,
            usedFallback: false,
          });
        } catch (aiErr: any) {
          usedFallback = true;
          fallbackReason = aiErr instanceof GeminiUnavailableError ? aiErr.reasonCode : 'UPSTREAM_ERROR';
          const fb = generateFallbackChatResponse(
            agentCfg.business_data,
            refreshed.messages.map((m) => ({
              role: m.sender_type === 'contact' ? 'user' : 'assistant',
              content: m.content,
            }))
          );
          replyText = fb.reply;
          analysis = fb.analysis;
          trackAiCallUsage({
            scopeId: companyId,
            persistToCompanyDb: true,
            conversationId,
            channelType: 'inbox',
            usageMetadata: null,
            promptChars,
            replyChars: replyText.length,
            modelUsed: null,
            usedFallback: true,
            errorCode: fallbackReason,
          });
        }

        await insertInboxMessage(actor, token, companyId, conversationId, {
          senderType: 'bot',
          content: replyText,
          aiAnalysis: analysis,
          aiModelUsed: modelUsed,
          usedFallback,
          fallbackReason,
        });

        aiMeta = {
          source: usedFallback ? 'local_fallback' : 'gemini',
          modelUsed,
          isFallback: usedFallback,
          fallbackReason,
        };
      }
    }

    const updatedDetail = await getCompanyInboxConversationDetail(actor, token, companyId, conversationId);
    return res.status(201).json({
      detail: updatedDetail,
      aiPaused: !policy.aiAllowed,
      pauseReason: policy.pauseReason,
      meta: aiMeta,
    });
  } catch (err: any) {
    return handleTenantRouteError(res, err, 'Erro ao registrar mensagem na Inbox.');
  }
});

app.post('/api/companies/:companyId/inbox/conversations/:conversationId/takeover', sameOriginTestGuard, requireAuth, async (req, res) => {
  try {
    const detail = await takeoverInboxConversation(
      req.authContext!.actor,
      req.authContext!.accessToken,
      req.params.companyId,
      req.params.conversationId,
      req.body?.reason
    );
    return res.json(detail);
  } catch (err: any) {
    return handleTenantRouteError(res, err, 'Erro ao assumir atendimento humano.');
  }
});

app.post('/api/companies/:companyId/inbox/conversations/:conversationId/release-to-ai', sameOriginTestGuard, requireAuth, async (req, res) => {
  try {
    const detail = await releaseInboxConversationToAi(
      req.authContext!.actor,
      req.authContext!.accessToken,
      req.params.companyId,
      req.params.conversationId
    );
    return res.json(detail);
  } catch (err: any) {
    return handleTenantRouteError(res, err, 'Erro ao devolver conversa para a IA.');
  }
});

app.post('/api/companies/:companyId/inbox/conversations/:conversationId/resolve', sameOriginTestGuard, requireAuth, async (req, res) => {
  try {
    const detail = await resolveInboxConversation(
      req.authContext!.actor,
      req.authContext!.accessToken,
      req.params.companyId,
      req.params.conversationId,
      req.body?.reason
    );
    return res.json(detail);
  } catch (err: any) {
    return handleTenantRouteError(res, err, 'Erro ao concluir conversa na Inbox.');
  }
});

app.post('/api/companies/:companyId/inbox/conversations/:conversationId/notes', sameOriginTestGuard, requireAuth, async (req, res) => {
  try {
    const note = await addInboxCrmNote(
      req.authContext!.actor,
      req.authContext!.accessToken,
      req.params.companyId,
      req.params.conversationId,
      req.body?.content,
      req.body?.leadId || null
    );
    return res.status(201).json({ note });
  } catch (err: any) {
    return handleTenantRouteError(res, err, 'Erro ao registrar observação no CRM.');
  }
});

// ============================================================================
// 7F. FASE 6 — WEB WIDGET CHANNEL (ADMIN CONFIG, SANDBOX SYNC & PUBLIC WIDGET API)
// ============================================================================

app.get('/api/companies/:companyId/widget-channel', sameOriginTestGuard, requireAuth, async (req, res) => {
  try {
    const view = await getCompanyWidgetChannel(
      req.authContext!.actor,
      req.authContext!.accessToken,
      req.params.companyId
    );
    return res.json(view);
  } catch (err: any) {
    return handleTenantRouteError(res, err, 'Erro ao carregar configuração do Widget da empresa.');
  }
});

app.put('/api/companies/:companyId/widget-channel', sameOriginTestGuard, configRateLimiter, requireAuth, async (req, res) => {
  try {
    const view = await upsertCompanyWidgetChannel(
      req.authContext!.actor,
      req.authContext!.accessToken,
      req.params.companyId,
      req.body || {}
    );
    return res.json(view);
  } catch (err: any) {
    return handleTenantRouteError(res, err, 'Erro ao salvar configuração do Widget da empresa.');
  }
});

// Sandbox Widget Channel & Inbox Sync (disabled automatically in production / Supabase-configured mode)
app.get('/api/sandbox-widget/channel', sameOriginTestGuard, guardSandboxRoute, (req, res) => {
  const businessId = typeof req.query.businessId === 'string' ? req.query.businessId : '';
  const cfg = resolveBusinessConfigById(businessId);
  if (!cfg) {
    return res.status(404).json({ code: 'CONFIG_NOT_FOUND', error: 'Configuração sandbox não encontrada no servidor.' });
  }
  return res.json(getOrCreateSandboxWidgetChannel(cfg));
});

app.put('/api/sandbox-widget/channel', sameOriginTestGuard, guardSandboxRoute, configRateLimiter, (req, res) => {
  const businessId = typeof req.body?.businessId === 'string' ? req.body.businessId : '';
  const cfg = resolveBusinessConfigById(businessId);
  if (!cfg) {
    return res.status(404).json({ code: 'CONFIG_NOT_FOUND', error: 'Configuração sandbox não encontrada no servidor.' });
  }
  try {
    const updated = updateSandboxWidgetChannel(cfg, req.body || {});
    return res.json(updated);
  } catch (err: any) {
    return res.status(400).json({ error: sanitizeErrorText(err?.message) || 'Configuração inválida.' });
  }
});

app.get('/api/sandbox-widget/inbox', sameOriginTestGuard, guardSandboxRoute, (req, res) => {
  const businessId = typeof req.query.businessId === 'string' ? req.query.businessId : '';
  const cfg = resolveBusinessConfigById(businessId);
  if (!cfg) {
    return res.status(404).json({ code: 'CONFIG_NOT_FOUND', error: 'Configuração sandbox não encontrada no servidor.' });
  }
  return res.json({ conversations: listSandboxWidgetInbox(cfg.id) });
});

app.get('/api/sandbox-widget/leads', sameOriginTestGuard, guardSandboxRoute, (req, res) => {
  const businessId = typeof req.query.businessId === 'string' ? req.query.businessId : '';
  const cfg = resolveBusinessConfigById(businessId);
  if (!cfg) {
    return res.status(404).json({ code: 'CONFIG_NOT_FOUND', error: 'Configuração sandbox não encontrada no servidor.' });
  }
  return res.json({ leads: listSandboxWidgetLeads(cfg.id) });
});

app.patch('/api/sandbox-widget/leads/:leadId', sameOriginTestGuard, guardSandboxRoute, (req, res) => {
  const businessId = typeof req.body?.businessId === 'string' ? req.body.businessId : '';
  const cfg = resolveBusinessConfigById(businessId);
  if (!cfg) {
    return res.status(404).json({ code: 'CONFIG_NOT_FOUND', error: 'Configuração sandbox não encontrada.' });
  }
  const updated = updateSandboxWidgetLead(cfg.id, req.params.leadId, req.body?.patch || req.body || {});
  if (!updated) {
    return res.status(404).json({ error: 'Lead do widget não encontrado nesta empresa.' });
  }
  return res.json({ lead: updated });
});

app.delete('/api/sandbox-widget/leads/:leadId', sameOriginTestGuard, guardSandboxRoute, (req, res) => {
  const businessId =
    typeof req.query.businessId === 'string'
      ? req.query.businessId
      : typeof req.body?.businessId === 'string'
      ? req.body.businessId
      : '';
  const cfg = resolveBusinessConfigById(businessId);
  if (!cfg) {
    return res.status(404).json({ code: 'CONFIG_NOT_FOUND', error: 'Configuração sandbox não encontrada.' });
  }
  const removed = deleteSandboxWidgetLead(cfg.id, req.params.leadId);
  if (!removed) {
    return res.status(404).json({ error: 'Lead do widget não encontrado nesta empresa.' });
  }
  return res.json({ success: true });
});

app.post('/api/sandbox-widget/conversations/:conversationId/takeover', sameOriginTestGuard, guardSandboxRoute, (req, res) => {
  const businessId = typeof req.body?.businessId === 'string' ? req.body.businessId : '';
  const cfg = resolveBusinessConfigById(businessId);
  if (!cfg) {
    return res.status(404).json({ code: 'CONFIG_NOT_FOUND', error: 'Configuração sandbox não encontrada.' });
  }
  const updated = takeoverSandboxWidgetConversation(cfg.id, req.params.conversationId, req.body?.reason);
  if (!updated) {
    return res.status(404).json({ error: 'Conversa do widget não encontrada nesta empresa.' });
  }
  return res.json(updated);
});

app.post('/api/sandbox-widget/conversations/:conversationId/release-to-ai', sameOriginTestGuard, guardSandboxRoute, (req, res) => {
  const businessId = typeof req.body?.businessId === 'string' ? req.body.businessId : '';
  const cfg = resolveBusinessConfigById(businessId);
  if (!cfg) {
    return res.status(404).json({ code: 'CONFIG_NOT_FOUND', error: 'Configuração sandbox não encontrada.' });
  }
  const updated = releaseSandboxWidgetConversationToAi(cfg.id, req.params.conversationId);
  if (!updated) {
    return res.status(404).json({ error: 'Conversa do widget não encontrada nesta empresa.' });
  }
  return res.json(updated);
});

app.post('/api/sandbox-widget/conversations/:conversationId/resolve', sameOriginTestGuard, guardSandboxRoute, (req, res) => {
  const businessId = typeof req.body?.businessId === 'string' ? req.body.businessId : '';
  const cfg = resolveBusinessConfigById(businessId);
  if (!cfg) {
    return res.status(404).json({ code: 'CONFIG_NOT_FOUND', error: 'Configuração sandbox não encontrada.' });
  }
  const updated = resolveSandboxWidgetConversation(cfg.id, req.params.conversationId, req.body?.reason);
  if (!updated) {
    return res.status(404).json({ error: 'Conversa do widget não encontrada nesta empresa.' });
  }
  return res.json(updated);
});

app.post('/api/sandbox-widget/conversations/:conversationId/messages', sameOriginTestGuard, guardSandboxRoute, (req, res) => {
  const businessId = typeof req.body?.businessId === 'string' ? req.body.businessId : '';
  const content = typeof req.body?.content === 'string' ? req.body.content.trim() : '';
  const cfg = resolveBusinessConfigById(businessId);
  if (!cfg) {
    return res.status(404).json({ code: 'CONFIG_NOT_FOUND', error: 'Configuração sandbox não encontrada.' });
  }
  const existingConv = getSandboxWidgetConversation(cfg.id, req.params.conversationId);
  if (!existingConv) {
    return res.status(404).json({ error: 'Conversa do widget não encontrada nesta empresa.' });
  }
  if (existingConv.status === 'resolved') {
    return res.status(409).json({
      code: 'CONVERSATION_RESOLVED',
      error: 'Esta conversa já foi concluída. Reabra para a IA se precisar enviar novas mensagens.',
    });
  }
  if (!content || content.length > MAX_SINGLE_MESSAGE_CHARS) {
    return res.status(400).json({ error: 'Mensagem inválida.' });
  }
  const updated = addSandboxWidgetHumanAgentReply(cfg.id, req.params.conversationId, content);
  if (!updated) {
    return res.status(404).json({ error: 'Conversa do widget não encontrada nesta empresa.' });
  }
  return res.status(201).json(updated);
});

// Phase 7-8 Sandbox Indicators & Support Requests (disabled automatically in production / Supabase-configured mode)
app.get('/api/sandbox/indicators', sameOriginTestGuard, guardSandboxRoute, (req, res) => {
  const businessId = typeof req.query.businessId === 'string' ? req.query.businessId : '';
  const cfg = resolveBusinessConfigById(businessId);
  if (!cfg) {
    return res.status(404).json({ code: 'CONFIG_NOT_FOUND', error: 'Configuração sandbox não encontrada no servidor.' });
  }

  const widgetMetrics = getSandboxWidgetAggregateMetrics(cfg.id);

  const clientLeadsTotal = Math.max(0, Number(req.query.qualifiedLeads || 0));
  const clientHandovers = Math.max(0, Number(req.query.humanHandovers || 0));
  const clientMessages = Math.max(0, Number(req.query.localMessages || 0));
  const clientReplies = Math.max(0, Number(req.query.localReplies || 0));
  const clientStarted = Math.max(0, Number(req.query.localStarted || 0));
  const clientResolved = Math.max(0, Number(req.query.localResolved || 0));

  const payload = buildSandboxCompanyIndicators({
    businessId: cfg.id,
    businessName: cfg.nomeEmpresa,
    messagesReceived: widgetMetrics.messagesReceived + clientMessages,
    aiReplies: widgetMetrics.aiReplies + clientReplies,
    conversationsStarted:
      widgetMetrics.conversationsStarted + (clientStarted > 0 ? clientStarted : clientMessages > 0 ? 1 : 0),
    conversationsResolved: widgetMetrics.conversationsResolved + clientResolved,
    qualifiedLeads: widgetMetrics.qualifiedLeads + clientLeadsTotal,
    humanHandovers: widgetMetrics.humanHandovers + clientHandovers,
  });

  return res.json(payload);
});

app.get('/api/sandbox/support-requests', sameOriginTestGuard, guardSandboxRoute, (_req, res) => {
  return res.json({ requests: listAllSandboxSupportRequests() });
});

app.post('/api/sandbox/support-requests', sameOriginTestGuard, guardSandboxRoute, (req, res) => {
  const { businessId, subject, category, message, priority } = req.body || {};
  const cfg = resolveBusinessConfigById(businessId);
  if (!cfg) {
    return res.status(404).json({ code: 'CONFIG_NOT_FOUND', error: 'Empresa sandbox não encontrada.' });
  }
  const cleanSubject = sanitizeTelemetryMessage(subject || '');
  const cleanMessage = sanitizeTelemetryMessage(message || '');
  if (cleanSubject.length < 3 || cleanMessage.length < 5) {
    return res.status(400).json({ error: 'Informe um assunto e a descrição da solicitação.' });
  }
  const created = createSandboxSupportRequest({
    companyId: cfg.id,
    subject: cleanSubject,
    category: ['duvida', 'configuracao', 'erro_tecnico', 'ajuste_comercial'].includes(String(category))
      ? category
      : 'duvida',
    message: cleanMessage,
    priority: priority === 'alta' ? 'alta' : 'normal',
  });
  return res.status(201).json({ request: created });
});

// Standalone embed script & independent demo host page
app.get('/widget.js', (_req, res) => {
  res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=60');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  return res.send(buildEmbeddableWidgetScript());
});

app.get('/widget-test.html', (req, res) => {
  const widgetId = typeof req.query.widgetId === 'string' ? req.query.widgetId : '';
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  return res.send(buildStandaloneWidgetTestHtml(widgetId));
});

interface ResolvedPublicWidget {
  mode: 'supabase_ready' | 'sandbox_test';
  widgetId: string;
  companyId: string;
  companyName: string;
  channelId: string;
  allowedOrigins: string[];
  widgetConfig: ReturnType<typeof getOrCreateSandboxWidgetChannel>['config'];
  businessConfig: BusinessConfig;
}

async function resolvePublicWidgetAndCheckOrigin(
  req: Request,
  res: Response,
  rawWidgetId: string
): Promise<ResolvedPublicWidget | null> {
  const cleanId = sanitizeWidgetText(rawWidgetId, 80);
  if (!/^nw_(test_)?[a-zA-Z0-9_-]{8,64}$/.test(cleanId)) {
    res.status(404).json({ code: 'WIDGET_NOT_FOUND', error: 'Widget não encontrado.' });
    return null;
  }

  let resolved: ResolvedPublicWidget | null = null;

  if (cleanId.startsWith('nw_test_')) {
    if (isSandboxDisabled()) {
      res.status(403).json({
        code: 'SANDBOX_DISABLED_IN_PRODUCTION',
        error: 'Widget sandbox desativado neste ambiente.',
      });
      return null;
    }
    const sandboxEntry = resolveSandboxWidgetChannelByWidgetId(cleanId);
    if (!sandboxEntry || !sandboxEntry.isEnabled) {
      res.status(404).json({ code: 'WIDGET_NOT_FOUND', error: 'Widget sandbox não encontrado ou desativado.' });
      return null;
    }
    const cfg = resolveBusinessConfigById(sandboxEntry.businessId);
    if (!cfg) {
      res.status(404).json({ code: 'WIDGET_CONFIG_MISSING', error: 'Configuração sandbox associada não encontrada.' });
      return null;
    }
    resolved = {
      mode: 'sandbox_test',
      widgetId: sandboxEntry.widgetId,
      companyId: sandboxEntry.businessId,
      companyName: cfg.nomeEmpresa,
      channelId: sandboxEntry.id,
      allowedOrigins: sandboxEntry.allowedOrigins,
      widgetConfig: sandboxEntry.config,
      businessConfig: cfg,
    };
  } else {
    if (!getSupabaseStatus().configured) {
      res.status(503).json({
        code: 'SUPABASE_AUTH_NOT_CONFIGURED',
        error: 'Widget de produção aguarda configuração do banco Supabase no servidor.',
      });
      return null;
    }
    const dbChannel = await resolveActiveWidgetChannelForPublic(cleanId);
    if (!dbChannel) {
      res.status(404).json({ code: 'WIDGET_NOT_FOUND', error: 'Widget não encontrado, inativo ou empresa suspensa.' });
      return null;
    }
    resolved = {
      mode: 'supabase_ready',
      widgetId: dbChannel.widgetId,
      companyId: dbChannel.companyId,
      companyName: dbChannel.companyName,
      channelId: dbChannel.channelId,
      allowedOrigins: dbChannel.allowedOrigins,
      widgetConfig: dbChannel.widgetConfig,
      businessConfig: dbChannel.businessConfig,
    };
  }

  const forwardedHost = (req.headers['x-forwarded-host'] as string)?.split(',')[0]?.trim();
  const originCheck = validateWidgetOrigin({
    originHeader: typeof req.headers.origin === 'string' ? req.headers.origin : undefined,
    refererHeader: typeof req.headers.referer === 'string' ? req.headers.referer : undefined,
    allowedOrigins: resolved.allowedOrigins,
    serverHost: forwardedHost || req.headers.host,
    appUrl: process.env.APP_URL,
    allowPreviewOrigin: resolved.widgetConfig.allowPreviewOrigin,
  });

  if (!originCheck.allowed) {
    res.status(403).json({
      code: 'WIDGET_ORIGIN_FORBIDDEN',
      error: originCheck.reason || 'Domínio não autorizado a utilizar este widget.',
    });
    return null;
  }

  if (originCheck.resolvedOrigin) {
    res.setHeader('Access-Control-Allow-Origin', originCheck.resolvedOrigin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-Visitor-Token');
  }

  return resolved;
}

app.options('/api/widget/:widgetId/*', async (req, res) => {
  const ctx = await resolvePublicWidgetAndCheckOrigin(req, res, req.params.widgetId);
  if (!ctx) return;
  return res.status(204).end();
});

app.get('/api/widget/:widgetId/config', widgetIpRateLimiter, async (req, res) => {
  const ctx = await resolvePublicWidgetAndCheckOrigin(req, res, req.params.widgetId);
  if (!ctx) return;

  // Strictly return public non-sensitive widget appearance & company name only
  return res.json({
    widgetId: ctx.widgetId,
    companyName: ctx.companyName,
    config: ctx.widgetConfig,
    environmentMode: ctx.mode,
  });
});

app.post('/api/widget/:widgetId/session', widgetIpRateLimiter, async (req, res) => {
  const ctx = await resolvePublicWidgetAndCheckOrigin(req, res, req.params.widgetId);
  if (!ctx) return;

  try {
    const incomingToken = req.body?.visitorToken || req.headers['x-visitor-token'];
    const verified = verifyWidgetVisitorToken(incomingToken, ctx.widgetId);

    if (verified && verified.companyId === ctx.companyId) {
      if (ctx.mode === 'sandbox_test') {
        const existing = getSandboxWidgetVisibleMessages(ctx.companyId, verified.conversationId);
        if (existing) {
          return res.json({
            visitorToken: incomingToken,
            conversationId: verified.conversationId,
            attendanceMode: existing.attendanceMode,
            status: existing.status,
            messages: existing.messages,
          });
        }
      } else {
        const existing = await getWidgetVisibleHistory({
          companyId: ctx.companyId,
          conversationId: verified.conversationId,
        });
        if (existing) {
          return res.json({
            visitorToken: incomingToken,
            conversationId: verified.conversationId,
            attendanceMode: existing.attendanceMode,
            status: existing.status,
            messages: existing.messages,
          });
        }
      }
    }

    const visitorKey = `wv_${crypto.randomUUID()}`;
    const visitorName = sanitizeWidgetText(req.body?.visitorName, 80, '');

    let conversationId = '';
    let attendanceMode: 'bot' | 'human' | 'closed' = 'bot';
    let status = 'open';

    if (ctx.mode === 'sandbox_test') {
      const created = createOrResumeSandboxWidgetConversation({
        businessId: ctx.companyId,
        widgetId: ctx.widgetId,
        visitorKey,
        visitorName,
      });
      conversationId = created.id;
      attendanceMode = created.attendanceMode;
      status = created.status;
    } else {
      const created = await ensureWidgetVisitorConversation({
        companyId: ctx.companyId,
        channelId: ctx.channelId,
        visitorKey,
        visitorName,
      });
      conversationId = created.conversationId;
      attendanceMode = created.attendanceMode;
      status = created.status;
    }

    const visitorToken = signWidgetVisitorToken({
      widgetId: ctx.widgetId,
      companyId: ctx.companyId,
      visitorKey,
      conversationId,
      iat: Date.now(),
    });

    return res.status(201).json({
      visitorToken,
      conversationId,
      attendanceMode,
      status,
      messages: [],
    });
  } catch (err: any) {
    return handleTenantRouteError(res, err, 'Erro ao inicializar sessão do widget.');
  }
});

app.get('/api/widget/:widgetId/messages', widgetIpRateLimiter, async (req, res) => {
  const ctx = await resolvePublicWidgetAndCheckOrigin(req, res, req.params.widgetId);
  if (!ctx) return;

  const tokenHeader = req.headers['x-visitor-token'] || extractBearerToken(req);
  const verified = verifyWidgetVisitorToken(tokenHeader, ctx.widgetId);
  if (!verified || verified.companyId !== ctx.companyId) {
    return res.status(401).json({ code: 'INVALID_VISITOR_TOKEN', error: 'Sessão do visitante inválida ou expirada.' });
  }

  try {
    const history =
      ctx.mode === 'sandbox_test'
        ? getSandboxWidgetVisibleMessages(ctx.companyId, verified.conversationId)
        : await getWidgetVisibleHistory({
            companyId: ctx.companyId,
            conversationId: verified.conversationId,
          });

    if (!history) {
      return res.status(404).json({ code: 'CONVERSATION_NOT_FOUND', error: 'Conversa não encontrada.' });
    }

    return res.json({
      conversationId: verified.conversationId,
      attendanceMode: history.attendanceMode,
      status: history.status,
      messages: history.messages,
    });
  } catch (err: any) {
    return handleTenantRouteError(res, err, 'Erro ao consultar mensagens do widget.');
  }
});

app.post('/api/widget/:widgetId/messages', widgetIpRateLimiter, async (req, res) => {
  const ctx = await resolvePublicWidgetAndCheckOrigin(req, res, req.params.widgetId);
  if (!ctx) return;

  const rawContent = req.body?.content;
  if (typeof rawContent !== 'string' || !rawContent.trim()) {
    return res.status(400).json({ code: 'EMPTY_MESSAGE', error: 'Digite uma mensagem antes de enviar.' });
  }
  if (rawContent.length > MAX_WIDGET_MESSAGE_CHARS) {
    return res.status(400).json({
      code: 'MESSAGE_TOO_LONG',
      error: `A mensagem excede o limite de ${MAX_WIDGET_MESSAGE_CHARS} caracteres.`,
    });
  }
  const cleanContent = sanitizeWidgetText(rawContent, MAX_WIDGET_MESSAGE_CHARS);

  try {
    // 1. Verify existing signed visitor session OR issue a fresh one atomically
    let visitorToken = req.body?.visitorToken || req.headers['x-visitor-token'];
    let verified = verifyWidgetVisitorToken(visitorToken, ctx.widgetId);
    let conversationId = '';
    let contactId = '';
    let visitorKey = '';
    let attendanceMode: 'bot' | 'human' | 'closed' = 'bot';

    if (verified && verified.companyId === ctx.companyId) {
      visitorKey = verified.visitorKey;
      conversationId = verified.conversationId;
      if (ctx.mode === 'sandbox_test') {
        const conv = getSandboxWidgetConversation(ctx.companyId, conversationId);
        if (conv) {
          contactId = conv.contactId;
          attendanceMode = conv.attendanceMode;
        } else {
          verified = null;
        }
      } else {
        const ensured = await ensureWidgetVisitorConversation({
          companyId: ctx.companyId,
          channelId: ctx.channelId,
          visitorKey,
        });
        if (ensured.conversationId !== conversationId) {
          // A conversa anterior foi concluída: o navegador precisa de um token da nova,
          // senão a consulta de mensagens continua mostrando a antiga.
          visitorToken = signWidgetVisitorToken({
            widgetId: ctx.widgetId,
            companyId: ctx.companyId,
            visitorKey,
            conversationId: ensured.conversationId,
            iat: Date.now(),
          });
        }
        conversationId = ensured.conversationId;
        contactId = ensured.contactId;
        attendanceMode = ensured.attendanceMode;
      }
    }

    if (!verified) {
      visitorKey = `wv_${crypto.randomUUID()}`;
      if (ctx.mode === 'sandbox_test') {
        const created = createOrResumeSandboxWidgetConversation({
          businessId: ctx.companyId,
          widgetId: ctx.widgetId,
          visitorKey,
        });
        conversationId = created.id;
        contactId = created.contactId;
        attendanceMode = created.attendanceMode;
      } else {
        const created = await ensureWidgetVisitorConversation({
          companyId: ctx.companyId,
          channelId: ctx.channelId,
          visitorKey,
        });
        conversationId = created.conversationId;
        contactId = created.contactId;
        attendanceMode = created.attendanceMode;
      }
      visitorToken = signWidgetVisitorToken({
        widgetId: ctx.widgetId,
        companyId: ctx.companyId,
        visitorKey,
        conversationId,
        iat: Date.now(),
      });
    }

    // 2. Per-visitor session anti-abuse rate limit (prevents Gemini quota drain)
    const sessionLimit = checkWidgetVisitorSessionRate(ctx.widgetId, visitorKey);
    if (!sessionLimit.allowed) {
      res.setHeader('Retry-After', String(sessionLimit.retryAfterSec || 60));
      return res.status(429).json({
        code: 'WIDGET_SESSION_RATE_LIMITED',
        error: `Muitas mensagens em sequência. Aguarde ${sessionLimit.retryAfterSec}s para enviar novamente.`,
      });
    }

    // 3. Save incoming visitor message
    if (ctx.mode === 'sandbox_test') {
      appendSandboxWidgetMessage({
        businessId: ctx.companyId,
        conversationId,
        senderType: 'contact',
        content: cleanContent,
      });
    } else {
      await recordWidgetMessageAndLead({
        companyId: ctx.companyId,
        conversationId,
        contactId,
        senderType: 'contact',
        content: cleanContent,
      });
    }

    // 4. Strictly enforce Human Takeover AI Pause policy BEFORE calling Gemini
    const policy = evaluateInboxAiPolicy({
      attendanceMode,
      senderType: 'contact',
    });

    if (!policy.aiAllowed) {
      const updated =
        ctx.mode === 'sandbox_test'
          ? getSandboxWidgetVisibleMessages(ctx.companyId, conversationId)
          : await getWidgetVisibleHistory({ companyId: ctx.companyId, conversationId });

      return res.status(201).json({
        visitorToken,
        conversationId,
        attendanceMode: updated?.attendanceMode || attendanceMode,
        aiPaused: true,
        pauseReason: policy.pauseReason,
        reply: null,
        messages: updated?.messages || [],
      });
    }

    // 5. Enforce per-company usage limits before calling Gemini (in Supabase mode)
    if (ctx.mode === 'supabase_ready') {
      const limitCheck = await checkCompanyAiLimitBeforeCall(ctx.companyId);
      if (!limitCheck.allowed) {
        return res.status(limitCheck.code === 'COMPANY_USAGE_LIMIT_REACHED' ? 429 : 403).json({
          code: limitCheck.code,
          error: limitCheck.reason,
        });
      }
    }

    // 6. Load conversation history for central AI engine
    const historySnapshot =
      ctx.mode === 'sandbox_test'
        ? getSandboxWidgetVisibleMessages(ctx.companyId, conversationId)
        : await getWidgetVisibleHistory({ companyId: ctx.companyId, conversationId });

    const historyMessages = (historySnapshot?.messages || []).slice(-20);
    const contents = historyMessages.map((m) => ({
      role: (m.senderType === 'contact' ? 'user' : 'model') as 'user' | 'model',
      parts: [{ text: m.content.slice(0, MAX_WIDGET_MESSAGE_CHARS) }],
    }));

    let replyText = '';
    let aiAnalysis: any = null;
    let modelUsed: string | null = null;
    let usedFallback = false;
    let fallbackReason: string | null = null;
    const systemInstruction = buildSystemPrompt(ctx.businessConfig);
    const promptChars = systemInstruction.length + JSON.stringify(contents).length;

    try {
      const aiOut = await generateContentWithRetryAndFallback({
        contents,
        systemInstruction,
        responseMimeType: 'application/json',
      });
      modelUsed = aiOut.modelUsed;
      try {
        const parsed = JSON.parse(aiOut.text || '{}');
        replyText = parsed.reply || aiOut.text;
        aiAnalysis = parsed.analysis || null;
      } catch {
        replyText = aiOut.text;
      }
      trackAiCallUsage({
        scopeId: ctx.companyId,
        persistToCompanyDb: ctx.mode === 'supabase_ready',
        conversationId,
        channelType: 'web_widget',
        usageMetadata: aiOut.usageMetadata,
        promptChars,
        replyChars: (aiOut.text || '').length,
        modelUsed,
        usedFallback: false,
      });
    } catch (aiErr: any) {
      usedFallback = true;
      fallbackReason = aiErr instanceof GeminiUnavailableError ? aiErr.reasonCode : 'UPSTREAM_ERROR';
      const fb = generateFallbackChatResponse(
        ctx.businessConfig,
        historyMessages.map((m) => ({
          role: m.senderType === 'contact' ? 'user' : 'assistant',
          content: m.content,
        }))
      );
      replyText = fb.reply;
      aiAnalysis = fb.analysis;
      trackAiCallUsage({
        scopeId: ctx.companyId,
        persistToCompanyDb: ctx.mode === 'supabase_ready',
        conversationId,
        channelType: 'web_widget',
        usageMetadata: null,
        promptChars,
        replyChars: replyText.length,
        modelUsed: null,
        usedFallback: true,
        errorCode: fallbackReason,
      });
    }

    // 7. Persist bot reply & lead signals inside the same company_id
    if (ctx.mode === 'sandbox_test') {
      appendSandboxWidgetMessage({
        businessId: ctx.companyId,
        conversationId,
        senderType: 'bot',
        content: replyText,
        aiAnalysis,
        aiModelUsed: modelUsed,
        usedFallback,
        fallbackReason,
      });
    } else {
      await recordWidgetMessageAndLead({
        companyId: ctx.companyId,
        conversationId,
        contactId,
        senderType: 'bot',
        content: replyText,
        aiAnalysis,
        aiModelUsed: modelUsed,
        usedFallback,
        fallbackReason,
      });
    }

    const finalSnapshot =
      ctx.mode === 'sandbox_test'
        ? getSandboxWidgetVisibleMessages(ctx.companyId, conversationId)
        : await getWidgetVisibleHistory({ companyId: ctx.companyId, conversationId });

    return res.status(201).json({
      visitorToken,
      conversationId,
      attendanceMode: finalSnapshot?.attendanceMode || 'bot',
      aiPaused: false,
      reply: replyText,
      messages: finalSnapshot?.messages || [],
      meta: {
        source: usedFallback ? 'local_fallback' : 'gemini',
        modelUsed,
        isFallback: usedFallback,
      },
    });
  } catch (err: any) {
    return handleTenantRouteError(res, err, 'Erro ao processar mensagem do widget.');
  }
});

// Register or update a sandboxed test configuration (cannot overwrite official presets; disabled in production)
app.post('/api/test-configs', sameOriginTestGuard, guardSandboxRoute, configRateLimiter, (req, res) => {
  const result = validateAndNormalizeSandboxConfig(req.body?.config ?? req.body);
  if ('error' in result) {
    const status = result.error.includes('oficiais') ? 403 : 400;
    return res.status(status).json({ error: result.error });
  }

  storeSandboxConfig(result.config);
  return res.json({ config: result.config });
});

// Chat endpoint: resolves businessConfig strictly on the server by businessId or authenticated companyId
app.post('/api/chat', sameOriginTestGuard, aiRateLimiter, async (req, res) => {
  if (req.body && typeof req.body === 'object' && 'businessConfig' in req.body) {
    return res.status(400).json({
      error: 'O navegador não pode enviar businessConfig diretamente. Informe apenas um businessId válido registrado no servidor.',
    });
  }

  if (req.body?.attendanceMode === 'human') {
    return res.status(409).json({
      code: 'AI_PAUSED_HUMAN_CARE',
      error: 'IA pausada: esta conversa está sob atendimento humano.',
    });
  }

  const { messages } = req.body || {};
  const resolved = await resolveTargetBusinessConfigForAi(req);
  if ('error' in resolved) {
    return res.status(resolved.status).json({
      code: resolved.code,
      error: resolved.error,
    });
  }
  const businessConfig = resolved.config;

  const msgCheck = validateMessagesArray(messages, MAX_MESSAGES_PER_CHAT);
  if ('error' in msgCheck) {
    return res.status(400).json({ error: msgCheck.error });
  }

  try {
    const systemInstruction = buildSystemPrompt(businessConfig);
    const contents = msgCheck.normalized.map((msg) => ({
      role: (msg.role === 'user' ? 'user' : 'model') as 'user' | 'model',
      parts: [{ text: msg.content }],
    }));
    const promptChars = systemInstruction.length + JSON.stringify(contents).length;

    const { text: rawText, modelUsed, usageMetadata } = await generateContentWithRetryAndFallback({
      contents,
      systemInstruction,
      responseMimeType: 'application/json',
    });

    trackAiCallUsage({
      scopeId: businessConfig.id,
      persistToCompanyDb: resolved.isRealCompany,
      channelType: 'simulator',
      usageMetadata,
      promptChars,
      replyChars: (rawText || '').length,
      modelUsed,
      usedFallback: false,
    });

    let parsedData: any;
    try {
      parsedData = JSON.parse(rawText || '{}');
    } catch {
      const jsonMatch = rawText.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        parsedData = JSON.parse(jsonMatch[0]);
      } else {
        parsedData = {
          reply: rawText,
          analysis: {
            intent: 'INFORMAÇÃO',
            leadScore: 'MORNO',
            customerNeeds: 'Atendimento e esclarecimento de dúvidas',
            objectionDetected: null,
            objectionStrategy: null,
            recommendedProduct: null,
            nextStep: 'Oferecer assistência adicional',
            isWarmSignal: false,
            requiresHumanHandover: false,
            extractedLeadData: {},
          },
        };
      }
    }

    return res.json({
      ...parsedData,
      meta: {
        source: 'gemini',
        modelUsed,
        isFallback: false,
        fallbackReason: null,
      },
    });
  } catch (error: any) {
    const reasonCode = error instanceof GeminiUnavailableError ? error.reasonCode : 'UPSTREAM_ERROR';
    const fallbackResponse = generateFallbackChatResponse(businessConfig, msgCheck.normalized);
    trackAiCallUsage({
      scopeId: businessConfig.id,
      persistToCompanyDb: resolved.isRealCompany,
      channelType: 'simulator',
      usageMetadata: null,
      promptChars: JSON.stringify(msgCheck.normalized).length,
      replyChars: String(fallbackResponse.reply || '').length,
      modelUsed: null,
      usedFallback: true,
      errorCode: reasonCode,
    });
    return res.json({
      ...fallbackResponse,
      meta: {
        source: 'local_fallback',
        modelUsed: null,
        isFallback: true,
        fallbackReason: reasonCode,
      },
    });
  }
});

// Gera a base de conhecimento de um nicho com a IA (ou o modelo básico de contingência). Não grava nada.
async function generateBusinessPresetFromNiche(nicheDescription: string): Promise<{ config: BusinessConfig; meta: { source: string; modelUsed: string | null; isFallback: boolean; fallbackReason: string | null } }> {
  const prompt = `Gere uma configuração completa de Base de Conhecimento Empresarial para o Robô de Atendimento & Vendas, exatamente no padrão das 14 seções do Prompt Mestre para o seguinte negócio ou nicho: "${nicheDescription}".

Retorne um JSON com o seguinte formato exato:
{
  "nomeEmpresa": "Nome Fantasia Criativo e Profissional",
  "nicho": "Nicho Exato",
  "icone": "Building2 | Stethoscope | ShoppingBag | Scissors | UtensilsCrossed | Dumbbell | GraduationCap | Laptop | Wrench | Car | Sparkles | HeartHandshake",
  "slogan": "Slogan de alto impacto focado em benefícios",
  "produtosServicos": "- Lista com 4 a 6 produtos ou serviços principais detalhados",
  "precos": "- Tabela de preços clara, planos ou faixas de valores realistas em R$",
  "promocoes": "Promoção vigente de atração ou condição especial",
  "formasPagamento": "Formas de pagamento (PIX com desconto, Cartão x vezes, etc.)",
  "horarios": "Horários de atendimento e funcionamento",
  "endereco": "Endereço físico ou indicação se é 100% online",
  "prazos": "Prazos de entrega, agendamento ou liberação de acesso",
  "politicaTroca": "Política de trocas, devoluções, cancelamento ou ajustes",
  "garantias": "Garantias reais de satisfação ou conformidade",
  "linkPagamento": "https://pay.empresa.exemplo.com/checkout",
  "linkSite": "https://empresa.exemplo.com",
  "whatsapp": "(11) 99999-8888",
  "instagram": "@empresa.oficial",
  "atendimentoHumano": "Nome do responsável técnico ou setor para transbordo humano",
  "perguntasFrequentes": "P: Dúvida 1?\\nR: Resposta 1\\n\\nP: Dúvida 2?\\nR: Resposta 2",
  "tomDeVoz": "Descrição do tom de voz comercial ideal para este nicho"
}`;

  try {
    const { text: rawText, modelUsed } = await generateContentWithRetryAndFallback({
      contents: prompt,
      responseMimeType: 'application/json',
    });

    const parsed = JSON.parse(rawText || '{}');
    const safeId = `sandbox_ai_${nicheDescription.toLowerCase().replace(/[^a-z0-9]/g, '_').slice(0, 24)}_${Date.now()}`;
    const validated = validateAndNormalizeSandboxConfig({ ...parsed, id: safeId });
    if ('error' in validated) {
      throw new GeminiUnavailableError('INVALID_AI_OUTPUT', validated.error);
    }

    return {
      config: validated.config,
      meta: {
        source: 'gemini',
        modelUsed,
        isFallback: false,
        fallbackReason: null,
      },
    };
  } catch (error: any) {
    const reasonCode = error instanceof GeminiUnavailableError ? error.reasonCode : 'UPSTREAM_ERROR';
    const cleanNiche = nicheDescription;
    const fallbackPreset: BusinessConfig = {
      id: `sandbox_fallback_${cleanNiche.toLowerCase().replace(/[^a-z0-9]/g, '_').slice(0, 20) || 'nicho'}_${Date.now()}`,
      nomeEmpresa: `${cleanNiche} Prime`,
      nicho: cleanNiche,
      icone: 'Sparkles',
      slogan: `Excelência e dedicação em ${cleanNiche} para você.`,
      produtosServicos: `- Atendimento e Consultoria Especializada em ${cleanNiche}\n- Plano Standard com Acompanhamento\n- Plano Premium Completo com Suporte Prioritário\n- Pacote Personalizado sob Demanda`,
      precos: `- Avaliação Inicial: Gratuita / Sob Consulta\n- Plano Standard: A partir de R$ 180,00\n- Plano Premium: A partir de R$ 390,00\n- Pacote Personalizado: Orçamento sob medida`,
      promocoes: `10% de desconto no pagamento à vista via PIX para novos clientes esta semana.`,
      formasPagamento: `PIX à vista (com 10% OFF), Cartão de Crédito em até 12x sem juros, Boleto Bancário.`,
      horarios: `Segunda a Sexta: 08h às 19h | Sábados: 09h às 14h | Atendimento Online 24h`,
      endereco: `Atendimento Presencial e Online em todo o Brasil.`,
      prazos: `Agendamentos em até 24h ou liberação de acesso imediata após confirmação.`,
      politicaTroca: `Garantia de satisfação ou ajuste gratuito em até 7 dias corridos.`,
      garantias: `Garantia total de qualidade e conformidade com os mais altos padrões do setor.`,
      linkPagamento: `https://pay.empresa.com.br/checkout`,
      linkSite: `https://empresa.com.br`,
      whatsapp: `(11) 99999-8888`,
      instagram: `@${cleanNiche.toLowerCase().replace(/[^a-z0-9]/g, '')}.oficial`,
      atendimentoHumano: `Consultor Comercial Responsável`,
      perguntasFrequentes: `P: Como agendar ou contratar?\nR: Basta nos enviar uma mensagem com seu nome e horário de preferência que confirmamos na hora!\n\nP: Quais são as formas de pagamento?\nR: Aceitamos PIX com 10% de desconto ou Cartão em até 12x sem juros.`,
      tomDeVoz: `Consultivo, prestativo, empático, ágil e acolhedor.`,
    };

    return {
      config: fallbackPreset,
      meta: {
        source: 'local_fallback',
        modelUsed: null,
        isFallback: true,
        fallbackReason: reasonCode,
      },
    };
  }
}

// Endpoint to generate a sandbox business knowledge base with AI (disabled in production)
app.post('/api/generate-business-preset', sameOriginTestGuard, guardSandboxRoute, aiRateLimiter, async (req, res) => {
  const nicheDescription = sanitizeShortText(req.body?.nicheDescription, 200);
  if (nicheDescription.length < 3) {
    return res.status(400).json({ error: 'nicheDescription é obrigatório (entre 3 e 200 caracteres).' });
  }
  const result = await generateBusinessPresetFromNiche(nicheDescription);
  storeSandboxConfig(result.config);
  return res.json(result);
});

// Mesma geração, para a empresa real logada (Atendente IA > Configuração). Não grava nada: a pessoa revisa e clica em Salvar.
app.post('/api/companies/:companyId/generate-business-preset', sameOriginTestGuard, aiRateLimiter, requireAuth, async (req, res) => {
  try {
    assertCompanyScope(req.authContext!.actor, req.params.companyId, ['company_admin']);
    const nicheDescription = sanitizeShortText(req.body?.nicheDescription, 200);
    if (nicheDescription.length < 3) {
      return res.status(400).json({ code: 'INVALID_NICHE', error: 'Descreva o nicho com pelo menos 3 letras (máximo 200).' });
    }
    const result = await generateBusinessPresetFromNiche(nicheDescription);
    return res.json(result);
  } catch (err: any) {
    return handleTenantRouteError(res, err, 'Erro ao gerar a base de conhecimento com IA.');
  }
});

// ----------------------------------------------------------------------------
// Tour guiado: estado por pessoa e por empresa (migration 031). Se a tabela não existir, o app segue
// normal: a resposta diz available:false e o cartão do tour simplesmente não aparece.
// ----------------------------------------------------------------------------
app.get('/api/companies/:companyId/onboarding', sameOriginTestGuard, requireAuth, async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  try {
    const scope = assertCompanyScope(req.authContext!.actor, req.params.companyId);
    if (scope.role === 'superadmin_nech') {
      return res.json({ available: false, tourStatus: 'completed' });
    }
    try {
      const tourStatus = await readTourStatus(getSupabaseAdminClient(), req.authContext!.actor.userId, scope.companyId);
      return res.json({ available: true, tourStatus });
    } catch (dbErr: any) {
      recordRuntimeTechnicalEvent({
        level: 'warn',
        source: 'server',
        code: 'ONBOARDING_READ_FAILED',
        message: sanitizeErrorText(dbErr?.message),
      });
      return res.json({ available: false, tourStatus: 'completed' });
    }
  } catch (err: any) {
    return handleTenantRouteError(res, err, 'Erro ao carregar o tour guiado.');
  }
});

app.post('/api/companies/:companyId/onboarding', sameOriginTestGuard, requireAuth, async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  try {
    const scope = assertCompanyScope(req.authContext!.actor, req.params.companyId);
    const status = parseTourStatusBody(req.body);
    if (!status) {
      return res.status(400).json({ code: 'INVALID_TOUR_STATUS', error: 'Estado do tour inválido.' });
    }
    if (scope.role === 'superadmin_nech') {
      return res.json({ ok: true, tourStatus: status });
    }
    await saveTourStatus(getSupabaseAdminClient(), req.authContext!.actor.userId, scope.companyId, status);
    return res.json({ ok: true, tourStatus: status });
  } catch (err: any) {
    return handleTenantRouteError(res, err, 'Erro ao salvar o estado do tour guiado.');
  }
});

// ----------------------------------------------------------------------------
// Ajuda com o app (Atendente IA > Ajuda com o app): responde dúvidas de uso e PROPÕE preenchimentos
// da base de conhecimento. Não grava nada: quem grava é o administrador, pelo PUT agent-config.
// ----------------------------------------------------------------------------
app.post('/api/companies/:companyId/app-assistant/chat', sameOriginTestGuard, aiRateLimiter, requireAuth, async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  try {
    const scope = assertCompanyScope(req.authContext!.actor, req.params.companyId);
    const message = sanitizeUserMessage(req.body?.message);
    if (message.length < 1) {
      return res.status(400).json({ code: 'EMPTY_MESSAGE', error: 'Escreva sua dúvida para continuar.' });
    }
    const history = sanitizeHistory(req.body?.history);
    const canConfigure = scope.role === 'company_admin' || scope.role === 'superadmin_nech';
    const canSeeFinance = scope.role !== 'company_viewer';
    const canSeeTeam = canConfigure;

    const activeConfig = await getActiveAgentConfigForCompany(
      req.authContext!.actor,
      req.authContext!.accessToken,
      scope.companyId
    );
    const workspaceConfig = (activeConfig?.business_data ?? null) as unknown as Record<string, unknown> | null;
    const companyName =
      sanitizeShortText(workspaceConfig?.nomeEmpresa, 120) || 'sua empresa';

    const systemInstruction = buildAppAssistantSystemPrompt({
      manual: buildManualText(canSeeFinance, canSeeTeam),
      config: workspaceConfig,
      canConfigure,
      companyName,
    });
    const contents = [...history, { role: 'user' as const, content: message }].map((turn) => ({
      role: turn.role,
      parts: [{ text: turn.content }],
    }));
    const promptChars = systemInstruction.length + JSON.stringify(contents).length;

    try {
      const { text: rawText, modelUsed, usageMetadata } = await generateContentWithRetryAndFallback({
        contents,
        systemInstruction,
        responseMimeType: 'application/json',
      });
      trackAiCallUsage({
        scopeId: scope.companyId,
        persistToCompanyDb: true,
        channelType: 'other',
        usageMetadata,
        promptChars,
        replyChars: (rawText || '').length,
        modelUsed,
        usedFallback: false,
      });
      const parsed = parseAppAssistantOutput(rawText, canConfigure);
      return res.json({ ...parsed, canConfigure, meta: { source: 'gemini', modelUsed, isFallback: false } });
    } catch (aiErr: any) {
      const reasonCode = aiErr instanceof GeminiUnavailableError ? aiErr.reasonCode : 'UPSTREAM_ERROR';
      return res.json({
        reply: APP_ASSISTANT_FALLBACK_REPLY,
        proposals: [],
        canConfigure,
        meta: { source: 'local_fallback', modelUsed: null, isFallback: true, fallbackReason: reasonCode },
      });
    }
  } catch (err: any) {
    return handleTenantRouteError(res, err, 'Erro ao falar com o assistente de ajuda.');
  }
});

// Endpoint to generate closing summary for CRM (server-resolved config + validated messages)
app.post('/api/generate-lead-summary', sameOriginTestGuard, aiRateLimiter, async (req, res) => {
  if (req.body && typeof req.body === 'object' && 'businessConfig' in req.body) {
    return res.status(400).json({
      error: 'O navegador não pode enviar businessConfig diretamente. Informe apenas businessId.',
    });
  }

  const resolved = await resolveTargetBusinessConfigForAi(req);
  if ('error' in resolved) {
    return res.status(resolved.status).json({ code: resolved.code, error: resolved.error });
  }
  const businessConfig = resolved.config;

  const msgCheck = validateMessagesArray(req.body?.messages, 40);
  if ('error' in msgCheck) {
    return res.status(400).json({ error: msgCheck.error });
  }

  const prompt = `Analise este histórico de conversa comercial da empresa "${businessConfig.nomeEmpresa}" e gere um resumo estruturado para o time de vendas humano assumir ou registrar no CRM.

Histórico:
${JSON.stringify(msgCheck.normalized, null, 2)}

Retorne um JSON com:
{
  "nomeCliente": "Nome identificado ou 'Cliente'",
  "temperatura": "FRIO" | "MORNO" | "QUENTE" | "PRONTO",
  "dorPrincipal": "Qual dor ou necessidade o cliente quer resolver",
  "produtoInteresse": "Produto ou serviço de maior interesse",
  "objecoesIdentificadas": ["Lista de objeções levantadas"],
  "proximaAcaoRecomendada": "Ação imediata para o consultor humano fechar",
  "resumoExecutivo": "Parágrafo executivo de 3 linhas resumindo a negociação"
}`;

  try {
    const { text: rawText, modelUsed, usageMetadata } = await generateContentWithRetryAndFallback({
      contents: prompt,
      responseMimeType: 'application/json',
    });

    trackAiCallUsage({
      scopeId: businessConfig.id,
      persistToCompanyDb: resolved.isRealCompany,
      channelType: 'summary',
      usageMetadata,
      promptChars: prompt.length,
      replyChars: (rawText || '').length,
      modelUsed,
      usedFallback: false,
    });

    const parsed = JSON.parse(rawText || '{}');
    return res.json({
      ...parsed,
      meta: {
        source: 'gemini',
        modelUsed,
        isFallback: false,
        fallbackReason: null,
      },
    });
  } catch (error: any) {
    const reasonCode = error instanceof GeminiUnavailableError ? error.reasonCode : 'UPSTREAM_ERROR';
    trackAiCallUsage({
      scopeId: businessConfig.id,
      persistToCompanyDb: resolved.isRealCompany,
      channelType: 'summary',
      usageMetadata: null,
      promptChars: prompt.length,
      replyChars: 0,
      modelUsed: null,
      usedFallback: true,
      errorCode: reasonCode,
    });
    const lastUserMsg = [...msgCheck.normalized].reverse().find((m) => m.role === 'user')?.content || 'Interesse geral';
    return res.json({
      nomeCliente: 'Cliente em Atendimento',
      temperatura: 'QUENTE',
      dorPrincipal: lastUserMsg,
      produtoInteresse: businessConfig.nicho || 'Serviços Principais',
      objecoesIdentificadas: [],
      proximaAcaoRecomendada: 'Chamar no WhatsApp e formalizar proposta comercial',
      resumoExecutivo: `Cliente em contato recente solicitando informações sobre ${businessConfig.nicho || 'serviços'}. Apresentou interesse ativo e está pronto para receber proposta e condições de pagamento.`,
      meta: {
        source: 'local_fallback',
        modelUsed: null,
        isFallback: true,
        fallbackReason: reasonCode,
      },
    });
  }
});

// Allowed webhook events & strict SSRF-safe dispatcher
const ALLOWED_WEBHOOK_EVENTS = new Set(['lead.closed', 'lead.qualified', 'lead.handover', 'lead.test']);
const VALID_TOKEN_REGEX = /^[\x21-\x7E]{8,256}$/;

app.post('/api/webhook/dispatch', sameOriginTestGuard, guardSandboxRoute, webhookRateLimiter, async (req, res) => {
  const { url, secretToken, event, data, headers } = req.body || {};

  // Reject arbitrary client-supplied headers to prevent header injection
  if (headers !== undefined) {
    return res.status(400).json({
      success: false,
      statusCode: 400,
      error: 'Cabeçalhos arbitrários enviados pelo navegador não são permitidos.',
      durationMs: 0,
    });
  }

  if (!url || typeof url !== 'string' || url.length > 500) {
    return res.status(400).json({
      success: false,
      statusCode: 400,
      error: 'URL do webhook inválida.',
      durationMs: 0,
    });
  }

  if (!event || typeof event !== 'string' || !ALLOWED_WEBHOOK_EVENTS.has(event)) {
    return res.status(400).json({
      success: false,
      statusCode: 400,
      error: 'Evento de webhook não permitido.',
      durationMs: 0,
    });
  }

  if (secretToken !== undefined && secretToken !== '') {
    if (typeof secretToken !== 'string' || !VALID_TOKEN_REGEX.test(secretToken)) {
      return res.status(400).json({
        success: false,
        statusCode: 400,
        error: 'Token de autenticação inválido. Quando informado, deve ter entre 8 e 256 caracteres ASCII sem espaços ou quebras de linha.',
        durationMs: 0,
      });
    }
  }

  if (data !== undefined && (typeof data !== 'object' || data === null || Array.isArray(data))) {
    return res.status(400).json({
      success: false,
      statusCode: 400,
      error: 'Campo data do webhook deve ser um objeto JSON válido.',
      durationMs: 0,
    });
  }

  const payloadString = JSON.stringify({
    event,
    timestamp: new Date().toISOString(),
    source: 'Prompt Mestre - Robô de Vendas',
    data: data || {},
  });

  if (Buffer.byteLength(payloadString, 'utf8') > 32768) {
    return res.status(400).json({
      success: false,
      statusCode: 400,
      error: 'Payload do webhook excede o limite de 32KB.',
      durationMs: 0,
    });
  }

  const requestHeaders: Record<string, string> = {
    'Content-Type': 'application/json',
    'User-Agent': 'PromptMestre-Webhook/1.0',
  };

  if (typeof secretToken === 'string' && secretToken.length > 0) {
    requestHeaders['Authorization'] = `Bearer ${secretToken}`;
    requestHeaders['X-Webhook-Secret'] = secretToken;
  }

  const startTime = Date.now();
  try {
    const response = await safeDispatchWebhook({
      initialUrl: url.trim(),
      headers: requestHeaders,
      body: payloadString,
    });

    const durationMs = Date.now() - startTime;
    const isOk = response.statusCode >= 200 && response.statusCode < 300;
    if (!isOk) {
      recordRuntimeWebhookError({
        statusCode: response.statusCode,
        targetUrl: url.trim(),
        message: response.bodyText || `HTTP ${response.statusCode}`,
      });
    }

    return res.json({
      success: isOk,
      statusCode: response.statusCode,
      statusText: response.statusMessage,
      durationMs,
      response: response.bodyText,
    });
  } catch (err: any) {
    const durationMs = Date.now() - startTime;
    const safeMsg = sanitizeErrorText(err?.message);
    const isBlocked = safeMsg.includes('bloqueado') || safeMsg.includes('Protocolo') || safeMsg.includes('Credenciais') || safeMsg.includes('Redirecionamento');
    const statusCode = isBlocked ? 403 : 400;
    recordRuntimeWebhookError({
      statusCode,
      targetUrl: url.trim(),
      message: safeMsg,
    });

    return res.status(statusCode).json({
      success: false,
      statusCode,
      error: safeMsg || 'Falha ao conectar com o endpoint de webhook.',
      durationMs,
    });
  }
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`🚀 Servidor Robô de Vendas rodando em http://0.0.0.0:${PORT}`);
  });
}

startServer();