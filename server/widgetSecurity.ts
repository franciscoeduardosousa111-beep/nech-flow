import crypto from 'crypto';
import { WebWidgetAppearanceConfig } from '../src/types';

/**
 * Security, Origin Authorization & Signed Visitor Session helpers for
 * Nech Flow Web Widget (Phase 6).
 */

const EPHEMERAL_FALLBACK_KEY = crypto.randomBytes(32).toString('hex');

function getVisitorSigningKey(): string {
  const configured = process.env.NECH_ENCRYPTION_KEY?.trim();
  if (configured && configured.length >= 16) {
    return configured;
  }
  return EPHEMERAL_FALLBACK_KEY;
}

export function generatePublicWidgetId(prefix: 'nw_' | 'nw_test_' = 'nw_'): string {
  return `${prefix}${crypto.randomBytes(12).toString('hex')}`;
}

export function sanitizeWidgetText(value: unknown, maxLen: number, fallback = ''): string {
  if (typeof value !== 'string') return fallback;
  return value
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .trim()
    .slice(0, maxLen);
}

/**
 * Normalizes and validates allowed website origins/domains configured for a widget.
 * Wildcards (`*`) and unsafe schemes (`javascript:`, `data:`) are strictly rejected.
 */
export function normalizeAllowedOrigins(rawOrigins: unknown): string[] {
  const items: string[] = Array.isArray(rawOrigins)
    ? rawOrigins.map((v) => String(v || ''))
    : typeof rawOrigins === 'string'
    ? rawOrigins.split(/[\n,;]+/)
    : [];

  const result: string[] = [];
  const seen = new Set<string>();

  for (const rawItem of items) {
    const item = rawItem.trim().toLowerCase();
    if (!item) continue;

    if (item.includes('*')) {
      throw new Error('Curingas (*) não são permitidos na lista de domínios autorizados.');
    }

    let candidateUrl = item;
    if (!candidateUrl.startsWith('http://') && !candidateUrl.startsWith('https://')) {
      const isLocal =
        candidateUrl.startsWith('localhost') ||
        candidateUrl.startsWith('127.0.0.1') ||
        candidateUrl.startsWith('[::1]');
      candidateUrl = `${isLocal ? 'http' : 'https'}://${candidateUrl}`;
    }

    let parsed: URL;
    try {
      parsed = new URL(candidateUrl);
    } catch {
      throw new Error(`Domínio ou origem inválido: "${rawItem.trim().slice(0, 60)}".`);
    }

    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      throw new Error('Apenas origens http:// ou https:// são permitidas.');
    }
    if (parsed.username || parsed.password) {
      throw new Error('Credenciais embutidas não são permitidas na origem do widget.');
    }
    if (!parsed.hostname || parsed.hostname.length > 253) {
      throw new Error('Nome de domínio inválido na configuração do widget.');
    }

    const normalizedOrigin = parsed.origin.toLowerCase();
    if (!seen.has(normalizedOrigin)) {
      seen.add(normalizedOrigin);
      result.push(normalizedOrigin);
    }
    if (result.length >= 20) break;
  }

  return result;
}

export function validateWidgetAppearanceConfig(
  raw: unknown,
  companyName: string
): WebWidgetAppearanceConfig {
  const obj = raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as any) : {};
  const rawColor = typeof obj.primaryColor === 'string' ? obj.primaryColor.trim() : '';
  const primaryColor = /^#[0-9a-fA-F]{6}$/.test(rawColor) ? rawColor : '#4F46E5';
  const position = obj.position === 'bottom-left' ? 'bottom-left' : 'bottom-right';

  return {
    title: sanitizeWidgetText(obj.title, 80, companyName || 'Atendimento Online'),
    subtitle: sanitizeWidgetText(obj.subtitle, 80, 'Atendente Inteligente'),
    welcomeMessage: sanitizeWidgetText(
      obj.welcomeMessage,
      400,
      `Olá! Bem-vindo(a) à ${companyName || 'nossa empresa'}. Como posso ajudar você hoje?`
    ),
    primaryColor,
    position,
    placeholder: sanitizeWidgetText(obj.placeholder, 100, 'Digite sua dúvida aqui...'),
    allowPreviewOrigin: obj.allowPreviewOrigin !== false,
  };
}

function extractOriginFromHeaders(originHeader?: string, refererHeader?: string): string | null {
  if (originHeader && originHeader.trim()) {
    try {
      return new URL(originHeader.trim()).origin.toLowerCase();
    } catch {
      return '__INVALID__';
    }
  }
  if (refererHeader && refererHeader.trim()) {
    try {
      return new URL(refererHeader.trim()).origin.toLowerCase();
    } catch {
      return '__INVALID__';
    }
  }
  return null;
}

