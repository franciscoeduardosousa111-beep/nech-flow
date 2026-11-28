import React, { useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Bot,
  CheckCircle2,
  CreditCard,
  Globe,
  HelpCircle,
  Inbox,
  MessageSquare,
  PhoneCall,
  RefreshCw,
  Send,
  Settings,
  Sparkles,
  TrendingUp,
  Zap,
} from 'lucide-react';
import {
  BusinessConfig,
  CompanyIndicatorsPayload,
  LeadItem,
  SupportRequestRecord,
} from '../types';

interface CompanyDashboardPanelProps {
  businessConfig: BusinessConfig;
  leads: LeadItem[];
  authAccessToken: string | null;
  activeCompanyId: string | null;
  companyRole: string | null;
  isAdminRole: boolean;
  isReadOnlyRole: boolean;
  onNavigateTab: (tab: 'chat' | 'inbox' | 'widget' | 'nicho' | 'crm' | 'prompt') => void;
}

function alertBadgeClass(level: 'ok' | 'approaching' | 'limit_reached') {
  if (level === 'limit_reached') return 'bg-red-100 text-red-800 border-red-200';
  if (level === 'approaching') return 'bg-amber-100 text-amber-800 border-amber-200';
  return 'bg-emerald-100 text-emerald-800 border-emerald-200';
}

function onboardingLabel(status: string) {
  const map: Record<string, string> = {
    setup_pending: 'Aguardando Setup',
    configuring: 'Em Configuração',
    live: 'Em Operação',
    paused: 'Pausado',
  };
  return map[status] || status;
}

function subscriptionLabel(status: string) {
  const map: Record<string, string> = {
    trial: 'Período de Teste (Trial)',
    active: 'Ativo',
    past_due: 'Pendência Administrativa',
    suspended: 'Suspenso',
    cancelled: 'Cancelado',
  };
  return map[status] || status;
}

