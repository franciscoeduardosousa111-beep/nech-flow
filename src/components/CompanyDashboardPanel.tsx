import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  CircleDollarSign,
  CreditCard,
  Gift,
  Globe,
  Headphones,
  HelpCircle,
  Inbox,
  MessageSquare,
  PhoneCall,
  RefreshCw,
  Send,
  Settings,
  Sparkles,
  Shield,
  Target,
  Trophy,
  Users,
  Wallet,
  Zap,
} from 'lucide-react';
import { StatCard } from './ui/StatCard';
import { BusinessIndicators } from './dashboard/BusinessIndicators';
import { PendingList } from './dashboard/PendingList';
import { PageHeading } from './ui/custom/PageHeading';
import { Tabs } from './ui/custom/Tabs';
import { Badge } from './ui/custom/Badge';
import { Button } from './ui/custom/Button';
import { EmptyState } from './ui/custom/EmptyState';
import {
  BusinessConfig,
  CompanyIndicatorsPayload,
  LeadItem,
  SupportRequestRecord,
} from '../types';
import { buildDemoIndicators, DemoIndicators } from '../demo/sampleData';

interface CompanyDashboardPanelProps {
  businessConfig: BusinessConfig;
  leads: LeadItem[];
  authAccessToken: string | null;
  activeCompanyId: string | null;
  companyRole: string | null;
  isAdminRole: boolean;
  isReadOnlyRole: boolean;
  onNavigateTab: (tab: 'chat' | 'inbox' | 'widget' | 'nicho' | 'crm' | 'prompt') => void;
  isDemoDiagnostico?: boolean;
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

const cardClass =
  'rounded-3xl border border-gray-200 bg-white p-6 shadow-sm transition-colors hover:border-indigo-200';

const brl = (value: number) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);

function SectionHeading({ title, subtitle, right }: { title: string; subtitle?: string; right?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-2">
      <div>
        <h2 className="font-display text-lg font-semibold text-gray-900">{title}</h2>
        {subtitle && <p className="mt-0.5 text-xs text-gray-500">{subtitle}</p>}
      </div>
      {right}
    </div>
  );
}

// Prévia (somente Sandbox): números de exemplo, sem relação com dados reais.
const PREVIEW_INCOME = 38450;
const PREVIEW_EXPENSE = 18280;
const PREVIEW_GOAL = 50000;
const PREVIEW_DAILY: Array<[number, number]> = [
  [62, 30], [48, 22], [75, 38], [55, 28], [88, 40], [42, 25], [70, 33],
  [95, 45], [60, 27], [52, 31], [80, 36], [66, 29], [90, 42], [58, 24],
];

