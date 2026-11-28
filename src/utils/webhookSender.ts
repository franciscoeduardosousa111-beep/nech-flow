import { WebhookConfig, WebhookDeliveryLog } from '../types';

export const DEFAULT_WEBHOOK_CONFIG: WebhookConfig = {
  enabled: false,
  url: '',
  secretTokenHint: null,
  events: {
    leadClosed: true,
    leadQualified: true,
    humanHandover: true,
  },
};

// Keep sandbox secret tokens strictly in JS memory — NEVER persist secrets in localStorage
let inMemorySandboxSecretToken: string | undefined;

export function setSandboxWebhookSecretInMemory(token?: string) {
  inMemorySandboxSecretToken = token && token.trim() ? token.trim() : undefined;
}

export function getSandboxWebhookSecretInMemory(): string | undefined {
  return inMemorySandboxSecretToken;
}

export function getStoredWebhookConfig(): WebhookConfig {
  try {
    const saved = localStorage.getItem('robo_vendas_webhook_config');
    if (saved) {
      const parsed = JSON.parse(saved);
      // Strip any legacy plaintext secretToken if previously stored
      const { secretToken: _legacySecret, ...safeRest } = parsed || {};
      return {
        ...DEFAULT_WEBHOOK_CONFIG,
        ...safeRest,
      };
    }
  } catch {
    // fallback
  }
  return DEFAULT_WEBHOOK_CONFIG;
}

export function saveStoredWebhookConfig(config: WebhookConfig) {
  const token = config.secretToken?.trim();
  if (token) {
    setSandboxWebhookSecretInMemory(token);
  }
  const safeHint = token
    ? `••••${token.slice(-4)}`
    : config.secretTokenHint || null;

  // Never persist secretToken in browser storage
  const sanitizedForStorage: WebhookConfig = {
    enabled: Boolean(config.enabled),
    url: config.url || '',
    secretTokenHint: safeHint,
    events: config.events || DEFAULT_WEBHOOK_CONFIG.events,
  };
  localStorage.setItem('robo_vendas_webhook_config', JSON.stringify(sanitizedForStorage));
}

export function getStoredWebhookLogs(): WebhookDeliveryLog[] {
  try {
    const saved = localStorage.getItem('robo_vendas_webhook_logs');
    if (saved) {
      return JSON.parse(saved);
    }
  } catch {
    // fallback
  }
  return [];
}

export function addStoredWebhookLog(log: WebhookDeliveryLog) {
  try {
    const current = getStoredWebhookLogs();
    const updated = [log, ...current].slice(0, 20);
    localStorage.setItem('robo_vendas_webhook_logs', JSON.stringify(updated));
    return updated;
  } catch {
    return [];
  }
}

export function clearStoredWebhookLogs() {
  localStorage.removeItem('robo_vendas_webhook_logs');
}

export async function dispatchWebhookEvent(params: {
  event: 'lead.closed' | 'lead.qualified' | 'lead.handover' | 'lead.test';
  data: any;
  customConfig?: WebhookConfig;
  authAccessToken?: string | null;
  companyId?: string | null;
}): Promise<{
  success: boolean;
  statusCode?: number;
  durationMs: number;
  error?: string;
  response?: string;
}> {
  // Authenticated multi-tenant company dispatch: token stays encrypted strictly on the server
  if (params.authAccessToken && params.companyId) {
    try {
      const res = await fetch(
        `/api/companies/${encodeURIComponent(params.companyId)}/webhook-dispatch`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${params.authAccessToken}`,
          },
          body: JSON.stringify({
            event: params.event,
            data: params.data,
          }),
        }
      );
      return await res.json();
    } catch (err: any) {
      return {
        success: false,
        statusCode: 500,
        durationMs: 0,
        error: err?.message || 'Falha ao disparar webhook autenticado.',
      };
    }
  }

  // Sandbox dispatch
  const config = params.customConfig || getStoredWebhookConfig();
  const activeSecret = config.secretToken?.trim() || getSandboxWebhookSecretInMemory();

  if (!config.url || !config.url.startsWith('http')) {
    return {
      success: false,
      durationMs: 0,
      error: 'URL do Webhook não configurada ou inválida',
    };
  }

  if (params.event === 'lead.closed' && !config.events.leadClosed) return { success: true, durationMs: 0 };
  if (params.event === 'lead.qualified' && !config.events.leadQualified) return { success: true, durationMs: 0 };
  if (params.event === 'lead.handover' && !config.events.humanHandover) return { success: true, durationMs: 0 };

  try {
    const res = await fetch('/api/webhook/dispatch', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        url: config.url,
        secretToken: activeSecret,
        event: params.event,
        data: params.data,
      }),
    });

    const result = await res.json();

    const logEntry: WebhookDeliveryLog = {
      id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      timestamp: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
      event: params.event,
      url: config.url,
      status: result.success ? 'success' : 'error',
      statusCode: result.statusCode,
      durationMs: result.durationMs || 0,
      payloadSummary: params.data?.lead?.nome ? 'Lead atualizado' : 'Evento de teste',
      response: result.response || result.error || (result.success ? 'Recebido com sucesso' : 'Falha'),
    };

    addStoredWebhookLog(logEntry);
    return result;
  } catch (err: any) {
    const errorMsg = err?.message || 'Falha ao conectar com servidor de webhook';
    const logEntry: WebhookDeliveryLog = {
      id: `log-${Date.now()}`,
      timestamp: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
      event: params.event,
      url: config.url,
      status: 'error',
      statusCode: 500,
      durationMs: 0,
      payloadSummary: 'Evento de webhook',
      response: errorMsg,
    };
    addStoredWebhookLog(logEntry);

    return {
      success: false,
      statusCode: 500,
      durationMs: 0,
      error: errorMsg,
    };
  }
}