export function CompanyDashboardPanel({
  businessConfig,
  leads,
  authAccessToken,
  activeCompanyId,
  companyRole,
  isAdminRole,
  isReadOnlyRole,
  onNavigateTab,
}: CompanyDashboardPanelProps) {
  const isAuthenticatedCompany = Boolean(authAccessToken && activeCompanyId);
  const [data, setData] = useState<CompanyIndicatorsPayload | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Support request form
  const [subject, setSubject] = useState('');
  const [category, setCategory] = useState<SupportRequestRecord['category']>('duvida');
  const [priority, setPriority] = useState<SupportRequestRecord['priority']>('normal');
  const [message, setMessage] = useState('');
  const [isSendingSupport, setIsSendingSupport] = useState(false);
  const [supportSuccess, setSupportSuccess] = useState<string | null>(null);

  const loadIndicators = async () => {
    setIsLoading(true);
    setErrorMsg(null);
    try {
      if (isAuthenticatedCompany && authAccessToken && activeCompanyId) {
        const res = await fetch(
          `/api/companies/${encodeURIComponent(activeCompanyId)}/indicators`,
          {
            headers: { Authorization: `Bearer ${authAccessToken}` },
          }
        );
        const json = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(json?.error || 'Erro ao carregar indicadores da empresa.');
        setData(json);
      } else {
        // Compute local (non-widget) metrics strictly for businessConfig.id so server widget metrics are never double-counted
        const localQualifiedLeads = leads.filter(
          (l) =>
            !l.id.startsWith('lead_w_') &&
            (l.temperatura === 'QUENTE' || l.temperatura === 'PRONTO' || l.status === 'ganho_fechado')
        ).length;
        const localLeadHandovers = leads.filter(
          (l) => !l.id.startsWith('lead_w_') && l.status === 'encaminhado_humano'
        ).length;

        let localMessages = 0;
        let localReplies = 0;
        let localStarted = 0;
        let localResolved = 0;
        let localInboxHandovers = 0;
        try {
          const rawInbox = localStorage.getItem(`nech_sandbox_inbox_${businessConfig.id}`);
          if (rawInbox) {
            const parsed = JSON.parse(rawInbox);
            const convs = Array.isArray(parsed?.conversations) ? parsed.conversations : [];
            localStarted = convs.length;
            for (const c of convs) {
              const msgs = Array.isArray(c?.messages) ? c.messages : [];
              localMessages += msgs.filter((m: any) => m.sender_type === 'contact').length;
              localReplies += msgs.filter((m: any) => m.sender_type === 'bot').length;
              if (c?.conversation?.status === 'resolved') localResolved += 1;
              const notes = Array.isArray(c?.crmNotes) ? c.crmNotes : [];
              if (
                c?.conversation?.attendance_mode === 'human' ||
                c?.conversation?.status === 'in_human_care' ||
                notes.some((n: any) => n.note_type === 'mode_change' && String(n.content || '').includes('assumido'))
              ) {
                localInboxHandovers += 1;
              }
            }
          }
        } catch {
          // ignore localStorage parse failure
        }

        const qs = new URLSearchParams({
          businessId: businessConfig.id,
          qualifiedLeads: String(localQualifiedLeads),
          humanHandovers: String(Math.max(localLeadHandovers, localInboxHandovers)),
          localMessages: String(localMessages),
          localReplies: String(localReplies),
          localStarted: String(localStarted),
          localResolved: String(localResolved),
        });
        let res = await fetch(`/api/sandbox/indicators?${qs.toString()}`);
        if (res.status === 404) {
          await fetch('/api/test-configs', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ config: businessConfig }),
          });
          res = await fetch(`/api/sandbox/indicators?${qs.toString()}`);
        }
        const json = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(json?.error || 'Erro ao carregar indicadores da sessão.');
        setData(json);
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Erro ao carregar painel da empresa.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadIndicators();
  }, [activeCompanyId, authAccessToken, businessConfig.id, leads.length]);

  const handleSubmitSupport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSendingSupport || isReadOnlyRole) return;
    setIsSendingSupport(true);
    setSupportSuccess(null);
    setErrorMsg(null);

    try {
      const endpoint =
        isAuthenticatedCompany && activeCompanyId
          ? `/api/companies/${encodeURIComponent(activeCompanyId)}/support-requests`
          : '/api/sandbox/support-requests';

      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (isAuthenticatedCompany && authAccessToken) {
        headers.Authorization = `Bearer ${authAccessToken}`;
      }

      const res = await fetch(endpoint, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          ...(isAuthenticatedCompany ? {} : { businessId: businessConfig.id }),
          subject,
          category,
          priority,
          message,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.error || 'Não foi possível enviar o chamado.');

      setSubject('');
      setMessage('');
      setSupportSuccess('Solicitação registrada e enviada para a equipe Nech Flow.');
      await loadIndicators();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Falha ao enviar solicitação de suporte.');
    } finally {
      setIsSendingSupport(false);
    }
  };

  const metrics = data?.metrics;
  const usage = data?.usage;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white border border-gray-200 rounded-2xl p-6 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0">
            <TrendingUp className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-lg font-semibold text-gray-900">
                Painel da Empresa · {businessConfig.nomeEmpresa}
              </h2>
              <span
                className={`text-[11px] font-semibold px-2 py-0.5 rounded-md border ${
                  isAuthenticatedCompany
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : 'bg-amber-50 text-amber-800 border-amber-200'
                }`}
              >
                {isAuthenticatedCompany ? 'Dados Reais (PostgreSQL)' : 'Sessão Local (Sandbox)'}
              </span>
            </div>
            <p className="text-xs text-gray-500 mt-0.5">
              Acompanhamento do atendente inteligente, consumo de IA, status comercial e suporte Nech Flow
              {companyRole ? ` · Seu perfil: ${companyRole}` : ''}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={loadIndicators}
            disabled={isLoading}
            className="px-3.5 py-2 rounded-xl border border-gray-200 hover:bg-gray-50 text-xs font-semibold text-gray-700 flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            <span>Atualizar Indicadores</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigateTab('inbox')}
            className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <Inbox className="w-3.5 h-3.5" />
            <span>Abrir Inbox</span>
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700 font-medium">
          {errorMsg}
        </div>
      )}

      {/* Quick Navigation */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {[
          { tab: 'chat' as const, label: 'Testar Atendente', icon: Bot, show: true },
          { tab: 'inbox' as const, label: 'Inbox & Humano', icon: Inbox, show: true },
          { tab: 'widget' as const, label: 'Widget do Site', icon: Globe, show: isAdminRole },
          { tab: 'nicho' as const, label: 'Base & Oferta', icon: Settings, show: isAdminRole },
          { tab: 'crm' as const, label: 'Leads Capturados', icon: Sparkles, show: true },
          { tab: 'prompt' as const, label: 'Prompt & Webhook', icon: Zap, show: isAdminRole },
        ]
          .filter((item) => item.show)
          .map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.tab}
                type="button"
                onClick={() => onNavigateTab(item.tab)}
                className="bg-white hover:bg-indigo-50/60 border border-gray-200 hover:border-indigo-300 rounded-xl p-3 text-left transition-colors cursor-pointer flex items-center gap-2.5"
              >
                <Icon className="w-4 h-4 text-indigo-600 shrink-0" />
                <span className="text-xs font-semibold text-gray-800">{item.label}</span>
              </button>
            );
          })}
      </div>

      {/* Real Operational Indicators */}
      <div className="bg-white border border-gray-200 rounded-2xl p-6 shadow-sm space-y-4">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <h3 className="text-sm font-semibold text-gray-900 flex items-center gap-2">
            <Activity className="w-4 h-4 text-indigo-600" />
            <span>Indicadores Operacionais do Atendente (Dados Registrados)</span>
          </h3>
          <span className="text-[11px] text-gray-500">
            Contagem direta de mensagens, conversas, leads e falhas — sem estimativas artificiais
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
          {[
            { label: 'Mensagens Recebidas', value: metrics?.messagesReceived ?? 0 },
            { label: 'Respostas da IA', value: metrics?.aiReplies ?? 0 },
            { label: 'Conversas Iniciadas', value: metrics?.conversationsStarted ?? 0 },
            { label: 'Concluídas', value: metrics?.conversationsResolved ?? 0 },
            { label: 'Leads Qualificados', value: metrics?.qualifiedLeads ?? 0 },
            { label: 'Transbordo Humano', value: metrics?.humanHandovers ?? 0 },
            { label: 'Falhas / Contingência', value: metrics?.attendanceErrors ?? 0 },
          ].map((stat) => (
            <div key={stat.label} className="rounded-xl border border-gray-200 bg-gray-50/70 p-3">
              <p className="text-[11px] text-gray-500 leading-tight">{stat.label}</p>
              <p className="text-xl font-bold text-gray-900 mt-1 tabular-nums">{stat.value}</p>
            </div>
          ))}
        </div>
      </div>

      {/* AI Consumption & Plan Status */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* AI Usage & Limits */}
        <div className="bg-white border border-gray-200 rounded-2xl p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-gray-900 flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-indigo-600" />
              <span>Consumo de IA e Limites do Mês</span>
            </h3>
            {usage && (
              <span className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-md border ${alertBadgeClass(usage.alertLevel)}`}>
                {usage.alertLevel === 'limit_reached'
                  ? 'Limite Atingido'
                  : usage.alertLevel === 'approaching'
                  ? 'Próximo do Limite (>=80%)'
                  : 'Dentro do Limite'}
              </span>
            )}
          </div>

          {usage ? (
            <div className="space-y-4">
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-gray-600 font-medium">Requisições de IA</span>
                  <span className="font-semibold text-gray-900 tabular-nums">
                    {usage.requestsTotal.toLocaleString('pt-BR')} / {usage.requestsLimit.toLocaleString('pt-BR')} ({usage.requestsPct}%)
                  </span>
                </div>
                <div className="w-full h-2.5 bg-gray-100 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      usage.requestsPct >= 100
                        ? 'bg-red-500'
                        : usage.requestsPct >= 80
                        ? 'bg-amber-500'
                        : 'bg-indigo-600'
                    }`}
                    style={{ width: `${Math.min(100, usage.requestsPct)}%` }}
                  />
                </div>
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-gray-600 font-medium">Tokens Utilizados</span>
                  <span className="font-semibold text-gray-900 tabular-nums">
                    {usage.totalTokens.toLocaleString('pt-BR')} / {usage.tokensLimit.toLocaleString('pt-BR')} ({usage.tokensPct}%)
                  </span>
                </div>
                <div className="w-full h-2.5 bg-gray-100 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      usage.tokensPct >= 100
                        ? 'bg-red-500'
                        : usage.tokensPct >= 80
                        ? 'bg-amber-500'
                        : 'bg-emerald-600'
                    }`}
                    style={{ width: `${Math.min(100, usage.tokensPct)}%` }}
                  />
                </div>
                <p className="text-[11px] text-gray-500 mt-1.5">
                  Medidos pela API Gemini: <strong>{usage.measuredTokens.toLocaleString('pt-BR')}</strong> · Estimados: <strong>{usage.estimatedTokens.toLocaleString('pt-BR')}</strong> · Custo ref. estimado: <strong>US$ {usage.estimatedCostUsd.toFixed(4)}</strong>
                </p>
              </div>
            </div>
          ) : (
            <p className="text-xs text-gray-500">Carregando consumo de IA...</p>
          )}
        </div>

        {/* Commercial Plan & Trial Status */}
        <div className="bg-white border border-gray-200 rounded-2xl p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-gray-900 flex items-center gap-2">
              <CreditCard className="w-4 h-4 text-indigo-600" />
              <span>Plano Comercial & Situação Administrativa</span>
            </h3>
            <span className="text-[11px] text-gray-500">Controle sem cobrança automática</span>
          </div>

          {data ? (
            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl border border-gray-200 p-3 bg-gray-50/60">
                  <p className="text-gray-500">Plano Atual</p>
                  <p className="font-bold text-gray-900 text-sm mt-0.5">
                    {data.plan?.display_name || 'Starter'} (R$ {Number(data.plan?.monthly_price_brl || 0).toFixed(2)}/mês)
                  </p>
                </div>
                <div className="rounded-xl border border-gray-200 p-3 bg-gray-50/60">
                  <p className="text-gray-500">Status Comercial</p>
                  <p className="font-semibold text-gray-900 mt-0.5">
                    {subscriptionLabel(data.commercial.subscriptionStatus)}
                  </p>
                </div>
                <div className="rounded-xl border border-gray-200 p-3 bg-gray-50/60">
                  <p className="text-gray-500">Onboarding</p>
                  <p className="font-semibold text-gray-900 mt-0.5">
                    {onboardingLabel(data.commercial.onboardingStatus)}
                  </p>
                </div>
                <div className="rounded-xl border border-gray-200 p-3 bg-gray-50/60">
                  <p className="text-gray-500">Fim do Trial / Teste</p>
                  <p className="font-semibold text-gray-900 mt-0.5">
                    {data.commercial.trialEndsAt
                      ? new Date(data.commercial.trialEndsAt).toLocaleDateString('pt-BR')
                      : 'Não definido'}
                  </p>
                </div>
              </div>

              {data.paymentRecords && data.paymentRecords.length > 0 && (
                <div className="pt-2 border-t border-gray-100 space-y-1.5">
                  <p className="font-semibold text-gray-700">Histórico Administrativo de Pagamentos</p>
                  <div className="divide-y divide-gray-100 border border-gray-200 rounded-xl overflow-hidden">
                    {data.paymentRecords.slice(0, 4).map((pay) => (
                      <div key={pay.id} className="px-3 py-2 flex items-center justify-between text-xs bg-white">
                        <span>
                          Ref. <strong>{pay.reference_month}</strong> · R$ {pay.amount_brl.toFixed(2)} ({pay.payment_method_note})
                        </span>
                        <span
                          className={`font-semibold px-2 py-0.5 rounded ${
                            pay.status === 'paid'
                              ? 'bg-emerald-50 text-emerald-700'
                              : pay.status === 'overdue'
                              ? 'bg-red-50 text-red-700'
                              : 'bg-amber-50 text-amber-800'
                          }`}
                        >
                          {pay.status === 'paid'
                            ? 'Pago'
                            : pay.status === 'overdue'
                            ? 'Em atraso'
                            : pay.status === 'waived'
                            ? 'Cortesia'
                            : 'Pendente'}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <p className="text-xs text-gray-500">Carregando informações comerciais...</p>
          )}
        </div>
      </div>

      {/* Support Request Section */}
      <div className="bg-white border border-gray-200 rounded-2xl p-6 shadow-sm grid grid-cols-1 lg:grid-cols-2 gap-6">
        <form onSubmit={handleSubmitSupport} className="space-y-3">
          <div className="flex items-center gap-2">
            <HelpCircle className="w-4 h-4 text-indigo-600" />
            <h3 className="text-sm font-semibold text-gray-900">Solicitar Ajuda da Nech Flow</h3>
          </div>
          <p className="text-xs text-gray-500">
            Precisa ajustar o comportamento do atendente, aumentar limites ou relatar uma falha? Envie um chamado direto para o time Nech Flow.
          </p>

          {supportSuccess && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{supportSuccess}</span>
            </div>
          )}

          {isReadOnlyRole && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>Perfil Visualizador não pode abrir chamados. Solicite a um administrador ou atendente.</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">Categoria</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as any)}
                disabled={isReadOnlyRole}
                className="w-full px-3 py-2 rounded-xl border border-gray-300 text-xs bg-white"
              >
                <option value="duvida">Dúvida de uso</option>
                <option value="configuracao">Ajuste no atendente / prompt</option>
                <option value="erro_tecnico">Erro técnico</option>
                <option value="ajuste_comercial">Plano / Limite comercial</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">Prioridade</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as any)}
                disabled={isReadOnlyRole}
                className="w-full px-3 py-2 rounded-xl border border-gray-300 text-xs bg-white"
              >
                <option value="normal">Normal</option>
                <option value="alta">Alta (urgente)</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">Assunto</label>
            <input
              type="text"
              required
              minLength={3}
              maxLength={120}
              disabled={isReadOnlyRole}
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Ex: Ajustar horário de atendimento no Widget"
              className="w-full px-3 py-2 rounded-xl border border-gray-300 text-xs"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">Descrição</label>
            <textarea
              required
              minLength={5}
              maxLength={1000}
              rows={3}
              disabled={isReadOnlyRole}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Descreva o que você precisa ou o comportamento observado..."
              className="w-full px-3 py-2 rounded-xl border border-gray-300 text-xs"
            />
          </div>

          <button
            type="submit"
            disabled={isSendingSupport || isReadOnlyRole}
            className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" />
            <span>{isSendingSupport ? 'Enviando...' : 'Enviar Solicitação à Nech Flow'}</span>
          </button>
        </form>

        <div className="space-y-3">
          <h4 className="text-xs font-semibold text-gray-700 uppercase tracking-wider flex items-center gap-1.5">
            <PhoneCall className="w-3.5 h-3.5 text-indigo-600" />
            <span>Chamados Recentes desta Empresa</span>
          </h4>
          {!data || data.supportRequests.length === 0 ? (
            <div className="rounded-xl border border-dashed border-gray-200 p-6 text-center text-xs text-gray-500">
              Nenhuma solicitação de suporte aberta até o momento.
            </div>
          ) : (
            <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
              {data.supportRequests.map((req) => (
                <div key={req.id} className="rounded-xl border border-gray-200 p-3 space-y-1.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-gray-900">{req.subject}</span>
                    <span
                      className={`px-2 py-0.5 rounded font-semibold text-[11px] ${
                        req.status === 'resolved'
                          ? 'bg-emerald-50 text-emerald-700'
                          : req.status === 'in_progress'
                          ? 'bg-sky-50 text-sky-700'
                          : 'bg-amber-50 text-amber-800'
                      }`}
                    >
                      {req.status === 'resolved'
                        ? 'Resolvido'
                        : req.status === 'in_progress'
                        ? 'Em análise'
                        : 'Aberto'}
                    </span>
                  </div>
                  <p className="text-gray-600">{req.message}</p>
                  {req.admin_response && (
                    <div className="mt-1.5 p-2 rounded-lg bg-indigo-50/70 border border-indigo-100 text-indigo-950">
                      <span className="font-semibold">Resposta Nech Flow:</span> {req.admin_response}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