export function CompanyDashboardPanel({
  businessConfig,
  leads,
  authAccessToken,
  activeCompanyId,
  companyRole,
  isAdminRole,
  isReadOnlyRole,
  onNavigateTab,
  isDemoDiagnostico = false,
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

  const isDemoMode = isDemoDiagnostico;

  const [dashTab, setDashTab] = useState<'indicadores' | 'relatorios' | 'tarefas'>('indicadores');

  const loadIndicators = async () => {
    // Demo mode: use fictional data, no API calls
    if (isDemoMode) {
      setIsLoading(true);
      setErrorMsg(null);
      try {
        const demoData = buildDemoIndicators();
        setData(demoData as unknown as CompanyIndicatorsPayload);
      } catch (err: any) {
        setErrorMsg(err?.message || 'Erro ao carregar indicadores de demonstração.');
      } finally {
        setIsLoading(false);
      }
      return;
    }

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

  // Números comerciais calculados a partir dos leads já carregados (sem estimativas).
  const openLeads = leads.filter((l) => l.status !== 'ganho_fechado');
  const wonLeads = leads.filter((l) => l.status === 'ganho_fechado');
  const openValue = openLeads.reduce((sum, l) => sum + (l.valorEstimado || 0), 0);
  const wonValue = wonLeads.reduce((sum, l) => sum + (l.valorEstimado || 0), 0);
  const openWithValue = openLeads.filter((l) => (l.valorEstimado || 0) > 0).length;
  const monthName = new Date().toLocaleDateString('pt-BR', { month: 'long' });
  const monthLabel = monthName.charAt(0).toUpperCase() + monthName.slice(1);

  return (
    <div className="space-y-6">
      {/* Cabeçalho da página */}
      <div>
        {/* Selo de origem dos dados */}
        <Badge
          tone={isDemoMode ? 'warning' : isAuthenticatedCompany ? 'success' : 'warning'}
          className="mb-2"
        >
          {isDemoMode ? 'Exemplo fictício' : isAuthenticatedCompany ? 'Dados reais' : 'Dados de exemplo'}
        </Badge>

        <PageHeading
          title="Indicadores"
          subtitle={
            `${businessConfig.nomeEmpresa} · Um panorama dos resultados e das oportunidades do seu negócio.`
            + (companyRole ? ` · Seu perfil: ${companyRole}` : '')
          }
          actions={
            <>
              <Button
                type="button"
                variant="default"
                size="sm"
                onClick={loadIndicators}
                disabled={isLoading || isDemoMode}
              >
                <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`} />
                {isDemoMode ? 'Demo: indicadores fixos' : 'Atualizar Indicadores'}
              </Button>
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={() => !isDemoMode && onNavigateTab('inbox')}
                disabled={isDemoMode}
              >
                <Inbox className="h-3.5 w-3.5" />
                {isDemoMode ? 'Demo: indisponível' : 'Abrir Inbox'}
              </Button>
            </>
          }
        />

        {errorMsg && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
            {errorMsg}
          </div>
        )}

        {isDemoMode && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800 flex items-center gap-2">
            <Shield className="h-3.5 w-3.5 flex-shrink-0" strokeWidth={2} />
            <span>Exemplo fictício — nada é salvo</span>
          </div>
        )}

        {/* Abas */}
        <Tabs
          ariaLabel="Seções dos Indicadores"
          activeId={dashTab}
          onChange={(id) => setDashTab(id as 'indicadores' | 'relatorios' | 'tarefas')}
          items={[
            { id: 'indicadores', label: 'Indicadores' },
            { id: 'relatorios', label: 'Relatórios' },
            { id: 'tarefas', label: 'Tarefas' },
          ]}
          withMarginBottom
        />
      </div>

      {/* Aba Indicadores */}
      {dashTab === 'indicadores' && (
        <>
          {/* Atalhos rápidos */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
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
                onClick={() => !isDemoMode && onNavigateTab(item.tab)}
                disabled={isDemoMode}
                className="flex cursor-pointer items-center gap-2.5 rounded-2xl border border-gray-200 bg-white p-3 text-left transition-colors hover:border-indigo-300 hover:bg-indigo-50/60 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                  <Icon className="h-4 w-4" />
                </span>
                <span className="text-xs font-semibold text-gray-800">{item.label}</span>
              </button>
            );
          })}
      </div>

      {/* Seu negócio em números (leads reais) */}
      <SectionHeading
        title="Seu negócio em números"
        subtitle="Calculado a partir dos leads capturados pelo atendente."
      />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard
          label="Leads em aberto"
          value={String(openLeads.length).padStart(2, '0')}
          note="Em atendimento, humano ou recuperação"
          icon={<Users className="h-[18px] w-[18px]" />}
          tone="warning"
        />
        <StatCard
          label="Valor em oportunidades"
          value={brl(openValue)}
          note={`${openWithValue} lead${openWithValue === 1 ? '' : 's'} com valor estimado`}
          icon={<CircleDollarSign className="h-[18px] w-[18px]" />}
          tone="brand"
        />
        <StatCard
          label="Leads ganhos"
          value={String(wonLeads.length).padStart(2, '0')}
          note={`${brl(wonValue)} fechados`}
          icon={<Trophy className="h-[18px] w-[18px]" />}
          tone="success"
        />
      </div>

      {/* Indicadores operacionais reais */}
      <SectionHeading
        title="Atendente em números"
        subtitle="Contagem direta de mensagens, conversas, leads e falhas — sem estimativas artificiais."
        right={<span className="text-[11px] text-gray-500">Dados registrados</span>}
      />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard
          label="Mensagens Recebidas"
          value={metrics?.messagesReceived ?? 0}
          icon={<MessageSquare className="h-[18px] w-[18px]" />}
          tone="info"
        />
        <StatCard
          label="Respostas da IA"
          value={metrics?.aiReplies ?? 0}
          icon={<Bot className="h-[18px] w-[18px]" />}
          tone="brand"
        />
        <StatCard
          label="Conversas Iniciadas"
          value={metrics?.conversationsStarted ?? 0}
          icon={<Inbox className="h-[18px] w-[18px]" />}
          tone="info"
        />
        <StatCard
          label="Concluídas"
          value={metrics?.conversationsResolved ?? 0}
          icon={<CheckCircle2 className="h-[18px] w-[18px]" />}
          tone="success"
        />
        <StatCard
          label="Leads Qualificados"
          value={metrics?.qualifiedLeads ?? 0}
          icon={<Target className="h-[18px] w-[18px]" />}
          tone="warning"
        />
        <StatCard
          label="Transbordo Humano"
          value={metrics?.humanHandovers ?? 0}
          icon={<Headphones className="h-[18px] w-[18px]" />}
          tone="muted"
        />
        <StatCard
          label="Falhas / Contingência"
          value={metrics?.attendanceErrors ?? 0}
          icon={<AlertTriangle className="h-[18px] w-[18px]" />}
          tone="danger"
        />
      </div>

      {/* AI Consumption & Plan Status */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* AI Usage & Limits */}
        <div className={`${cardClass} space-y-4`}>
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
        <div className={`${cardClass} space-y-4`}>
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
      <div className={`${cardClass} grid grid-cols-1 gap-6 lg:grid-cols-2`}>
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

          {isDemoMode && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800 flex items-center gap-2">
              <Shield className="w-4 h-4 shrink-0" strokeWidth={2} />
              <span>Modo demonstração: chamados não são enviados</span>
            </div>
          )}

          {isReadOnlyRole && !isDemoMode && (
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
                disabled={isReadOnlyRole || isDemoMode}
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
                disabled={isReadOnlyRole || isDemoMode}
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
              disabled={isReadOnlyRole || isDemoMode}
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
              disabled={isReadOnlyRole || isDemoMode}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Descreva o que você precisa ou o comportamento observado..."
              className="w-full px-3 py-2 rounded-xl border border-gray-300 text-xs"
            />
          </div>

          <button
            type="submit"
            disabled={isSendingSupport || isReadOnlyRole || isDemoMode}
            className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:cursor-not-allowed"
          >
            <Send className="w-3.5 h-3.5" />
            <span>{isSendingSupport ? 'Enviando...' : isDemoMode ? 'Demo: indisponível' : 'Enviar Solicitação à Nech Flow'}</span>
          </button>
        </form>

        <div className="space-y-3">
          <h4 className="text-xs font-semibold text-gray-700 uppercase tracking-wider flex items-center gap-1.5">
            <PhoneCall className="w-3.5 h-3.5 text-indigo-600" />
            <span>Chamados Recentes desta Empresa</span>
          </h4>
          {!data || !data.supportRequests || data.supportRequests.length === 0 ? (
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

      {/* Indicadores REAIS de financeiro, agenda e clientes: empresa logada, administrador e atendente */}
      {isAuthenticatedCompany && !isReadOnlyRole && authAccessToken && activeCompanyId && (
        <>
          <PendingList token={authAccessToken} companyId={activeCompanyId} />
          <BusinessIndicators token={authAccessToken} companyId={activeCompanyId} />
        </>
      )}

      {/* Prévia de módulos ainda não disponíveis: somente no Sandbox, sempre marcada como exemplo */}
      {!isAuthenticatedCompany && (
        <>
          <SectionHeading
            title="Prévia: o que vem por aí"
            subtitle="Módulos ainda não disponíveis. Os números abaixo são apenas exemplos e não vêm de nenhuma empresa."
            right={
              <span className="rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                Dados de exemplo
              </span>
            }
          />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <StatCard
              label="Débitos em atraso"
              value={brl(2480)}
              note="8 pagamentos pendentes"
              icon={<Wallet className="h-[18px] w-[18px]" />}
              tone="danger"
              example
            />
            <StatCard
              label="Aniversariantes"
              value="12"
              note="Nos próximos 30 dias"
              icon={<Gift className="h-[18px] w-[18px]" />}
              tone="info"
              example
            />
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.7fr_1fr]">
            <div className={`${cardClass} space-y-5`}>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="font-display text-base font-semibold text-gray-900">Financeiro do mês</h3>
                  <p className="mt-0.5 text-xs text-gray-500">Uma visão de tudo que entra e sai.</p>
                </div>
                <span className="rounded-md bg-gray-100 px-2 py-0.5 text-[11px] font-semibold text-gray-600">
                  {monthLabel}
                </span>
              </div>

              <div className="grid grid-cols-3 divide-x divide-gray-200 border-b border-gray-200 pb-5">
                <div className="min-w-0 pr-3">
                  <p className="flex items-center gap-1.5 text-[11px] text-gray-500">
                    <span className="h-2 w-2 rounded-full bg-indigo-600" />
                    Receitas
                  </p>
                  <p className="mt-2 font-display text-xl font-medium text-gray-900 [overflow-wrap:anywhere]">
                    {brl(PREVIEW_INCOME)}
                  </p>
                </div>
                <div className="min-w-0 px-3">
                  <p className="flex items-center gap-1.5 text-[11px] text-gray-500">
                    <span className="h-2 w-2 rounded-full bg-violet-400" />
                    Despesas
                  </p>
                  <p className="mt-2 font-display text-xl font-medium text-gray-900 [overflow-wrap:anywhere]">
                    {brl(PREVIEW_EXPENSE)}
                  </p>
                </div>
                <div className="min-w-0 pl-3">
                  <p className="text-[11px] text-gray-500">Saldo do mês</p>
                  <p className="mt-2 font-display text-xl font-medium text-emerald-700 [overflow-wrap:anywhere]">
                    {brl(PREVIEW_INCOME - PREVIEW_EXPENSE)}
                  </p>
                </div>
              </div>

              <div>
                <p className="mb-3 text-[11px] text-gray-500">Movimentação diária (exemplo)</p>
                <div className="flex h-36 items-end gap-1.5" role="img" aria-label="Gráfico de exemplo da movimentação diária">
                  {PREVIEW_DAILY.map(([income, expense], i) => (
                    <div key={i} className="flex h-full flex-1 items-end justify-center gap-0.5">
                      <span className="w-full max-w-[10px] rounded-t bg-indigo-600" style={{ height: `${income}%` }} />
                      <span className="w-full max-w-[10px] rounded-t bg-violet-300" style={{ height: `${expense}%` }} />
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className={`${cardClass} space-y-4`}>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="font-display text-base font-semibold text-gray-900">Meta de vendas</h3>
                  <p className="mt-0.5 text-xs text-gray-500">Cada conquista conta.</p>
                </div>
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-100 text-indigo-700">
                  <Target className="h-[18px] w-[18px]" />
                </span>
              </div>
              <p className="font-display text-2xl font-medium text-gray-900 [overflow-wrap:anywhere]">
                {brl(PREVIEW_INCOME)} <small className="text-sm text-gray-500">/ {brl(PREVIEW_GOAL)}</small>
              </p>
              <div>
                <div className="mb-1.5 flex items-center justify-between text-[11px] text-gray-500">
                  <span>Objetivo do mês</span>
                  <span className="font-semibold text-indigo-700">
                    {Math.round((PREVIEW_INCOME / PREVIEW_GOAL) * 100)}% atingido
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-gray-100">
                  <div
                    className="h-full rounded-full bg-indigo-600"
                    style={{ width: `${Math.min(100, (PREVIEW_INCOME / PREVIEW_GOAL) * 100)}%` }}
                  />
                </div>
              </div>
            </div>
          </div>
        </>
      )}

      {/* Aba Relatórios */}
      {dashTab === 'relatorios' && (
        <EmptyState
          icon="file-text"
          title="Relatórios em breve"
          description="Os relatórios do seu negócio vão aparecer aqui. Por enquanto, acompanhe os números na aba Indicadores."
        />
      )}

      {/* Aba Tarefas */}
      {dashTab === 'tarefas' && (
        <>
          {isAuthenticatedCompany && !isReadOnlyRole && authAccessToken && activeCompanyId ? (
            <PendingList token={authAccessToken} companyId={activeCompanyId} />
          ) : (
            <EmptyState
              icon="inbox"
              title="Sem tarefas por aqui"
              description={isDemoMode
                ? 'Na demonstração as tarefas são só um exemplo e não são exibidas.'
                : 'As tarefas pendentes aparecem aqui para quem administra ou atende a empresa.'}
            />
          )}
        </>
      )}
    </div>
  );
}