function doesOriginMatchEntry(requestOrigin: string, allowedEntry: string): boolean {
  if (requestOrigin === allowedEntry) return true;
  try {
    const reqUrl = new URL(requestOrigin);
    const allowedUrl = new URL(allowedEntry);
    // Allow matching hostname with same scheme (or https request matching domain normalized entry)
    if (reqUrl.hostname === allowedUrl.hostname && reqUrl.port === allowedUrl.port) {
      return reqUrl.protocol === allowedUrl.protocol || (reqUrl.protocol === 'https:' && allowedUrl.protocol === 'https:');
    }
    return false;
  } catch {
    return false;
  }
}

export interface WidgetOriginCheckResult {
  allowed: boolean;
  resolvedOrigin: string | null;
  reason?: string;
}

/**
 * Validates whether a site Origin/Referer is authorized to embed/call the widget.
 * Never returns a wildcard CORS origin.
 */
export function validateWidgetOrigin(params: {
  originHeader?: string;
  refererHeader?: string;
  allowedOrigins: string[];
  serverHost?: string;
  appUrl?: string;
  allowPreviewOrigin: boolean;
}): WidgetOriginCheckResult {
  const extracted = extractOriginFromHeaders(params.originHeader, params.refererHeader);

  if (extracted === '__INVALID__') {
    return {
      allowed: false,
      resolvedOrigin: null,
      reason: 'Cabeçalho de origem inválido.',
    };
  }

  // Build platform preview host origins (used only when allowPreviewOrigin is enabled)
  const previewOrigins: string[] = [];
  if (params.allowPreviewOrigin) {
    if (params.serverHost) {
      const cleanHost = params.serverHost.trim().toLowerCase();
      previewOrigins.push(`http://${cleanHost}`, `https://${cleanHost}`);
    }
    if (params.appUrl) {
      try {
        previewOrigins.push(new URL(params.appUrl).origin.toLowerCase());
      } catch {
        // ignore invalid APP_URL
      }
    }
    previewOrigins.push('http://localhost:3000', 'http://127.0.0.1:3000');
  }

  if (!extracted) {
    // Missing Origin & Referer (e.g. non-browser CLI/direct call)
    if (!params.allowPreviewOrigin) {
      return {
        allowed: false,
        resolvedOrigin: null,
        reason: 'Origem do site não informada e modo estrito de domínio ativo.',
      };
    }
    return { allowed: true, resolvedOrigin: null };
  }

  const normalizedAllowed = (params.allowedOrigins || []).map((o) => o.toLowerCase());
  const matchesConfiguredDomain = normalizedAllowed.some((entry) =>
    doesOriginMatchEntry(extracted, entry)
  );
  if (matchesConfiguredDomain) {
    return { allowed: true, resolvedOrigin: extracted };
  }

  const matchesPreviewHost =
    params.allowPreviewOrigin &&
    previewOrigins.some((previewOrigin) => doesOriginMatchEntry(extracted, previewOrigin));
  if (matchesPreviewHost) {
    return { allowed: true, resolvedOrigin: extracted };
  }

  return {
    allowed: false,
    resolvedOrigin: extracted,
    reason: 'Domínio não autorizado para este widget.',
  };
}

export interface SignedVisitorTokenPayload {
  widgetId: string;
  companyId: string;
  visitorKey: string;
  conversationId: string;
  iat: number;
}

export function signWidgetVisitorToken(payload: SignedVisitorTokenPayload): string {
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getVisitorSigningKey())
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifyWidgetVisitorToken(
  token: unknown,
  expectedWidgetId: string
): SignedVisitorTokenPayload | null {
  if (typeof token !== 'string' || !token.includes('.')) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;

  const [encoded, providedSig] = parts;
  if (!encoded || !providedSig) return null;

  const expectedSig = crypto
    .createHmac('sha256', getVisitorSigningKey())
    .update(encoded)
    .digest('base64url');

  const a = Buffer.from(providedSig, 'utf8');
  const b = Buffer.from(expectedSig, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as SignedVisitorTokenPayload;
    if (
      !parsed ||
      typeof parsed.widgetId !== 'string' ||
      typeof parsed.companyId !== 'string' ||
      typeof parsed.visitorKey !== 'string' ||
      typeof parsed.conversationId !== 'string'
    ) {
      return null;
    }
    if (parsed.widgetId !== expectedWidgetId) {
      return null;
    }
    // 30-day max session token lifetime
    if (typeof parsed.iat !== 'number' || Date.now() - parsed.iat > 30 * 24 * 60 * 60 * 1000) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}
