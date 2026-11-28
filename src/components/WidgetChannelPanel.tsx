import React, { useEffect, useState } from 'react';
import {
  Globe,
  Copy,
  Check,
  ShieldCheck,
  Sparkles,
  ExternalLink,
  RefreshCw,
  Power,
  Palette,
  MessageSquare,
  AlertTriangle,
  Lock,
} from 'lucide-react';
import { BusinessConfig, WebWidgetAppearanceConfig, WebWidgetChannelView } from '../types';

interface WidgetChannelPanelProps {
  businessConfig: BusinessConfig;
  authAccessToken?: string | null;
  activeCompanyId?: string | null;
  isAdminRole?: boolean;
}

export function WidgetChannelPanel({
  businessConfig,
  authAccessToken,
  activeCompanyId,
  isAdminRole = true,
}: WidgetChannelPanelProps) {
  const isAuthenticatedWorkspace = Boolean(authAccessToken && activeCompanyId);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [copiedSnippet, setCopiedSnippet] = useState(false);
  const [copiedId, setCopiedId] = useState(false);

  const [channel, setChannel] = useState<WebWidgetChannelView | null>(null);
  const [isEnabled, setIsEnabled] = useState(true);
  const [allowedOriginsText, setAllowedOriginsText] = useState('');
  const [config, setConfig] = useState<WebWidgetAppearanceConfig>({
    title: businessConfig.nomeEmpresa,
    subtitle: 'Atendente Inteligente',
    welcomeMessage: `Olá! Bem-vindo(a) à ${businessConfig.nomeEmpresa}. Como posso ajudar você hoje?`,
    primaryColor: '#4F46E5',
    position: 'bottom-right',
    placeholder: 'Digite sua dúvida aqui...',
    allowPreviewOrigin: true,
  });

  const loadWidgetChannel = async () => {
    setLoading(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      if (isAuthenticatedWorkspace && authAccessToken && activeCompanyId) {
        const res = await fetch(
          `/api/companies/${encodeURIComponent(activeCompanyId)}/widget-channel`,
          { headers: { Authorization: `Bearer ${authAccessToken}` } }
        );
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data?.error || 'Erro ao carregar configuração do Widget.');
        setChannel(data);
        setIsEnabled(Boolean(data.isEnabled));
        setAllowedOriginsText((data.allowedOrigins || []).join('\n'));
        setConfig(data.config);
      } else {
        // Ensure sandbox config exists on server if custom/edited
        let res = await fetch(
          `/api/sandbox-widget/channel?businessId=${encodeURIComponent(businessConfig.id)}`
        );
        if (res.status === 404) {
          await fetch('/api/test-configs', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ config: businessConfig }),
          });
          res = await fetch(
            `/api/sandbox-widget/channel?businessId=${encodeURIComponent(businessConfig.id)}`
          );
        }
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data?.error || 'Erro ao carregar Widget de testes.');
        setChannel(data);
        setIsEnabled(Boolean(data.isEnabled));
        setAllowedOriginsText((data.allowedOrigins || []).join('\n'));
        setConfig(data.config);
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Não foi possível carregar o canal Widget.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadWidgetChannel();
  }, [businessConfig.id, activeCompanyId, isAuthenticatedWorkspace]);

  const handleSave = async (regenerateWidgetId = false) => {
    if (!isAdminRole) return;
    setSaving(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      const originsList = allowedOriginsText
        .split(/[\n,;]+/)
        .map((s) => s.trim())
        .filter(Boolean);

      if (isAuthenticatedWorkspace && authAccessToken && activeCompanyId) {
        const res = await fetch(
          `/api/companies/${encodeURIComponent(activeCompanyId)}/widget-channel`,
          {
            method: 'PUT',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${authAccessToken}`,
            },
            body: JSON.stringify({
              isEnabled,
              allowedOrigins: originsList,
              config,
              regenerateWidgetId,
            }),
          }
        );
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data?.error || 'Erro ao salvar configuração do Widget.');
        setChannel(data);
        setAllowedOriginsText((data.allowedOrigins || []).join('\n'));
        setConfig(data.config);
        setSuccessMsg('Configurações do Widget salvas com segurança no servidor.');
      } else {
        const res = await fetch('/api/sandbox-widget/channel', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            businessId: businessConfig.id,
            isEnabled,
            allowedOrigins: originsList,
            config,
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data?.error || 'Erro ao salvar Widget de testes.');
        setChannel(data);
        setAllowedOriginsText((data.allowedOrigins || []).join('\n'));
        setConfig(data.config);
        setSuccessMsg('Widget de testes atualizado! Você já pode testar na página independente.');
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Falha ao salvar configuração do Widget.');
    } finally {
      setSaving(false);
    }
  };

  const baseOrigin = typeof window !== 'undefined' ? window.location.origin : 'https://seu-servidor.com';
  const widgetId = channel?.widgetId || '';
  const installSnippet = widgetId
    ? `<!-- NechLabs Smart Business — Widget de Atendimento -->\n<script\n  src="${baseOrigin}/widget.js"\n  data-nech-widget="${widgetId}"\n  async\n></script>`
    : 'Salve a configuração acima para gerar o identificador público do Widget.';

  const copyText = (text: string, which: 'snippet' | 'id') => {
    navigator.clipboard.writeText(text);
    if (which === 'snippet') {
      setCopiedSnippet(true);
      setTimeout(() => setCopiedSnippet(false), 2000);
    } else {
      setCopiedId(true);
      setTimeout(() => setCopiedId(false), 2000);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white border border-gray-200 rounded-2xl p-5 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <Globe className="w-5 h-5 text-indigo-600" />
              <h2 className="text-lg font-bold text-gray-900">
                Canal Automático: Widget de Atendimento para Site
              </h2>
              <span
                className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${
                  isEnabled
                    ? 'bg-emerald-100 text-emerald-700'
                    : 'bg-gray-200 text-gray-600'
                }`}
              >
                {isEnabled ? 'Ativo' : 'Desativado'}
              </span>
            </div>
            <p className="text-xs text-gray-500 mt-1">
              Incorpore o atendente da <strong>{businessConfig.nomeEmpresa}</strong> em qualquer site com código público isolado e sincronização direta com o Inbox.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {widgetId && (
              <a
                href={`/widget-test.html?widgetId=${encodeURIComponent(widgetId)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors shadow-sm"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Abrir Página de Teste Independente</span>
              </a>
            )}
          </div>
        </div>

        {/* Honest environment readiness notice */}
        <div
          className={`mt-4 p-3 rounded-xl border text-xs flex items-start gap-2.5 ${
            isAuthenticatedWorkspace
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-amber-50 border-amber-200 text-amber-900'
          }`}
        >
          {isAuthenticatedWorkspace ? (
            <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
          ) : (
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          )}
          <div>
            {isAuthenticatedWorkspace ? (
              <span>
                <strong>Modo Empresa Real Conectado:</strong> Este widget está vinculado exclusivamente à empresa{' '}
                <strong>{businessConfig.nomeEmpresa}</strong> no banco Supabase, respeitando os domínios autorizados e o Inbox multiempresa. Para atender visitantes em produção na internet, publique o servidor com HTTPS e domínio próprio.
              </span>
            ) : (
              <span>
                <strong>Ambiente de Testes (Sandbox Local):</strong> O widget funciona normalmente na página de demonstração deste servidor (com histórico e integração ao Inbox em memória de teste). Para atendimento real de visitantes externos em produção, conecte o banco Supabase e publique a plataforma em um domínio HTTPS.
              </span>
            )}
          </div>
        </div>

        {!isAdminRole && (
          <div className="mt-3 p-3 rounded-xl border border-gray-200 bg-gray-50 text-xs text-gray-700 flex items-center gap-2">
            <Lock className="w-4 h-4 text-gray-500" />
            <span>
              Somente <strong>Administradores da Empresa</strong> podem alterar domínios autorizados ou a configuração do widget.
            </span>
          </div>
        )}
      </div>

      {errorMsg && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700 font-medium">
          {errorMsg}
        </div>
      )}

      {successMsg && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-800 font-medium">
          {successMsg}
        </div>
      )}

      {loading ? (
        <div className="bg-white border border-gray-200 rounded-2xl p-8 text-center text-xs text-gray-500">
          Carregando configurações do Widget...
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left: Configuration & Installation */}
          <div className="lg:col-span-7 space-y-5">
            {/* Public ID & Activation */}
            <div className="bg-white border border-gray-200 rounded-2xl p-5 shadow-sm space-y-4">
              <div className="flex items-center justify-between border-b border-gray-100 pb-3">
                <h3 className="text-sm font-bold text-gray-900 flex items-center gap-2">
                  <Power className="w-4 h-4 text-indigo-600" />
                  <span>1. Identificação Pública & Segurança</span>
                </h3>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isEnabled}
                    disabled={!isAdminRole}
                    onChange={(e) => setIsEnabled(e.target.checked)}
                    className="rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
                  />
                  <span className="text-xs font-semibold text-gray-700">Widget Habilitado</span>
                </label>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Identificador Público do Widget (não contém segredos)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    value={widgetId || 'Será gerado ao salvar'}
                    className="flex-1 bg-gray-50 border border-gray-200 rounded-lg px-3 py-2 text-xs font-mono text-gray-800"
                  />
                  {widgetId && (
                    <button
                      type="button"
                      onClick={() => copyText(widgetId, 'id')}
                      className="px-3 py-2 rounded-lg border border-gray-200 hover:bg-gray-50 text-xs font-semibold text-gray-700 flex items-center gap-1"
                    >
                      {copiedId ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedId ? 'Copiado' : 'Copiar'}</span>
                    </button>
                  )}
                  {isAuthenticatedWorkspace && isAdminRole && widgetId && (
                    <button
                      type="button"
                      onClick={() => handleSave(true)}
                      disabled={saving}
                      title="Gerar novo identificador público (invalida o código anterior)"
                      className="px-3 py-2 rounded-lg border border-amber-200 bg-amber-50 hover:bg-amber-100 text-xs font-semibold text-amber-800 flex items-center gap-1"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>Rotacionar ID</span>
                    </button>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Domínios Autorizados (um por linha — bloqueia incorporação em sites não listados)
                </label>
                <textarea
                  rows={3}
                  value={allowedOriginsText}
                  disabled={!isAdminRole}
                  onChange={(e) => setAllowedOriginsText(e.target.value)}
                  placeholder={'https://www.suaempresa.com.br\nhttps://suaempresa.com.br'}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-xs font-mono text-gray-800 focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:bg-gray-50"
                />
                <p className="text-[11px] text-gray-500 mt-1">
                  Informe apenas domínios reais do cliente (sem curingas <code>*</code>). Sites fora desta lista são bloqueados automaticamente pelo servidor.
                </p>
              </div>

              <label className="flex items-start gap-2 text-xs text-gray-700 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={config.allowPreviewOrigin}
                  disabled={!isAdminRole}
                  onChange={(e) =>
                    setConfig((prev) => ({ ...prev, allowPreviewOrigin: e.target.checked }))
                  }
                  className="mt-0.5 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
                />
                <span>
                  Permitir testes na página de demonstração deste servidor NechLabs (desmarque se quiser restringir exclusivamente aos domínios listados acima).
                </span>
              </label>
            </div>

            {/* Appearance & Welcome Message */}
            <div className="bg-white border border-gray-200 rounded-2xl p-5 shadow-sm space-y-4">
              <div className="border-b border-gray-100 pb-3">
                <h3 className="text-sm font-bold text-gray-900 flex items-center gap-2">
                  <Palette className="w-4 h-4 text-indigo-600" />
                  <span>2. Identidade Visual & Mensagem Inicial</span>
                </h3>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Título no Widget
                  </label>
                  <input
                    type="text"
                    maxLength={80}
                    disabled={!isAdminRole}
                    value={config.title}
                    onChange={(e) => setConfig((p) => ({ ...p, title: e.target.value }))}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-xs text-gray-800 focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:bg-gray-50"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Subtítulo
                  </label>
                  <input
                    type="text"
                    maxLength={80}
                    disabled={!isAdminRole}
                    value={config.subtitle}
                    onChange={(e) => setConfig((p) => ({ ...p, subtitle: e.target.value }))}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-xs text-gray-800 focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:bg-gray-50"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Mensagem Inicial de Boas-Vindas
                </label>
                <textarea
                  rows={2}
                  maxLength={400}
                  disabled={!isAdminRole}
                  value={config.welcomeMessage}
                  onChange={(e) => setConfig((p) => ({ ...p, welcomeMessage: e.target.value }))}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-xs text-gray-800 focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:bg-gray-50"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Cor Principal
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      disabled={!isAdminRole}
                      value={config.primaryColor}
                      onChange={(e) => setConfig((p) => ({ ...p, primaryColor: e.target.value }))}
                      className="w-9 h-9 rounded border border-gray-300 cursor-pointer p-0.5 bg-white"
                    />
                    <input
                      type="text"
                      maxLength={7}
                      disabled={!isAdminRole}
                      value={config.primaryColor}
                      onChange={(e) => setConfig((p) => ({ ...p, primaryColor: e.target.value }))}
                      className="flex-1 border border-gray-300 rounded-lg px-2.5 py-2 text-xs font-mono text-gray-800"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Posição na Tela
                  </label>
                  <select
                    disabled={!isAdminRole}
                    value={config.position}
                    onChange={(e) =>
                      setConfig((p) => ({
                        ...p,
                        position: e.target.value === 'bottom-left' ? 'bottom-left' : 'bottom-right',
                      }))
                    }
                    className="w-full border border-gray-300 rounded-lg px-2.5 py-2 text-xs text-gray-800 bg-white"
                  >
                    <option value="bottom-right">Canto Inferior Direito</option>
                    <option value="bottom-left">Canto Inferior Esquerdo</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Texto do Campo
                  </label>
                  <input
                    type="text"
                    maxLength={100}
                    disabled={!isAdminRole}
                    value={config.placeholder}
                    onChange={(e) => setConfig((p) => ({ ...p, placeholder: e.target.value }))}
                    className="w-full border border-gray-300 rounded-lg px-2.5 py-2 text-xs text-gray-800"
                  />
                </div>
              </div>

              {isAdminRole && (
                <div className="pt-2 flex justify-end">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => handleSave(false)}
                    className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-xs font-semibold shadow-sm transition-colors cursor-pointer"
                  >
                    {saving ? 'Salvando...' : 'Salvar Configurações do Widget'}
                  </button>
                </div>
              )}
            </div>

            {/* Installation Snippet */}
            <div className="bg-white border border-gray-200 rounded-2xl p-5 shadow-sm space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-gray-900 flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-indigo-600" />
                  <span>3. Código de Instalação para o Site da Empresa</span>
                </h3>
                {widgetId && (
                  <button
                    type="button"
                    onClick={() => copyText(installSnippet, 'snippet')}
                    className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                  >
                    {copiedSnippet ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedSnippet ? 'Código Copiado!' : 'Copiar Código'}</span>
                  </button>
                )}
              </div>

              <pre className="p-3.5 rounded-xl bg-slate-900 text-emerald-300 text-xs font-mono overflow-x-auto leading-relaxed">
                {installSnippet}
              </pre>

              <div className="p-3 rounded-xl bg-gray-50 border border-gray-200 text-xs text-gray-700 space-y-1">
                <p className="font-semibold text-gray-900">Como instalar (sem programação):</p>
                <p>1. Copie o código acima clicando no botão <strong>Copiar Código</strong>.</p>
                <p>2. No painel do site (WordPress, Wix, Shopify, Nuvemshop ou HTML), cole o código antes da tag <code>&lt;/body&gt;</code>.</p>
                <p>3. Certifique-se de que o domínio do site esteja listado em <strong>Domínios Autorizados</strong> acima.</p>
              </div>
            </div>
          </div>

          {/* Right: Visual Preview Card */}
          <div className="lg:col-span-5">
            <div className="bg-white border border-gray-200 rounded-2xl p-5 shadow-sm sticky top-24 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-gray-900 flex items-center gap-2">
                  <MessageSquare className="w-4 h-4 text-indigo-600" />
                  <span>Pré-visualização do Widget</span>
                </h3>
                <span className="text-[11px] text-gray-500">
                  {config.position === 'bottom-left' ? 'Esquerda' : 'Direita'}
                </span>
              </div>

              <div className="bg-slate-100 border border-slate-200 rounded-2xl p-4 flex flex-col items-center">
                <div className="w-full max-w-[340px] bg-white rounded-2xl shadow-lg border border-slate-200 overflow-hidden">
                  <div
                    className="px-4 py-3 text-white flex items-center justify-between"
                    style={{ backgroundColor: /^#[0-9a-fA-F]{6}$/.test(config.primaryColor) ? config.primaryColor : '#4F46E5' }}
                  >
                    <div>
                      <div className="text-xs font-bold">{config.title || businessConfig.nomeEmpresa}</div>
                      <div className="text-[10px] opacity-90">{config.subtitle || 'Atendente Inteligente'}</div>
                    </div>
                    <span className="text-xs opacity-80">✕</span>
                  </div>

                  <div className="p-3 bg-slate-50 space-y-2.5 min-h-[190px]">
                    <div className="bg-white border border-slate-200 rounded-xl rounded-bl-sm p-2.5 text-xs text-slate-800 max-w-[85%] shadow-xs">
                      {config.welcomeMessage}
                    </div>
                    <div
                      className="text-white rounded-xl rounded-br-sm p-2.5 text-xs max-w-[80%] ml-auto"
                      style={{ backgroundColor: /^#[0-9a-fA-F]{6}$/.test(config.primaryColor) ? config.primaryColor : '#4F46E5' }}
                    >
                      Olá! Gostaria de informações e valores.
                    </div>
                    <div className="bg-white border border-slate-200 rounded-xl rounded-bl-sm p-2.5 text-xs text-slate-800 max-w-[85%] shadow-xs">
                      Claro! Já vou te passar todos os detalhes de {businessConfig.nomeEmpresa}.
                    </div>
                  </div>

                  <div className="p-2.5 bg-white border-t border-slate-200 flex items-center gap-2">
                    <div className="flex-1 border border-slate-300 rounded-lg px-2.5 py-1.5 text-[11px] text-slate-400 truncate">
                      {config.placeholder}
                    </div>
                    <div
                      className="px-3 py-1.5 rounded-lg text-[11px] font-bold text-white"
                      style={{ backgroundColor: /^#[0-9a-fA-F]{6}$/.test(config.primaryColor) ? config.primaryColor : '#4F46E5' }}
                    >
                      Enviar
                    </div>
                  </div>
                </div>

                <div
                  className={`w-full max-w-[340px] flex mt-3 ${
                    config.position === 'bottom-left' ? 'justify-start' : 'justify-end'
                  }`}
                >
                  <div
                    className="w-12 h-12 rounded-full text-white flex items-center justify-center shadow-lg text-lg"
                    style={{ backgroundColor: /^#[0-9a-fA-F]{6}$/.test(config.primaryColor) ? config.primaryColor : '#4F46E5' }}
                  >
                    💬
                  </div>
                </div>
              </div>

              <div className="text-[11px] text-gray-500 space-y-1">
                <p>• Prompts internos, regras de vendas e chaves de API ficam 100% no servidor.</p>
                <p>• Todas as conversas entram automaticamente na aba <strong>Inbox &amp; Atendimento</strong> com suporte a pausa da IA.</p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
