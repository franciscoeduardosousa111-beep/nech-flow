import React, { useState, useEffect } from 'react';
import {
  Webhook,
  Send,
  CheckCircle2,
  XCircle,
  Clock,
  Key,
  Globe,
  Bell,
  Code2,
  Copy,
  Check,
  RefreshCw,
  Trash2,
  ExternalLink,
  ShieldCheck,
  Zap,
  Info,
  Eye,
  EyeOff
} from 'lucide-react';
import { BusinessConfig, WebhookConfig, WebhookDeliveryLog } from '../types';
import {
  getStoredWebhookConfig,
  saveStoredWebhookConfig,
  getStoredWebhookLogs,
  addStoredWebhookLog,
  clearStoredWebhookLogs,
  dispatchWebhookEvent
} from '../utils/webhookSender';

interface WebhookConfigPanelProps {
  businessConfig: BusinessConfig;
  authAccessToken?: string | null;
  activeCompanyId?: string | null;
  isAdminRole?: boolean;
}

export function WebhookConfigPanel({
  businessConfig,
  authAccessToken,
  activeCompanyId,
  isAdminRole = true,
}: WebhookConfigPanelProps) {
  const isAuthenticatedWorkspace = Boolean(authAccessToken && activeCompanyId);
  const [config, setConfig] = useState<WebhookConfig>(getStoredWebhookConfig);
  const [secretInput, setSecretInput] = useState('');
  const [logs, setLogs] = useState<WebhookDeliveryLog[]>(getStoredWebhookLogs);
  const [isTesting, setIsTesting] = useState(false);
  const [testResult, setTestResult] = useState<{
    success?: boolean;
    statusCode?: number;
    durationMs?: number;
    error?: string;
    response?: string;
  } | null>(null);
  const [copiedPayload, setCopiedPayload] = useState(false);
  const [savedFeedback, setSavedFeedback] = useState(false);
  const [showSecretToken, setShowSecretToken] = useState(false);
  const [configError, setConfigError] = useState<string | null>(null);
  const [retentionDays, setRetentionDays] = useState<number>(365);
  const [lgpdSaved, setLgpdSaved] = useState(false);

  const loadServerConfig = async () => {
    if (!isAuthenticatedWorkspace || !authAccessToken || !activeCompanyId || !isAdminRole) return;
    try {
      const [whRes, lgpdRes] = await Promise.all([
        fetch(`/api/companies/${encodeURIComponent(activeCompanyId)}/webhook-config`, {
          headers: { Authorization: `Bearer ${authAccessToken}` },
        }),
        fetch(`/api/companies/${encodeURIComponent(activeCompanyId)}/lgpd/policy`, {
          headers: { Authorization: `Bearer ${authAccessToken}` },
        }),
      ]);
      if (whRes.ok) {
        const whData = await whRes.json();
        setConfig({
          enabled: Boolean(whData.enabled),
          url: whData.url || '',
          secretTokenHint: whData.secretTokenHint || null,
          events: whData.events || { leadClosed: true, leadQualified: true, humanHandover: true },
        });
        setLogs(whData.logs || []);
      }
      if (lgpdRes.ok) {
        const lgpdData = await lgpdRes.json();
        if (lgpdData.retentionDays) setRetentionDays(Number(lgpdData.retentionDays));
      }
    } catch {
      // handled silently
    }
  };

  useEffect(() => {
    if (isAuthenticatedWorkspace) {
      loadServerConfig();
    } else {
      setLogs(getStoredWebhookLogs());
    }
  }, [isAuthenticatedWorkspace, activeCompanyId, isAdminRole]);

  const handleSaveConfig = async () => {
    setConfigError(null);
    if (secretInput && !/^[\x21-\x7E]{8,256}$/.test(secretInput.trim())) {
      setConfigError('Quando informado, o Token Secreto deve ter entre 8 e 256 caracteres sem espaços.');
      return;
    }

    if (isAuthenticatedWorkspace && authAccessToken && activeCompanyId) {
      if (!isAdminRole) {
        setConfigError('Somente o Administrador da empresa pode alterar webhooks.');
        return;
      }
      try {
        const res = await fetch(`/api/companies/${encodeURIComponent(activeCompanyId)}/webhook-config`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authAccessToken}`,
          },
          body: JSON.stringify({
            enabled: config.enabled,
            url: config.url,
            secretToken: secretInput.trim() || undefined,
            events: config.events,
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data?.error || 'Erro ao salvar configuração criptografada no servidor.');
        }
        setConfig({
          enabled: Boolean(data.enabled),
          url: data.url || '',
          secretTokenHint: data.secretTokenHint || null,
          events: data.events,
        });
        setLogs(data.logs || []);
        setSecretInput('');
        setSavedFeedback(true);
        setTimeout(() => setSavedFeedback(false), 2500);
      } catch (err: any) {
        setConfigError(err?.message || 'Erro ao salvar webhook no servidor.');
      }
      return;
    }

    saveStoredWebhookConfig({ ...config, secretToken: secretInput.trim() || undefined });
    setConfig(getStoredWebhookConfig());
    setSavedFeedback(true);
    setTimeout(() => setSavedFeedback(false), 2500);
  };

  const handleSaveLgpdPolicy = async () => {
    if (!isAuthenticatedWorkspace || !authAccessToken || !activeCompanyId || !isAdminRole) return;
    setConfigError(null);
    try {
      const res = await fetch(`/api/companies/${encodeURIComponent(activeCompanyId)}/lgpd/policy`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authAccessToken}`,
        },
        body: JSON.stringify({ retentionDays }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || 'Erro ao atualizar política LGPD.');
      setRetentionDays(Number(data.retentionDays));
      setLgpdSaved(true);
      setTimeout(() => setLgpdSaved(false), 2500);
    } catch (err: any) {
      setConfigError(err?.message || 'Erro ao salvar retenção LGPD.');
    }
  };

  const sampleLeadPayload = {
    event: 'lead.closed',
    timestamp: new Date().toISOString(),
    source: 'Prompt Mestre - Robô de Vendas Universal',
    empresa: {
      id: businessConfig.id,
      nome: businessConfig.nomeEmpresa,
      nicho: businessConfig.nicho,
      whatsapp: businessConfig.whatsapp,
    },
    lead: {
      id: `lead-${Date.now()}`,
      nome: 'Mariana Duarte',
      telefone: '(11) 98123-4567',
      email: 'mariana.duarte@email.com',
      temperatura: 'PRONTO',
      intencao: 'PRONTO PARA COMPRAR',
      status: 'ganho_fechado',
      produtoInteresse: businessConfig.nicho.includes('Padaria') ? 'Pão de Coco + Pão Petit' : 'Serviço Principal',
      valorEstimado: 50.00,
      necessidade: 'Reserva confirmada e link de pagamento solicitado',
      dataFechamento: new Date().toISOString(),
      resumoConversa: 'Cliente demonstrou interesse, tirou dúvidas sobre horários e fechou o pedido após quebra de objeção.',
      mensagensTrocadas: 6
    }
  };

  const handleRunTest = async () => {
    if (!config.url.trim()) {
      setTestResult({
        success: false,
        error: 'Informe uma URL de Webhook válida antes de disparar o teste.'
      });
      return;
    }

    setIsTesting(true);
    setTestResult(null);

    const res = await dispatchWebhookEvent({
      event: 'lead.test',
      data: sampleLeadPayload,
      customConfig: { ...config, secretToken: secretInput.trim() || undefined },
      authAccessToken: isAuthenticatedWorkspace ? authAccessToken : null,
      companyId: isAuthenticatedWorkspace ? activeCompanyId : null,
    });

    setTestResult(res);
    setIsTesting(false);
    if (isAuthenticatedWorkspace) {
      await loadServerConfig();
    } else {
      setLogs(getStoredWebhookLogs());
    }
  };

  const handleCopyPayload = () => {
    navigator.clipboard.writeText(JSON.stringify(sampleLeadPayload, null, 2));
    setCopiedPayload(true);
    setTimeout(() => setCopiedPayload(false), 2000);
  };

  const handleClearLogs = () => {
    clearStoredWebhookLogs();
    setLogs([]);
  };

  return (
    <div className="space-y-5">
      {/* Header & Status Card */}
      <div className="bg-white border border-gray-200 rounded-3xl p-6 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-gray-200 pb-4 mb-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600">
              <Webhook className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-display font-bold text-gray-900 text-lg">Webhook de leads</h3>
                <span
                  className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${
                    config.enabled && config.url
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      : 'bg-gray-100 text-gray-600 border border-gray-200'
                  }`}
                >
                  {config.enabled && config.url ? '● Webhook ativo' : '○ Desativado'}
                </span>
              </div>
              <p className="text-xs text-gray-500">
                Envie dados em tempo real para n8n, Make, Zapier, Typebot, Discord ou seu CRM quando algo importante acontecer com um lead.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={config.enabled}
                onChange={(e) => setConfig((prev) => ({ ...prev, enabled: e.target.checked }))}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-indigo-600"></div>
              <span className="ml-2 text-xs font-semibold text-gray-700">
                {config.enabled ? 'Ativado' : 'Pausado'}
              </span>
            </label>

            <button
              onClick={handleSaveConfig}
              className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold rounded-xl flex items-center gap-2 transition-colors"
            >
              {savedFeedback ? (
                <>
                  <Check className="w-4 h-4" /> Salvo!
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4" /> Salvar configurações
                </>
              )}
            </button>
          </div>
        </div>

        {/* Configuration Form */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Left Column: Endpoint & Auth */}
          <div className="space-y-4">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-bold text-gray-800 flex items-center gap-1.5">
                  <Globe className="w-3.5 h-3.5 text-indigo-600" />
                  <span>Endereço de destino (URL que recebe o POST)</span>
                </label>
                <a
                  href="https://webhook.site"
                  target="_blank"
                  rel="noreferrer"
                  className="text-[11px] text-indigo-600 hover:text-indigo-800 font-semibold flex items-center gap-1"
                >
                  <ExternalLink className="w-3 h-3" /> Gerar URL de teste (webhook.site)
                </a>
              </div>
              <input
                type="url"
                value={config.url}
                onChange={(e) => setConfig((prev) => ({ ...prev, url: e.target.value }))}
                placeholder="https://seu-n8n.com/webhook/leads ou https://webhook.site/..."
                className="w-full px-3 py-2.5 bg-white border border-gray-200 rounded-xl text-sm text-gray-900 focus:outline-none focus:border-indigo-500 font-mono transition-colors"
              />
              <p className="text-[11px] text-gray-500 mt-1">
                Todas as notificações serão enviadas via método <code>POST</code> com payload em JSON.
              </p>
            </div>

            <div>
              <label className="text-xs font-bold text-gray-800 flex items-center gap-1.5 mb-1.5">
                <Key className="w-3.5 h-3.5 text-indigo-600" />
                <span>Token secreto (guardado só no servidor)</span>
              </label>
              <div className="relative">
                <input
                  type={showSecretToken ? 'text' : 'password'}
                  value={secretInput}
                  onChange={(e) => setSecretInput(e.target.value)}
                  placeholder={
                    config.secretTokenHint
                      ? `Token protegido ativo (${config.secretTokenHint}) — digite apenas para substituir`
                      : 'Mínimo 8 caracteres sem espaços (nunca exibido após salvo)'
                  }
                  className="w-full px-3 py-2.5 pr-10 bg-white border border-gray-200 rounded-xl text-sm text-gray-900 focus:outline-none focus:border-indigo-500 font-mono transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowSecretToken((v) => !v)}
                  title={showSecretToken ? 'Ocultar token' : 'Mostrar token'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700"
                >
                  {showSecretToken ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {config.secretTokenHint && (
                <p className="text-[11px] text-emerald-700 mt-1 font-medium">
                  Segredo configurado ({config.secretTokenHint}) · O token completo nunca é retornado ao navegador.
                </p>
              )}
              {configError && (
                <p className="text-[11px] text-rose-600 mt-1 font-medium">{configError}</p>
              )}
            </div>
          </div>

          {/* Right Column: Events */}
          <div className="space-y-3 bg-gray-50 p-4 rounded-2xl border border-gray-200">
            <label className="text-xs font-bold text-gray-800 flex items-center gap-1.5">
              <Bell className="w-3.5 h-3.5 text-indigo-600" />
              <span>Eventos que disparam o aviso</span>
            </label>

            <div className="space-y-2">
              <label className="flex items-start gap-2.5 p-2.5 rounded-xl hover:bg-white transition-colors cursor-pointer border border-transparent hover:border-gray-200">
                <input
                  type="checkbox"
                  checked={config.events.leadClosed}
                  onChange={(e) =>
                    setConfig((prev) => ({
                      ...prev,
                      events: { ...prev.events, leadClosed: e.target.checked },
                    }))
                  }
                  className="mt-0.5 rounded text-indigo-600 focus:ring-indigo-500"
                />
                <div>
                  <div className="text-xs font-bold text-gray-800 flex items-center gap-1.5">
                    <span>Lead fechado / venda ganha</span>
                    <span className="text-[10px] font-mono bg-emerald-100 text-emerald-800 px-1.5 rounded">lead.closed</span>
                  </div>
                  <p className="text-[11px] text-gray-500">
                    Disparado quando a reserva, o pedido ou o agendamento é confirmado pelo atendente.
                  </p>
                </div>
              </label>

              <label className="flex items-start gap-2.5 p-2.5 rounded-xl hover:bg-white transition-colors cursor-pointer border border-transparent hover:border-gray-200">
                <input
                  type="checkbox"
                  checked={config.events.leadQualified}
                  onChange={(e) =>
                    setConfig((prev) => ({
                      ...prev,
                      events: { ...prev.events, leadQualified: e.target.checked },
                    }))
                  }
                  className="mt-0.5 rounded text-indigo-600 focus:ring-indigo-500"
                />
                <div>
                  <div className="text-xs font-bold text-gray-800 flex items-center gap-1.5">
                    <span>Lead quente / pronto identificado</span>
                    <span className="text-[10px] font-mono bg-amber-100 text-amber-800 px-1.5 rounded">lead.qualified</span>
                  </div>
                  <p className="text-[11px] text-gray-500">
                    Disparado quando a IA percebe alta chance de compra durante a conversa.
                  </p>
                </div>
              </label>

              <label className="flex items-start gap-2.5 p-2.5 rounded-xl hover:bg-white transition-colors cursor-pointer border border-transparent hover:border-gray-200">
                <input
                  type="checkbox"
                  checked={config.events.humanHandover}
                  onChange={(e) =>
                    setConfig((prev) => ({
                      ...prev,
                      events: { ...prev.events, humanHandover: e.target.checked },
                    }))
                  }
                  className="mt-0.5 rounded text-indigo-600 focus:ring-indigo-500"
                />
                <div>
                  <div className="text-xs font-bold text-gray-800 flex items-center gap-1.5">
                    <span>Pedido de atendimento humano</span>
                    <span className="text-[10px] font-mono bg-indigo-100 text-indigo-800 px-1.5 rounded">lead.handover</span>
                  </div>
                  <p className="text-[11px] text-gray-500">
                    Disparado quando o atendente percebe que uma pessoa precisa assumir a conversa.
                  </p>
                </div>
              </label>
            </div>
          </div>
        </div>

        {/* Test Section */}
        <div className="mt-5 pt-4 border-t border-gray-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-gray-600">
            <Zap className="w-4 h-4 text-amber-500 shrink-0" />
            <span>Valide sua URL agora enviando um lead de teste em tempo real.</span>
          </div>

          <button
            onClick={handleRunTest}
            disabled={isTesting || !config.url}
            className="px-4 py-2.5 bg-white hover:bg-gray-50 disabled:opacity-50 text-gray-700 text-sm font-semibold rounded-xl border border-gray-200 flex items-center justify-center gap-2 transition-all"
          >
            {isTesting ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin" />
                <span>Enviando teste...</span>
              </>
            ) : (
              <>
                <Send className="w-4 h-4 text-indigo-600" />
                <span>Disparar webhook de teste</span>
              </>
            )}
          </button>
        </div>

        {/* Test Result Banner */}
        {testResult && (
          <div
            className={`mt-4 p-4 rounded-2xl border text-xs animate-fade-in ${
              testResult.success
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : 'bg-rose-50 border-rose-200 text-rose-900'
            }`}
          >
            <div className="flex items-center justify-between font-bold mb-1">
              <div className="flex items-center gap-2">
                {testResult.success ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                ) : (
                  <XCircle className="w-4 h-4 text-rose-600" />
                )}
                <span>
                  {testResult.success ? 'Webhook entregue com sucesso!' : 'Falha ao enviar o webhook'}
                </span>
              </div>
              <div className="flex items-center gap-3 font-mono text-[11px]">
                {testResult.statusCode && <span>Status HTTP: {testResult.statusCode}</span>}
                {testResult.durationMs !== undefined && <span>Latência: {testResult.durationMs}ms</span>}
              </div>
            </div>

            <p className="text-[11px] mt-1 opacity-90">
              {testResult.success
                ? `O endpoint respondeu com sucesso. Resposta: "${testResult.response || 'OK'}"`
                : testResult.error || `O endpoint retornou código de erro HTTP ${testResult.statusCode}.`}
            </p>
          </div>
        )}
      </div>

      {/* Payload Schema & Delivery Logs Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Payload Schema Box */}
        <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 text-white shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between border-b border-slate-800 pb-3 mb-3">
              <div className="flex flex-wrap items-center gap-2">
                <Code2 className="w-4 h-4 text-indigo-400" />
                <h4 className="font-bold text-xs text-slate-200">Exemplo do JSON enviado</h4>
                <span className="inline-flex items-center rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800">Dados de exemplo</span>
              </div>
              <button
                onClick={handleCopyPayload}
                className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-[11px] font-semibold flex items-center gap-1.5 transition-colors shrink-0"
              >
                {copiedPayload ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                <span>Copiar JSON</span>
              </button>
            </div>
            <pre className="font-mono text-[11px] text-emerald-400 max-h-[300px] overflow-y-auto whitespace-pre-wrap leading-relaxed">
              {JSON.stringify(sampleLeadPayload, null, 2)}
            </pre>
          </div>

          <div className="mt-3 pt-3 border-t border-slate-800 text-[11px] text-slate-400 flex items-center gap-1.5">
            <Info className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
            <span>Compatível com nós HTTP Request de n8n, Webhooks Zapier e Typebot Webhooks.</span>
          </div>
        </div>

        {/* Delivery Logs */}
        <div className="bg-white border border-gray-200 rounded-3xl p-6 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between border-b border-gray-200 pb-3 mb-3">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-indigo-600" />
                <h4 className="font-bold text-xs text-gray-900">Últimos envios</h4>
              </div>
              {logs.length > 0 && (
                <button
                  onClick={handleClearLogs}
                  className="text-gray-400 hover:text-rose-600 text-[11px] font-semibold flex items-center gap-1 transition-colors"
                >
                  <Trash2 className="w-3 h-3" /> Limpar histórico
                </button>
              )}
            </div>

            {logs.length === 0 ? (
              <div className="py-10 flex flex-col items-center text-center gap-2">
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
                  <Webhook className="w-5 h-5" />
                </span>
                <p className="text-sm font-semibold text-gray-900">Nenhum envio ainda</p>
                <p className="text-xs text-gray-500 max-w-xs">Clique em &ldquo;Disparar webhook de teste&rdquo; acima para ver o primeiro envio aqui.</p>
              </div>
            ) : (
              <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1">
                {logs.map((log) => (
                  <div
                    key={log.id}
                    className="p-3 rounded-2xl border border-gray-100 bg-gray-50 flex items-center justify-between text-xs"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      {log.status === 'success' ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      ) : (
                        <XCircle className="w-4 h-4 text-rose-600 shrink-0" />
                      )}
                      <div className="truncate">
                        <div className="font-bold text-gray-900 truncate">
                          {log.event} • <span className="font-normal text-gray-600">{log.payloadSummary}</span>
                        </div>
                        <div className="text-[10px] text-gray-400 font-mono truncate">{log.url}</div>
                      </div>
                    </div>

                    <div className="text-right shrink-0 ml-2">
                      <div className="text-[10px] font-mono font-bold text-gray-700">
                        {log.statusCode ? `HTTP ${log.statusCode}` : 'OK'} ({log.durationMs}ms)
                      </div>
                      <div className="text-[10px] text-gray-400">{log.timestamp}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="mt-3 pt-3 border-t border-gray-100 flex items-center justify-between text-[11px] text-gray-500">
            <span>
              {isAuthenticatedWorkspace
                ? 'Registros salvos no banco isolado da empresa (sem segredos)'
                : 'Retenção local: últimos 20 envios sem segredos'}
            </span>
            <span className="font-semibold text-indigo-600">{logs.length} envios</span>
          </div>
        </div>
      </div>

      {/* LGPD Retention & Data Minimization Card */}
      <div className="bg-white border border-gray-200 rounded-3xl p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h4 className="font-display font-bold text-base text-gray-900 flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            <span>LGPD e retenção de dados</span>
          </h4>
          <p className="text-xs text-gray-500">
            Logs técnicos ocultam mensagens e dados pessoais automaticamente. Titulares podem ter seus contatos anonimizados pelo administrador da empresa.
          </p>
        </div>

        {isAuthenticatedWorkspace && isAdminRole ? (
          <div className="flex items-center gap-2 shrink-0">
            <label className="text-xs font-semibold text-gray-700">Retenção (dias):</label>
            <input
              type="number"
              min={30}
              max={3650}
              value={retentionDays}
              onChange={(e) => setRetentionDays(Number(e.target.value))}
              className="w-24 px-3 py-2.5 rounded-xl border border-gray-200 text-sm font-mono focus:outline-none focus:border-indigo-500"
            />
            <button
              type="button"
              onClick={handleSaveLgpdPolicy}
              className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold cursor-pointer"
            >
              {lgpdSaved ? 'Salvo!' : 'Aplicar'}
            </button>
          </div>
        ) : (
          <span className="text-xs text-gray-500 shrink-0">
            Configurável por empresa quando conectado ao banco
          </span>
        )}
      </div>
    </div>
  );
}
