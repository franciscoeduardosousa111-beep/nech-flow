import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Bot,
  Building2,
  Check,
  Edit3,
  Eye,
  ExternalLink,
  Lock,
  MessageSquare,
  Plus,
  Power,
  RefreshCw,
  ShieldAlert,
  Users,
  X,
} from 'lucide-react';
import { Badge } from './ui/custom/Badge';
import { Button } from './ui/custom/Button';
import { Input } from './ui/custom/Input';
import { Select } from './ui/custom/Select';
import { Tabs } from './ui/custom/Tabs';
import {
  AuthSessionProfile,
  AuthStatusInfo,
  CentralCompanyMonitoringDetail,
  CentralCompanySummary,
  CentralDashboardOverview,
  CommercialPlanRecord,
  OnboardingStatus,
  SubscriptionStatus,
  SupportRequestRecord,
  SystemHealthSnapshot,
} from '../types';
import { NICHE_PRESETS } from '../data/presets';
import {
  MODULOS_DISPONIVEIS,
  ROTULOS_DOS_MODULOS,
  isVerticalKey,
  modulosEfetivos,
  verticals,
  verticalList,
  type ModuloVertical,
  type VerticalKey,
} from '../config/verticals';
import { leadToCompanyForm } from '../app/leadToCompany';
import {
  defaultModulePrices,
  estimateCompanyMonthly,
  formatBRL,
  parseBRLInput,
  type ModulePrice,
} from '../lib/modulePricing';
import { StatCard } from './ui/StatCard';

interface CentralAdminPanelProps {
  authStatus: AuthStatusInfo | null;
  authAccessToken: string | null;
  sessionProfile: AuthSessionProfile | null;
  onOpenCompanyWorkspace: (companyId: string) => void;
  onGoToLogin: () => void;
}

const PLAN_LABELS: Record<string, string> = { starter: 'Starter', pro: 'Pro', enterprise: 'Enterprise' };
const SUBSCRIPTION_LABELS: Record<string, string> = {
  trial: 'Teste',
  active: 'Ativo',
  past_due: 'Pendência manual',
  suspended: 'Suspenso',
  cancelled: 'Cancelado',
};

const ROUTE_ROWS: Array<{ key: 'chat' | 'widget' | 'auth'; label: string }> = [
  { key: 'chat', label: 'Chat com a IA' },
  { key: 'widget', label: 'Widget do site' },
  { key: 'auth', label: 'Acesso (login)' },
];

const ROUTE_STATUS_META: Record<'operational' | 'degraded' | 'no_recent_use', { label: string; className: string }> = {
  operational: { label: 'Funcionando', className: 'text-emerald-700' },
  degraded: { label: 'Com falhas recentes', className: 'text-red-700' },
  no_recent_use: { label: 'Sem uso recente', className: 'text-gray-500' },
};

type CentralSubTab = 'companies' | 'monitoring' | 'commercial' | 'health' | 'support' | 'demo_leads';

function buildDemoCentralOverview(): CentralDashboardOverview {
  const nowIso = new Date().toISOString();
  const trialIso = new Date(Date.now() + 10 * 24 * 60 * 60 * 1000).toISOString();
  const demoPlans: CommercialPlanRecord[] = [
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

  const demoCompanies: CentralCompanySummary[] = [
    {
      id: 'demo-company-odonto',
      slug: 'clinica-odonto-prime-demo',
      name: 'Clínica Odonto Prime (Demo)',
      niche: 'Odontologia & Estética',
      status: 'active',
      plan_tier: 'pro',
      onboarding_status: 'live',
      subscription_status: 'active',
      trial_ends_at: null,
      monthly_ai_requests_limit: 5000,
      monthly_tokens_limit: 2500000,
      created_at: nowIso,
      updated_at: nowIso,
      agentActive: true,
      agentName: 'Assistente Clara Odonto',
      aiModel: 'gemini-4-hydrogen',
      totalLeads: 18,
      totalConversations: 24,
      totalMembers: 4,
      metrics: {
        messagesReceived: 92,
        aiReplies: 89,
        conversationsStarted: 24,
        conversationsResolved: 16,
        qualifiedLeads: 11,
        humanHandovers: 3,
        attendanceErrors: 0,
      },
      usage: {
        requestsTotal: 89,
        measuredTokens: 118400,
        estimatedTokens: 0,
        totalTokens: 118400,
        estimatedCostUsd: 0.0421,
        fallbackCount: 0,
        requestsLimit: 5000,
        tokensLimit: 2500000,
        requestsPct: 2,
        tokensPct: 5,
        alertLevel: 'ok',
        hasMeasuredData: true,
      },
    },
    {
      id: 'demo-company-padaria',
      slug: 'padaria-sabor-casa-demo',
      name: 'Padaria Sabor da Casa (Demo)',
      niche: 'Alimentação & Encomendas',
      status: 'active',
      plan_tier: 'starter',
      onboarding_status: 'configuring',
      subscription_status: 'trial',
      trial_ends_at: trialIso,
      monthly_ai_requests_limit: 1000,
      monthly_tokens_limit: 500000,
      created_at: nowIso,
      updated_at: nowIso,
      agentActive: true,
      agentName: 'Atendente Sabor da Casa',
      aiModel: 'gemini-4-hydrogen',
      totalLeads: 14,
      totalConversations: 31,
      totalMembers: 2,
      metrics: {
        messagesReceived: 145,
        aiReplies: 140,
        conversationsStarted: 31,
        conversationsResolved: 22,
        qualifiedLeads: 9,
        humanHandovers: 5,
        attendanceErrors: 1,
      },
      usage: {
        requestsTotal: 840,
        measuredTokens: 412000,
        estimatedTokens: 8200,
        totalTokens: 420200,
        estimatedCostUsd: 0.1489,
        fallbackCount: 1,
        requestsLimit: 1000,
        tokensLimit: 500000,
        requestsPct: 84,
        tokensPct: 84,
        alertLevel: 'approaching',
        hasMeasuredData: true,
      },
    },
  ];

  return {
    totals: {
      companiesTotal: 2,
      companiesActive: 2,
      companiesSuspended: 0,
      agentsActive: 2,
      totalLeads: 32,
      totalConversations: 55,
      pendingHandovers: 2,
      messagesReceived: 237,
      aiReplies: 229,
      qualifiedLeads: 20,
      attendanceErrors: 1,
      aiRequestsTotal: 929,
      totalTokens: 538600,
      estimatedCostUsd: 0.191,
      openSupportRequests: 1,
    },
    companies: demoCompanies,
    recentLogs: [],
    plans: demoPlans,
    supportRequests: [
      {
        id: 'demo-support-1',
        company_id: 'demo-company-padaria',
        companyName: 'Padaria Sabor da Casa (Demo)',
        subject: 'Exemplo: Solicitação de ajuste de cardápio no prompt',
        category: 'configuracao',
        message: 'Demonstração visual de chamado enviado pelo cliente no Painel da Empresa.',
        priority: 'normal',
        status: 'open',
        admin_response: null,
        created_at: nowIso,
        updated_at: nowIso,
      },
    ],
    isDemonstrationData: true,
  };
}

export function CentralAdminPanel({
  authStatus,
  authAccessToken,
  sessionProfile,
  onOpenCompanyWorkspace,
  onGoToLogin,
}: CentralAdminPanelProps) {
  const [subTab, setSubTab] = useState<CentralSubTab>('companies');
  const [overview, setOverview] = useState<CentralDashboardOverview | null>(null);
  const [systemHealth, setSystemHealth] = useState<SystemHealthSnapshot | null>(null);
  const [sandboxSupport, setSandboxSupport] = useState<SupportRequestRecord[]>([]);
  const [useDemoMode, setUseDemoMode] = useState(false);

  // Demo leads state
  const [demoLeads, setDemoLeads] = useState<Array<{
    id: string;
    created_at: string;
    name: string;
    whatsapp: string;
    sector: string;
    team_size: string | null;
    recommended_modules: string[];
    message: string | null;
    consent: boolean;
    status: string;
    source: string;
  }>>([]);
  const [demoLeadsLoading, setDemoLeadsLoading] = useState(false);
  const [demoLeadsError, setDemoLeadsError] = useState<string | null>(null);
  const [demoLeadsUpdating, setDemoLeadsUpdating] = useState<string | null>(null);

  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  // Create company state
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newName, setNewName] = useState('');
  const [newSlug, setNewSlug] = useState('');
  const [newVertical, setNewVertical] = useState<VerticalKey>('odontologia');
  const [newEnabledModules, setNewEnabledModules] = useState<ModuloVertical[]>(verticals.odontologia.modulos);
  const [newPlan, setNewPlan] = useState<'starter' | 'pro' | 'enterprise'>('starter');
  const [newPresetId, setNewPresetId] = useState(NICHE_PRESETS[0]?.id || '');
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [newAdminName, setNewAdminName] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [createdAdminAccess, setCreatedAdminAccess] = useState<{ companyName: string; email: string; password: string; kind?: 'created' | 'reset' } | null>(null);
  const [resettingPasswordFor, setResettingPasswordFor] = useState<string | null>(null);
  const [newFromLead, setNewFromLead] = useState<{ id: string; name: string } | null>(null);

  // Limpa newFromLead quando o formulário fecha
  useEffect(() => {
    if (!showCreateForm) setNewFromLead(null);
  }, [showCreateForm]);

  // Edit company inline state
  const [editingCompany, setEditingCompany] = useState<CentralCompanySummary | null>(null);
  const [editName, setEditName] = useState('');
  const [editNiche, setEditNiche] = useState('');
  const [editPlan, setEditPlan] = useState<'starter' | 'pro' | 'enterprise'>('starter');
  const [editOnboarding, setEditOnboarding] = useState<OnboardingStatus>('configuring');
  const [editSubscription, setEditSubscription] = useState<SubscriptionStatus>('trial');
  const [editReqLimit, setEditReqLimit] = useState(1000);
  const [editTokLimit, setEditTokLimit] = useState(500000);
  // null = usa os módulos padrão do setor da empresa.
  const [editModules, setEditModules] = useState<ModuloVertical[] | null>(null);

  // Módulos cobrados à parte (preço de referência; sem cobrança automática)
  const [modulePrices, setModulePrices] = useState<ModulePrice[]>(defaultModulePrices());
  const [priceDrafts, setPriceDrafts] = useState<Record<string, string>>({});
  const [savingPriceKey, setSavingPriceKey] = useState<string | null>(null);

  // Individual company monitoring drawer
  const [selectedDetail, setSelectedDetail] = useState<CentralCompanyMonitoringDetail | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  // Commercial manual payment form
  const [payCompanyId, setPayCompanyId] = useState('');
  const [payMonth, setPayMonth] = useState(new Date().toISOString().slice(0, 7));
  const [payAmount, setPayAmount] = useState('197');
  const [payStatus, setPayStatus] = useState<'pending' | 'paid' | 'overdue' | 'waived'>('paid');
  const [payMethodNote, setPayMethodNote] = useState('PIX / Transferência combinada');
  const [payNotes, setPayNotes] = useState('');

  // Support response inline state
  const [replyTargetId, setReplyTargetId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState('');
  const [replyStatus, setReplyStatus] = useState<'open' | 'in_progress' | 'resolved'>('resolved');

  const isSuperAdmin = sessionProfile?.globalRole === 'superadmin_nech';
  const isConfigured = Boolean(authStatus?.configured);

  const loadRuntimeHealth = async () => {
    if (isConfigured) {
      setSandboxSupport([]);
      return;
    }
    try {
      const res = await fetch('/api/system/health-runtime');
      if (res.ok) {
        const data = await res.json();
        setSystemHealth(data);
      }
    } catch {
      // ignore
    }
    try {
      const supRes = await fetch('/api/sandbox/support-requests');
      if (supRes.ok) {
        const supData = await supRes.json();
        setSandboxSupport(supData.requests || []);
      }
    } catch {
      // ignore
    }
  };

  const loadDemoLeads = async () => {
    if (!isConfigured || !authAccessToken || !isSuperAdmin) {
      setDemoLeads([]);
      return;
    }
    setDemoLeadsLoading(true);
    setDemoLeadsError(null);
    try {
      const res = await fetch('/api/platform/demo-leads', {
        headers: { Authorization: `Bearer ${authAccessToken}` },
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.error || 'Erro ao buscar interessados.');
      }
      setDemoLeads(data?.leads || []);
    } catch (err: any) {
      setDemoLeadsError(err?.message || 'Erro ao carregar interessados.');
    } finally {
      setDemoLeadsLoading(false);
    }
  };

  const loadOverview = async () => {
    await loadRuntimeHealth();
    if (!isConfigured || !authAccessToken || !isSuperAdmin) {
      if (useDemoMode) {
        setModulePrices(defaultModulePrices());
        setOverview(buildDemoCentralOverview());
      } else {
        setOverview(null);
      }
      return;
    }

    setIsLoading(true);
    setErrorMsg(null);
    try {
      const [ovRes, healthRes, pricesRes] = await Promise.all([
        fetch('/api/central/overview', {
          headers: { Authorization: `Bearer ${authAccessToken}` },
        }),
        fetch('/api/central/system-health', {
          headers: { Authorization: `Bearer ${authAccessToken}` },
        }),
        fetch('/api/central/module-prices', {
          headers: { Authorization: `Bearer ${authAccessToken}` },
        }),
      ]);
      const data = await ovRes.json().catch(() => ({}));
      if (!ovRes.ok) {
        throw new Error(data?.error || 'Não foi possível carregar os dados do painel central.');
      }
      setOverview(data);
      if (data?.companies?.length && !payCompanyId) {
        setPayCompanyId(data.companies[0].id);
      }
      if (healthRes.ok) {
        setSystemHealth(await healthRes.json());
      }
      if (pricesRes.ok) {
        const pricesData = await pricesRes.json().catch(() => ({}));
        if (Array.isArray(pricesData?.prices)) {
          setModulePrices(pricesData.prices as ModulePrice[]);
          setPriceDrafts({});
        }
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Erro ao carregar a Plataforma.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadOverview();
    loadDemoLeads();
  }, [isConfigured, authAccessToken, isSuperAdmin, useDemoMode]);

  // Limpar o card "Empresa criada" ao trocar de aba
  useEffect(() => {
    setCreatedAdminAccess(null);
  }, [subTab]);

  const handleInspectCompany = async (company: CentralCompanySummary) => {
    if (overview?.isDemonstrationData) {
      setSelectedDetail({
        company,
        membersCount: company.totalMembers,
        paymentRecords: [
          {
            id: 'demo-pay-1',
            company_id: company.id,
            reference_month: new Date().toISOString().slice(0, 7),
            amount_brl: company.plan_tier === 'pro' ? 497 : 197,
            status: 'paid',
            payment_method_note: 'PIX manual (Demonstração)',
            paid_at: new Date().toISOString(),
            notes: 'Registro ilustrativo de demonstração',
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          },
        ],
        supportRequests: overview.supportRequests.filter((r) => r.company_id === company.id),
        recentLogs: [],
      });
      return;
    }

    if (!authAccessToken) return;
    setLoadingDetail(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/central/companies/${company.id}/monitoring`, {
        headers: { Authorization: `Bearer ${authAccessToken}` },
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.error || 'Falha ao carregar detalhes da empresa.');
      setSelectedDetail(json);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Erro ao inspecionar empresa.');
    } finally {
      setLoadingDetail(false);
    }
  };

  const handleCreateCompany = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authAccessToken || isSaving) return;
    setIsSaving(true);
    setErrorMsg(null);

    // Validar módulos: não permitir lista vazia
    if (newEnabledModules.length === 0) {
      setErrorMsg('Deixe ao menos um módulo ligado.');
      setIsSaving(false);
      return;
    }

    // Determinar enabled_modules: null se for igual ao padrão do setor, senão a lista
    const defaultModules = verticals[newVertical].modulos;
    const isDefaultModules =
      newEnabledModules.length === defaultModules.length &&
      defaultModules.every((m) => newEnabledModules.includes(m));
    const enabled_modules = isDefaultModules ? null : newEnabledModules;

    try {
      const res = await fetch('/api/central/companies', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authAccessToken}`,
        },
        body: JSON.stringify({
          name: newName,
          vertical: newVertical,
          plan_tier: newPlan,
          enabled_modules,
          admin_email: newAdminEmail,
          admin_name: newAdminName || undefined,
          slug: newSlug || undefined,
          presetId: newPresetId,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || 'Erro ao criar empresa.');

      // Guardar lead para marcar como convertido ANTES de limpar o estado
      const leadToMark = newFromLead;

      // Limpar campos do formulário
      setNewName('');
      setNewSlug('');
      setNewVertical('odontologia');
      setNewEnabledModules(verticals.odontologia.modulos);
      setNewPlan('starter');
      setNewPresetId(NICHE_PRESETS[0]?.id || '');
      setNewAdminEmail('');
      setNewAdminName('');
      setShowCreateForm(false);

      // Guardar acesso do admin criado (senha provisória só aparece aqui)
      setCreatedAdminAccess({
        companyName: data.company.name,
        email: data.admin.email,
        password: data.provisionalPassword,
      });

      // Se veio de um interessado, tentar marcar como Convertido (won)
      if (leadToMark) {
        setNewFromLead(null);
        try {
          const patchRes = await fetch(`/api/platform/demo-leads/${leadToMark.id}`, {
            method: 'PATCH',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${authAccessToken}`,
            },
            body: JSON.stringify({ status: 'won' }),
          });
          if (patchRes.ok) {
            setDemoLeads((prev) => prev.map((l) => (l.id === leadToMark.id ? { ...l, status: 'won' } : l)));
            setStatusNotice('Interessado marcado como Convertido.');
          } else {
            setErrorMsg('A empresa foi criada, mas não foi possível marcar o interessado como Convertido. Mude o status na aba Interessados.');
          }
        } catch {
          setErrorMsg('A empresa foi criada, mas não foi possível marcar o interessado como Convertido. Mude o status na aba Interessados.');
        }
      }

      await loadOverview();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Falha ao cadastrar empresa.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleStatus = async (company: CentralCompanySummary) => {
    if (overview?.isDemonstrationData) {
      setStatusNotice('Modo Demonstração é apenas visualização local; alterações reais exigem PostgreSQL/Supabase configurado.');
      return;
    }
    if (!authAccessToken) return;
    const nextStatus = company.status === 'active' ? 'suspended' : 'active';
    setErrorMsg(null);

    try {
      const res = await fetch(`/api/central/companies/${company.id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authAccessToken}`,
        },
        body: JSON.stringify({ status: nextStatus }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || 'Falha ao atualizar status da empresa.');
      setStatusNotice(
        nextStatus === 'suspended'
          ? `Empresa "${company.name}" suspensa com sucesso (demais empresas não foram afetadas).`
          : `Empresa "${company.name}" reativada.`
      );
      await loadOverview();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Erro ao alterar status da empresa.');
    }
  };

  const handleResetAdminPassword = async (company: CentralCompanySummary) => {
    if (overview?.isDemonstrationData) {
      setStatusNotice('Modo Demonstração é apenas visualização local; alterações reais exigem PostgreSQL/Supabase configurado.');
      return;
    }
    if (!authAccessToken || resettingPasswordFor) return;

    const confirmed = window.confirm(
      `Redefinir a senha do administrador de "${company.name}"? A senha atual deixará de funcionar.`
    );
    if (!confirmed) return;

    setErrorMsg(null);
    setResettingPasswordFor(company.id);

    try {
      const res = await fetch(`/api/central/companies/${company.id}/reset-admin-password`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authAccessToken}`,
        },
        body: '{}',
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || 'Falha ao redefinir a senha.');

      setCreatedAdminAccess({
        companyName: company.name,
        email: data.admin.email,
        password: data.provisionalPassword,
        kind: 'reset',
      });
    } catch (err: any) {
      setErrorMsg(err?.message || 'Erro ao redefinir a senha.');
    } finally {
      setResettingPasswordFor(null);
    }
  };

  // Demo leads handlers
  const handleUpdateDemoLeadStatus = async (leadId: string, newStatus: string) => {
    if (!authAccessToken || !isSuperAdmin) return;
    setDemoLeadsUpdating(leadId);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/platform/demo-leads/${leadId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authAccessToken}`,
        },
        body: JSON.stringify({ status: newStatus }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || 'Erro ao atualizar status.');
      setStatusNotice(`Status do lead atualizado para ${newStatus}.`);
      // Update local state
      setDemoLeads(prev => prev.map(l => l.id === leadId ? { ...l, status: newStatus } : l));
    } catch (err: any) {
      setErrorMsg(err?.message || 'Erro ao atualizar lead.');
    } finally {
      setDemoLeadsUpdating(null);
    }
  };

  const handleOpenWhatsApp = (whatsapp: string) => {
    // Abre WhatsApp em nova aba SÓ ao clicar (nunca automático)
    const digits = whatsapp.replace(/\D/g, '');
    window.open(`https://wa.me/55${digits}`, '_blank', 'noopener,noreferrer');
  };

  const handleCreateCompanyFromLead = (lead: {
    id: string;
    created_at: string;
    name: string;
    whatsapp: string;
    sector: string;
    team_size: string | null;
    recommended_modules: string[];
    message: string | null;
    consent: boolean;
    status: string;
    source: string;
  }) => {
    const f = leadToCompanyForm(lead);
    setErrorMsg(null);
    setNewName('');
    setNewSlug('');
    setNewVertical(f.vertical);
    setNewEnabledModules(f.modules);
    setNewPlan('starter');
    setNewPresetId(NICHE_PRESETS[0]?.id || '');
    setNewAdminEmail('');
    setNewAdminName(f.adminName);
    setNewFromLead({ id: lead.id, name: lead.name });
    setCreatedAdminAccess(null);
    setSubTab('companies');
    setShowCreateForm(true);
    setStatusNotice('Dados de ' + lead.name + ' preenchidos. Digite o nome da empresa e o e-mail do administrador (o interessado não informou e-mail) e clique em Cadastrar.');
  };

  const startEdit = (company: CentralCompanySummary) => {
    setEditingCompany(company);
    setEditName(company.name);
    setEditNiche(company.niche);
    setEditPlan(company.plan_tier);
    setEditOnboarding(company.onboarding_status);
    setEditSubscription(company.subscription_status);
    setEditReqLimit(company.monthly_ai_requests_limit);
    setEditTokLimit(company.monthly_tokens_limit);
    const custom = Array.isArray(company.enabled_modules)
      ? MODULOS_DISPONIVEIS.filter((m) => company.enabled_modules!.includes(m))
      : [];
    setEditModules(custom.length > 0 ? custom : null);
  };

  const toggleEditModule = (modulo: ModuloVertical, defaults: ModuloVertical[]) => {
    const current = editModules ?? defaults;
    const next = current.includes(modulo)
      ? current.filter((m) => m !== modulo)
      : MODULOS_DISPONIVEIS.filter((m) => m === modulo || current.includes(m));
    if (next.length === 0) return; // sempre fica ao menos um módulo ligado
    const sameAsDefault = next.length === defaults.length && defaults.every((m) => next.includes(m));
    setEditModules(sameAsDefault ? null : next);
  };

  const handleSaveModulePrice = async (
    moduleKey: ModuloVertical,
    fields: { is_extra?: boolean; monthly_price_brl?: number }
  ) => {
    if (overview?.isDemonstrationData) {
      setStatusNotice('Edição simulada no Modo Demonstração (não gravada em banco).');
      return;
    }
    if (!authAccessToken || savingPriceKey) return;
    setSavingPriceKey(moduleKey);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/central/module-prices/${moduleKey}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authAccessToken}`,
        },
        body: JSON.stringify(fields),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || 'Erro ao salvar o preço do módulo.');
      const saved = data.price as ModulePrice;
      setModulePrices((prev) => prev.map((row) => (row.module_key === saved.module_key ? saved : row)));
      setPriceDrafts((prev) => {
        const next = { ...prev };
        delete next[moduleKey];
        return next;
      });
      setStatusNotice(`${ROTULOS_DOS_MODULOS[moduleKey]}: valor e cobrança à parte atualizados.`);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Erro ao salvar o preço do módulo.');
    } finally {
      setSavingPriceKey(null);
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (overview?.isDemonstrationData) {
      setEditingCompany(null);
      setStatusNotice('Edição simulada no Modo Demonstração (não gravada em banco).');
      return;
    }
    if (!authAccessToken || !editingCompany || isSaving) return;
    setIsSaving(true);
    setErrorMsg(null);

    try {
      const res = await fetch(`/api/central/companies/${editingCompany.id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authAccessToken}`,
        },
        body: JSON.stringify({
          name: editName,
          niche: editNiche,
          plan_tier: editPlan,
          onboarding_status: editOnboarding,
          subscription_status: editSubscription,
          monthly_ai_requests_limit: Number(editReqLimit),
          monthly_tokens_limit: Number(editTokLimit),
          enabled_modules: editModules,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || 'Erro ao salvar alterações da empresa.');
      setEditingCompany(null);
      setStatusNotice('Configurações e limites da empresa atualizados.');
      await loadOverview();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Erro ao editar empresa.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleRecordManualPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (overview?.isDemonstrationData || !authAccessToken || !payCompanyId) {
      setStatusNotice('Pagamentos manuais reais são gravados após configurar o Supabase PostgreSQL.');
      return;
    }
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/central/companies/${payCompanyId}/payments`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authAccessToken}`,
        },
        body: JSON.stringify({
          reference_month: payMonth,
          amount_brl: Number(payAmount),
          status: payStatus,
          payment_method_note: payMethodNote,
          notes: payNotes,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || 'Falha ao registrar pagamento manual.');
      setPayNotes('');
      setStatusNotice('Registro administrativo de pagamento salvo.');
      await loadOverview();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Erro ao registrar pagamento manual.');
    }
  };

  const handleReplySupport = async (requestId: string) => {
    if (overview?.isDemonstrationData || !authAccessToken) {
      setReplyTargetId(null);
      setStatusNotice('Resposta simulada no Modo Demonstração.');
      return;
    }
    try {
      const res = await fetch(`/api/central/support-requests/${requestId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authAccessToken}`,
        },
        body: JSON.stringify({
          status: replyStatus,
          admin_response: replyText,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || 'Erro ao responder chamado.');
      setReplyTargetId(null);
      setReplyText('');
      setStatusNotice('Chamado atualizado com sucesso.');
      await loadOverview();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Falha ao atualizar chamado.');
    }
  };

  const canRenderFullCentral = (isConfigured && isSuperAdmin) || useDemoMode;
  const totals = overview?.totals;

  return (
    <div className="space-y-5">
      {/* Cabeçalho da página */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-[11px] font-medium text-gray-500">Gestão da plataforma</p>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-display text-[30px] font-semibold tracking-tight text-gray-900">Plataforma</h2>
            {overview?.isDemonstrationData && (
              <Badge tone="warning">DADOS DE DEMONSTRAÇÃO (NÃO PERSISTIDOS)</Badge>
            )}
          </div>
          <p className="mt-1 text-xs text-gray-500">
            {isConfigured && isSuperAdmin
              ? `Administração multiempresa · SuperAdmin: ${sessionProfile?.email}`
              : 'Monitoramento operacional, consumo de IA, planos comerciais, saúde técnica e suporte'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="default"
            onClick={loadOverview}
            disabled={isLoading}
          >
            <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
            <span>Atualizar</span>
          </Button>

          {!isConfigured && (
            <Button
              variant={useDemoMode ? 'default' : 'primary'}
              onClick={() => setUseDemoMode((v) => !v)}
            >
              {useDemoMode ? 'Fechar Demonstração' : 'Ver demonstração da Plataforma'}
            </Button>
          )}

          {isConfigured && isSuperAdmin && (
            <Button
              variant="primary"
              onClick={() => setShowCreateForm((v) => !v)}
            >
              <Plus className="h-4 w-4" />
              <span>Nova Empresa</span>
            </Button>
          )}
        </div>
      </div>

      {/* Abas */}
      <div className="overflow-x-auto [&_[role=tablist]]:shrink-0 [&_[role=tab]]:whitespace-nowrap">
        <Tabs
          ariaLabel="Seções da Plataforma"
          activeId={subTab}
          onChange={(id) => setSubTab(id as CentralSubTab)}
          items={[
            { id: 'companies', label: 'Empresas' },
            { id: 'monitoring', label: 'Monitoramento' },
            { id: 'commercial', label: 'Planos e pagamentos' },
            { id: 'health', label: 'Saúde do sistema' },
            { id: 'support', label: 'Suporte' },
            { id: 'demo_leads', label: 'Interessados da demonstração' },
          ]}
        />
      </div>

      {errorMsg && (
        <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
          {errorMsg}
        </div>
      )}
      {statusNotice && (
        <div className="flex items-center justify-between gap-2 rounded-2xl border border-indigo-200 bg-indigo-50 px-4 py-3 text-xs font-medium text-indigo-800">
          <span>{statusNotice}</span>
          <button type="button" onClick={() => setStatusNotice(null)} className="cursor-pointer text-indigo-600 hover:underline">
            Fechar
          </button>
        </div>
      )}

    {/* Create Company Form */}
    {showCreateForm && isConfigured && isSuperAdmin && (
      <div className="rounded-3xl border border-gray-200 bg-white p-6 shadow-sm">
        <h3 className="font-display text-lg font-bold text-gray-900">Nova empresa</h3>
        <p className="mb-4 text-xs text-gray-500">Cadastre uma empresa cliente com o modelo base e o plano.</p>
        {newFromLead && (
          <div className="mb-4 flex items-center gap-2">
            <Badge tone="brand">Interessado da demonstração</Badge>
            <span className="text-xs text-gray-600">Criando a partir de: {newFromLead.name}.</span>
          </div>
        )}
        <form
          onSubmit={handleCreateCompany}
          className="grid grid-cols-1 md:grid-cols-2 gap-4"
        >
          <div className="md:col-span-2">
            <Input
              label="Nome da empresa"
              required
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Ex: Clínica Sorriso Real"
            />
          </div>
          <div className="md:col-span-2">
            <Select
              label="Setor"
              value={newVertical}
              onChange={(e) => {
                const v = e.target.value as VerticalKey;
                setNewVertical(v);
                setNewEnabledModules(verticals[v].modulos);
              }}
              options={verticalList.map((v) => ({ value: v.id, label: v.nome }))}
            />
          </div>
          <div>
            <Select
              label="Plano"
              value={newPlan}
              onChange={(e) => setNewPlan(e.target.value as 'starter' | 'pro' | 'enterprise')}
              options={[
                { value: 'starter', label: 'Starter' },
                { value: 'pro', label: 'Pro' },
                { value: 'enterprise', label: 'Enterprise' },
              ]}
            />
          </div>
          <div className="md:col-span-2">
            <label className="mb-1.5 block text-xs font-semibold text-gray-700">Módulos ligados</label>
            <div className="flex flex-wrap gap-2 mb-2">
              {MODULOS_DISPONIVEIS.map((mod) => (
                <label key={mod} className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={newEnabledModules.includes(mod)}
                    onChange={(e) => {
                      const next = e.target.checked
                        ? [...newEnabledModules, mod]
                        : newEnabledModules.filter((m) => m !== mod);
                      if (next.length > 0) setNewEnabledModules(next);
                    }}
                    className="rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
                  />
                  <span className="text-sm text-gray-700">{ROTULOS_DOS_MODULOS[mod]}</span>
                </label>
              ))}
            </div>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setNewEnabledModules(verticals[newVertical].modulos)}
              className="text-xs"
            >
              Usar padrão do setor
            </Button>
            {newEnabledModules.length === 0 && (
              <p className="mt-1 text-xs text-red-600">Deixe ao menos um módulo ligado.</p>
            )}
          </div>
          <div className="md:col-span-2">
            <Input
              label="E-mail do administrador"
              type="email"
              required
              value={newAdminEmail}
              onChange={(e) => setNewAdminEmail(e.target.value)}
              placeholder="admin@empresa.com"
              hint="Este e-mail será o login do cliente."
            />
          </div>
          <div className="md:col-span-2">
            <Input
              label="Nome do administrador (opcional)"
              value={newAdminName}
              onChange={(e) => setNewAdminName(e.target.value)}
              placeholder="Nome do administrador"
            />
          </div>
          <div>
            <Input
              label="Slug (opcional)"
              value={newSlug}
              onChange={(e) => setNewSlug(e.target.value)}
              placeholder="clinica-sorriso-real"
            />
          </div>
          <div>
            <Select
              label="Modelo base do atendente"
              value={newPresetId}
              onChange={(e) => setNewPresetId(e.target.value)}
              options={NICHE_PRESETS.map((p) => ({ value: p.id, label: p.nicho.split('&')[0].trim() }))}
            />
          </div>
          <div className="md:col-span-2 flex gap-2">
            <Button
              type="submit"
              variant="primary"
              isLoading={isSaving}
              disabled={newEnabledModules.length === 0}
              className="flex-1"
            >
              Cadastrar
            </Button>
            <Button
              type="button"
              variant="default"
              onClick={() => setShowCreateForm(false)}
            >
              Cancelar
            </Button>
          </div>
        </form>
      </div>
    )}

    {/* Cartão "Empresa criada" / "Senha redefinida" */}
    {createdAdminAccess && isConfigured && isSuperAdmin && (
      <div className="rounded-3xl border border-emerald-200 bg-emerald-50 p-6 shadow-sm">
        <div className="flex items-center gap-2 mb-4">
          <Badge tone="success">
            {createdAdminAccess.kind === 'reset' ? 'Senha redefinida' : 'Empresa criada'}
          </Badge>
          <span className="font-semibold text-gray-900">{createdAdminAccess.companyName}</span>
        </div>
        <div className="space-y-2 text-sm">
          <div>
            <span className="font-medium text-gray-700">E-mail: </span>
            <span className="font-mono text-gray-900">{createdAdminAccess.email}</span>
          </div>
          <div>
            <span className="font-medium text-gray-700">Senha provisória: </span>
            <span className="font-mono text-gray-900 bg-white px-2 py-1 rounded border">{createdAdminAccess.password}</span>
          </div>
        </div>
        <p className="mt-3 text-xs text-amber-700">
          {createdAdminAccess.kind === 'reset'
            ? 'Esta senha aparece só agora. Envie ao cliente por um canal seguro. Ela substitui a senha anterior do administrador.'
            : 'Esta senha aparece só agora. Envie ao cliente por um canal seguro. Ela é a senha provisória do administrador.'}
        </p>
        <div className="mt-4 flex gap-2">
          <Button
            variant="default"
            size="sm"
            onClick={() => {
              navigator.clipboard.writeText(`E-mail: ${createdAdminAccess.email}\nSenha: ${createdAdminAccess.password}`);
              setStatusNotice('Acesso copiado para a área de transferência.');
            }}
          >
            Copiar acesso
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={() => setCreatedAdminAccess(null)}
          >
            Já anotei
          </Button>
        </div>
      </div>
    )}

      {/* SUBTAB: HEALTH (Always accessible in local dev or SuperAdmin without exposing secrets) */}
      {subTab === 'health' && (
        <div className="space-y-4">
          <div className="rounded-3xl border border-gray-200 bg-white p-6 shadow-sm space-y-4">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div>
                <h3 className="font-display text-lg font-bold text-gray-900">
                  Saúde Técnica do Servidor e Serviços
                </h3>
                <p className="text-xs text-gray-500">
                  Telemetria sanitizada em tempo real. Chaves secretas e dados pessoais nunca são exibidos aqui.
                </p>
              </div>
              {systemHealth && (
                <span className="text-xs text-gray-500 font-mono">
                  Uptime: {systemHealth.uptimeSeconds}s
                </span>
              )}
            </div>

            {systemHealth ? (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                  <div className="rounded-2xl border border-gray-200 bg-gray-50/70 p-4">
                    <p className="text-gray-500 font-medium">Servidor e rotas principais</p>
                    <p className="font-bold text-emerald-700 mt-1">Servidor respondendo</p>
                    <ul className="mt-2 space-y-1.5">
                      {ROUTE_ROWS.map((row) => {
                        const info = systemHealth.routeActivity?.[row.key];
                        const meta = ROUTE_STATUS_META[info?.status ?? 'no_recent_use'];
                        return (
                          <li key={row.key} className="flex items-start justify-between gap-2">
                            <span className="text-gray-700">{row.label}</span>
                            <span className="text-right">
                              <span className={`font-semibold ${meta.className}`}>{meta.label}</span>
                              {info && info.requestsLast15Min > 0 && (
                                <span className="block text-[11px] text-gray-500">
                                  {info.requestsLast15Min} pedido(s), {info.failuresLast15Min} com falha
                                </span>
                              )}
                            </span>
                          </li>
                        );
                      })}
                    </ul>
                    <p className="text-[11px] text-gray-500 mt-2">
                      Últimos 15 minutos, medido pelo uso real. Zera quando o servidor reinicia.
                    </p>
                  </div>

                  <div className="rounded-2xl border border-gray-200 bg-gray-50/70 p-4">
                    <p className="text-gray-500 font-medium">Banco de Dados ({systemHealth.database.provider})</p>
                    <p
                      className={`font-bold mt-1 ${
                        systemHealth.database.status === 'connected' ? 'text-emerald-700' : 'text-amber-700'
                      }`}
                    >
                      {systemHealth.database.status === 'connected'
                        ? 'Conectado'
                        : 'Aguardando Configuração Externa'}
                    </p>
                    {systemHealth.database.missingEnvVars.length > 0 && (
                      <p className="text-[11px] text-gray-500 mt-1 font-mono">
                        Faltando: {systemHealth.database.missingEnvVars.join(', ')}
                      </p>
                    )}
                  </div>

                  <div className="rounded-2xl border border-gray-200 bg-gray-50/70 p-4">
                    <p className="text-gray-500 font-medium">Motor Central de IA (Gemini)</p>
                    <p
                      className={`font-bold mt-1 ${
                        systemHealth.ai.status === 'configured' ? 'text-emerald-700' : 'text-red-700'
                      }`}
                    >
                      {systemHealth.ai.status === 'configured' ? 'Configurado no Servidor' : 'Chave Ausente'}
                    </p>
                    <p className="text-[11px] text-gray-500 mt-1">
                      Erros recentes: {systemHealth.ai.recentErrorsCount}
                    </p>
                  </div>

                  <div className="rounded-2xl border border-gray-200 bg-gray-50/70 p-4">
                    <p className="text-gray-500 font-medium">Webhooks & Eventos</p>
                    <p className="font-bold text-gray-900 mt-1">
                      {systemHealth.webhooks.recentErrorsCount} falha(s) de entrega
                    </p>
                    <p className="text-[11px] text-gray-500 mt-1">
                      Erros de servidor: {systemHealth.serverErrors.length}
                    </p>
                  </div>
                </div>

                {/* Recent sanitized events & errors */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-2">
                  <div className="rounded-2xl border border-gray-200 p-4 space-y-2">
                    <h4 className="text-xs font-semibold text-gray-800">
                      Falhas Recentes de IA e Webhooks
                    </h4>
                    {systemHealth.ai.recentErrors.length === 0 &&
                    systemHealth.webhooks.recentErrors.length === 0 ? (
                      <p className="text-xs text-gray-500">Nenhuma falha registrada desde a inicialização do servidor.</p>
                    ) : (
                      <div className="space-y-2 max-h-52 overflow-y-auto text-xs">
                        {systemHealth.ai.recentErrors.map((e, idx) => (
                          <div key={`ai-${idx}`} className="p-2 rounded-xl bg-red-50 border border-red-100 text-red-900">
                            <span className="font-semibold">[IA · {e.reasonCode}]</span> {e.message}
                          </div>
                        ))}
                        {systemHealth.webhooks.recentErrors.map((w, idx) => (
                          <div key={`wh-${idx}`} className="p-2 rounded-xl bg-amber-50 border border-amber-100 text-amber-950">
                            <span className="font-semibold">[Webhook HTTP {w.statusCode} · {w.targetHost}]</span> {w.message}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="rounded-2xl border border-gray-200 p-4 space-y-2">
                    <h4 className="text-xs font-semibold text-gray-800">
                      Eventos Recentes do Servidor (Sanitizados)
                    </h4>
                    {systemHealth.recentEvents.length === 0 ? (
                      <p className="text-xs text-gray-500">Nenhum evento técnico crítico recente.</p>
                    ) : (
                      <div className="space-y-1.5 max-h-52 overflow-y-auto text-xs">
                        {systemHealth.recentEvents.map((ev) => (
                          <div key={ev.id} className="p-2 rounded-xl bg-gray-50 border border-gray-200 flex justify-between gap-2">
                            <span className="text-gray-800">
                              <strong className="uppercase">{ev.source}</strong> ({ev.code}): {ev.message}
                            </span>
                            <span className="text-[10px] text-gray-400 shrink-0">
                              {new Date(ev.timestamp).toLocaleTimeString('pt-BR')}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </>
            ) : (
              <p className="text-xs text-gray-500">Carregando diagnóstico do sistema...</p>
            )}
          </div>
        </div>
      )}

      {/* Gate for other sub-tabs when not SuperAdmin & not Demo Mode */}
      {subTab !== 'health' && !canRenderFullCentral && (
        <div className="rounded-3xl border border-gray-200 bg-white p-6 shadow-sm space-y-4">
          {!isConfigured ? (
            <div className="rounded-2xl border border-amber-200 bg-amber-50/80 p-5 space-y-2">
              <div className="flex items-start gap-3">
                <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                <div className="space-y-2 text-xs text-amber-950">
                  <p className="font-semibold text-sm">
                    Banco de dados e Supabase Auth ainda não configurados neste ambiente
                  </p>
                  <p className="text-amber-900 leading-relaxed">
                    Os dados reais de empresas, planos, pagamentos manuais e telemetria persistida dependem das variáveis{' '}
                    <code className="font-mono">
                      {(authStatus?.missingEnvVars || ['SUPABASE_URL', 'SUPABASE_ANON_KEY', 'SUPABASE_SERVICE_ROLE_KEY']).join(', ')}
                    </code>
                    . Enquanto não estiverem configuradas, você pode consultar a aba <strong>Saúde do sistema</strong> acima ou clicar em{' '}
                    <strong>Ver demonstração da Plataforma</strong> para visualizar a interface com dados explicitamente marcados como demonstração.
                  </p>
                  <div className="flex flex-wrap gap-2 pt-1">
                    <Button
                      variant="primary"
                      onClick={() => setUseDemoMode(true)}
                    >
                      Ver demonstração da Plataforma
                    </Button>
                    <Button
                      variant="default"
                      onClick={onGoToLogin}
                    >
                      Ver Configuração de Acesso
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          ) : !sessionProfile ? (
            <div className="rounded-2xl border border-gray-200 bg-gray-50 p-6 text-center space-y-3">
              <p className="text-sm font-semibold text-gray-900">
                Faça login como SuperAdmin Nech Flow para acessar a gestão central
              </p>
              <Button
              variant="primary"
              onClick={onGoToLogin}
            >
              Ir para Tela de Login
            </Button>
            </div>
          ) : (
            <div className="rounded-2xl border border-red-200 bg-red-50/80 p-5 flex items-start gap-3">
              <ShieldAlert className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
              <div className="text-xs text-red-900 space-y-1">
                <p className="font-semibold text-sm">Acesso restrito ao SuperAdmin Nech Flow</p>
                <p>
                  Sua conta ({sessionProfile.email}) não possui papel global <code className="font-mono">superadmin_nech</code>.
                </p>
              </div>
            </div>
          )}

          {subTab === 'support' && sandboxSupport.length > 0 && (
            <div className="border-t border-gray-200 pt-4 space-y-2">
              <h4 className="text-xs font-semibold text-gray-700">
                Chamados enviados no Sandbox Local nesta sessão ({sandboxSupport.length})
              </h4>
              <div className="space-y-2">
                {sandboxSupport.map((s) => (
                  <div key={s.id} className="rounded-2xl border border-gray-200 bg-gray-50 p-3 text-xs">
                    <div className="font-semibold text-gray-900">{s.subject} ({s.category})</div>
                    <p className="text-gray-600 mt-0.5">{s.message}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* SUBTAB: COMPANIES & OVERVIEW */}
      {subTab === 'companies' && canRenderFullCentral && (
        <>
          {totals && (
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              <StatCard
                label="Empresas cadastradas"
                value={totals.companiesTotal}
                note={`${totals.companiesActive} ativas · ${totals.companiesSuspended} suspensas`}
                icon={<Building2 className="h-4 w-4" />}
                tone="brand"
              />
              <StatCard
                label="Atendentes configurados"
                value={totals.agentsActive}
                note={`${totals.aiRequestsTotal} reqs de IA no mês`}
                icon={<Bot className="h-4 w-4" />}
                tone="success"
              />
              <StatCard
                label="Leads e qualificação"
                value={totals.totalLeads}
                note={`${totals.qualifiedLeads} qualificados`}
                icon={<Users className="h-4 w-4" />}
                tone="warning"
              />
              <StatCard
                label="Conversas e transbordos"
                value={totals.totalConversations}
                note={`${totals.pendingHandovers} aguardando humano`}
                icon={<MessageSquare className="h-4 w-4" />}
                tone="info"
              />
            </div>
          )}

          <div className="overflow-hidden rounded-3xl border border-gray-200 bg-white shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-100 px-6 py-5">
              <h3 className="font-display text-lg font-bold text-gray-900">
                Empresas Clientes, Limites e Status
              </h3>
              <span className="text-xs text-gray-500">
                {overview?.companies.length || 0} registro(s)
              </span>
            </div>

            {!overview || overview.companies.length === 0 ? (
              <div className="p-8 text-center text-xs text-gray-500">
                Nenhuma empresa cadastrada ainda no banco. Clique em "Nova Empresa" para cadastrar a primeira.
              </div>
            ) : (
              <div className="divide-y divide-gray-100">
                {overview.companies.map((company) => {
                  const isEditing = editingCompany?.id === company.id;
                  return (
                    <div key={company.id} className="p-5 space-y-3">
                      {isEditing ? (
                        <form onSubmit={handleSaveEdit} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
                          <div>
                            <label className="block text-[11px] font-semibold text-gray-600 mb-1">Nome</label>
                            <input
                              type="text"
                              required
                              value={editName}
                              onChange={(e) => setEditName(e.target.value)}
                              className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-semibold text-gray-600 mb-1">Nicho</label>
                            <input
                              type="text"
                              required
                              value={editNiche}
                              onChange={(e) => setEditNiche(e.target.value)}
                              className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-semibold text-gray-600 mb-1">Plano</label>
                            <select
                              value={editPlan}
                              onChange={(e) => setEditPlan(e.target.value as any)}
                              className="w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                            >
                              <option value="starter">Starter</option>
                              <option value="pro">Pro</option>
                              <option value="enterprise">Enterprise</option>
                            </select>
                          </div>
                          <div>
                            <label className="block text-[11px] font-semibold text-gray-600 mb-1">Onboarding</label>
                            <select
                              value={editOnboarding}
                              onChange={(e) => setEditOnboarding(e.target.value as OnboardingStatus)}
                              className="w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                            >
                              <option value="setup_pending">Setup Pendente</option>
                              <option value="configuring">Em Configuração</option>
                              <option value="live">Em Operação</option>
                              <option value="paused">Pausado</option>
                            </select>
                          </div>
                          <div>
                            <label className="block text-[11px] font-semibold text-gray-600 mb-1">Status Comercial</label>
                            <select
                              value={editSubscription}
                              onChange={(e) => setEditSubscription(e.target.value as SubscriptionStatus)}
                              className="w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                            >
                              <option value="trial">Trial (Teste)</option>
                              <option value="active">Ativo</option>
                              <option value="past_due">Pendência Manual</option>
                              <option value="suspended">Suspenso</option>
                              <option value="cancelled">Cancelado</option>
                            </select>
                          </div>
                          <div>
                            <label className="block text-[11px] font-semibold text-gray-600 mb-1">Limite Req. IA/mês</label>
                            <input
                              type="number"
                              min={50}
                              value={editReqLimit}
                              onChange={(e) => setEditReqLimit(Number(e.target.value))}
                              className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-semibold text-gray-600 mb-1">Limite Tokens/mês</label>
                            <input
                              type="number"
                              min={10000}
                              step={10000}
                              value={editTokLimit}
                              onChange={(e) => setEditTokLimit(Number(e.target.value))}
                              className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                            />
                          </div>
                          {(() => {
                            const setorKey = isVerticalKey(company.vertical) ? company.vertical : 'servicos';
                            const setor = verticals[setorKey];
                            const padrao = setor.modulos;
                            const ligados = editModules ?? modulosEfetivos(setor, null);
                            return (
                              <div className="sm:col-span-2 lg:col-span-4 space-y-2 rounded-xl border border-gray-200 bg-gray-50 p-3">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <div>
                                    <p className="text-[11px] font-semibold text-gray-600">Módulos da empresa</p>
                                    <p className="text-[11px] text-gray-500">
                                      Setor: {setor.nome}.{' '}
                                      {editModules === null
                                        ? 'Usando os módulos padrão do setor.'
                                        : 'Módulos personalizados para esta empresa.'}
                                    </p>
                                  </div>
                                  <button
                                    type="button"
                                    disabled={editModules === null}
                                    onClick={() => setEditModules(null)}
                                    className="cursor-pointer rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-[11px] font-semibold text-gray-700 hover:bg-gray-50 disabled:cursor-default disabled:opacity-50"
                                  >
                                    Usar padrão do setor
                                  </button>
                                </div>
                                <div className="flex flex-wrap gap-x-4 gap-y-2">
                                  {MODULOS_DISPONIVEIS.map((modulo) => (
                                    <label key={modulo} className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-gray-800">
                                      <input
                                        type="checkbox"
                                        checked={ligados.includes(modulo)}
                                        onChange={() => toggleEditModule(modulo, padrao)}
                                      />
                                      {ROTULOS_DOS_MODULOS[modulo]}
                                      {modulePrices.find((p) => p.module_key === modulo)?.is_extra && (
                                        <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
                                          extra
                                        </span>
                                      )}
                                    </label>
                                  ))}
                                </div>
                                {(() => {
                                  const planPrice =
                                    overview?.plans.find((p) => p.id === editPlan)?.monthly_price_brl ?? 0;
                                  const estimate = estimateCompanyMonthly(planPrice, ligados, modulePrices);
                                  return (
                                    <p className="border-t border-gray-200 pt-2 text-[11px] text-gray-700">
                                      Total mensal de referência: plano {PLAN_LABELS[editPlan] ?? editPlan}{' '}
                                      {formatBRL(estimate.planPrice)}
                                      {estimate.extras.map((extra) => (
                                        <span key={extra.module_key}>
                                          {' '}+ {ROTULOS_DOS_MODULOS[extra.module_key]} {formatBRL(extra.monthly_price_brl)}
                                        </span>
                                      ))}
                                      {' '}= <strong>{formatBRL(estimate.total)}</strong>
                                      <span className="text-gray-500"> (sem cobrança automática)</span>
                                    </p>
                                  );
                                })()}
                              </div>
                            );
                          })()}
                          <div className="flex items-center gap-2">
                            <Button
                              type="submit"
                              variant="primary"
                              size="sm"
                              disabled={isSaving}
                            >
                              <Check className="w-3.5 h-3.5" /> Salvar
                            </Button>
                            <Button
                              type="button"
                              variant="default"
                              size="sm"
                              onClick={() => setEditingCompany(null)}
                            >
                              <X className="w-3.5 h-3.5" /> Cancelar
                            </Button>
                          </div>
                        </form>
                      ) : (
                        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                          <div className="space-y-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <h4 className="text-sm font-semibold text-gray-900">{company.name}</h4>
                              <span className="text-xs text-gray-500 font-mono">/{company.slug}</span>
                              {company.usage.alertLevel !== 'ok' && (
                                <Badge
                                  tone={company.usage.alertLevel === 'limit_reached' ? 'danger' : 'warning'}
                                  className="text-[11px]"
                                >
                                  {company.usage.alertLevel === 'limit_reached'
                                    ? 'Limite IA Atingido'
                                    : 'Consumo IA >= 80%'}
                                </Badge>
                              )}
                            </div>
                            <p className="text-xs text-gray-600">
                              {company.niche} · Plano {PLAN_LABELS[company.plan_tier] ?? company.plan_tier} · Comercial: {SUBSCRIPTION_LABELS[company.subscription_status] ?? company.subscription_status} ·{' '}
                              <span className={company.status === 'active' ? 'text-emerald-700 font-semibold' : 'text-red-600 font-semibold'}>
                                {company.status === 'active' ? 'Empresa Ativa' : 'Empresa Suspensa'}
                              </span>
                            </p>
                            <p className="text-xs text-gray-500">
                              Atendente: {company.agentName} ({company.agentActive ? 'Ativo' : 'Pausado'} · {company.aiModel}) ·{' '}
                              {company.usage.requestsTotal}/{company.usage.requestsLimit} reqs IA ·{' '}
                              {company.totalLeads} leads · {company.totalConversations} conversas
                            </p>
                          </div>

                          <div className="flex items-center gap-2 flex-wrap shrink-0">
                            <Button
                              variant="default"
                              size="sm"
                              onClick={() => handleInspectCompany(company)}
                            >
                              <Eye className="w-3.5 h-3.5" />
                              <span>Detalhes</span>
                            </Button>
                            {!overview.isDemonstrationData && (
                              <Button
                                variant="primary"
                                size="sm"
                                onClick={() => onOpenCompanyWorkspace(company.id)}
                              >
                                <ExternalLink className="w-3.5 h-3.5" />
                                <span>Abrir Espaço</span>
                              </Button>
                            )}
                            <Button
                              variant="default"
                              size="sm"
                              onClick={() => startEdit(company)}
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                              <span>Editar</span>
                            </Button>
                            {isSuperAdmin && (
                              <Button
                                variant="default"
                                size="sm"
                                onClick={() => handleResetAdminPassword(company)}
                                disabled={resettingPasswordFor === company.id}
                              >
                                <Lock className="w-3.5 h-3.5" />
                                <span>{resettingPasswordFor === company.id ? 'Redefinindo...' : 'Redefinir senha'}</span>
                              </Button>
                            )}
                            <Button
                              variant={company.status === 'active' ? 'danger' : 'default'}
                              size="sm"
                              onClick={() => handleToggleStatus(company)}
                            >
                              <Power className="w-3.5 h-3.5" />
                              <span>{company.status === 'active' ? 'Suspender' : 'Ativar'}</span>
                            </Button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Individual Company Deep Inspection */}
          {(loadingDetail || selectedDetail) && (
            <div className="rounded-3xl border border-indigo-200 bg-white p-6 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-lg font-bold text-gray-900">
                  {loadingDetail
                    ? 'Carregando monitoramento individual...'
                    : `Inspeção Individual: ${selectedDetail?.company.name}`}
                </h3>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setSelectedDetail(null)}
                >
                  Fechar
                </Button>
              </div>
              {selectedDetail && (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                  <div className="rounded-2xl border border-gray-200 p-4 space-y-1">
                    <p className="font-semibold text-gray-800">Métricas de Atendimento</p>
                    <p>Mensagens recebidas: {selectedDetail.company.metrics.messagesReceived}</p>
                    <p>Respostas da IA: {selectedDetail.company.metrics.aiReplies}</p>
                    <p>Conversas iniciadas: {selectedDetail.company.metrics.conversationsStarted}</p>
                    <p>Conversas concluídas: {selectedDetail.company.metrics.conversationsResolved}</p>
                    <p>Leads qualificados: {selectedDetail.company.metrics.qualifiedLeads}</p>
                    <p>Transbordos humanos: {selectedDetail.company.metrics.humanHandovers}</p>
                    <p>Falhas: {selectedDetail.company.metrics.attendanceErrors}</p>
                  </div>
                  <div className="rounded-2xl border border-gray-200 p-4 space-y-1">
                    <p className="font-semibold text-gray-800">Consumo & Limites IA</p>
                    <p>
                      Requisições: {selectedDetail.company.usage.requestsTotal} /{' '}
                      {selectedDetail.company.usage.requestsLimit} ({selectedDetail.company.usage.requestsPct}%)
                    </p>
                    <p>
                      Tokens totais: {selectedDetail.company.usage.totalTokens.toLocaleString('pt-BR')} /{' '}
                      {selectedDetail.company.usage.tokensLimit.toLocaleString('pt-BR')}
                    </p>
                    <p>Medidos pela API: {selectedDetail.company.usage.measuredTokens.toLocaleString('pt-BR')}</p>
                    <p>Estimados: {selectedDetail.company.usage.estimatedTokens.toLocaleString('pt-BR')}</p>
                    <p>Custo estimado ref.: US$ {selectedDetail.company.usage.estimatedCostUsd.toFixed(4)}</p>
                  </div>
                  <div className="rounded-2xl border border-gray-200 p-4 space-y-1">
                    <p className="font-semibold text-gray-800">Equipe, Pagamentos & Chamados</p>
                    <p>Membros ativos: {selectedDetail.membersCount}</p>
                    <p>Pagamentos manuais registrados: {selectedDetail.paymentRecords.length}</p>
                    <p>Chamados de suporte: {selectedDetail.supportRequests.length}</p>
                    <p>Status comercial: {SUBSCRIPTION_LABELS[selectedDetail.company.subscription_status] ?? selectedDetail.company.subscription_status}</p>
                  </div>
                </div>
              )}
            </div>
          )}
        </>
      )}

      {/* SUBTAB: MONITORING & AI CONSUMPTION */}
      {subTab === 'monitoring' && canRenderFullCentral && overview && (
        <div className="space-y-5">
          <div className="rounded-3xl border border-gray-200 bg-white p-6 shadow-sm space-y-4">
            <div>
              <h3 className="font-display text-lg font-bold text-gray-900">
                Monitoramento de Atendentes e Consumo de IA por Empresa
              </h3>
              <p className="text-xs text-gray-500">
                Tokens com origem na API Gemini são contabilizados em "Medidos"; ausência de metadados usa estimativa explícita.
              </p>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-gray-50 text-xs font-semibold uppercase tracking-wide text-gray-500">
                    <th className="rounded-l-xl py-2.5 pl-3 pr-3 font-semibold">Empresa</th>
                    <th className="px-3 py-2.5 font-semibold">Msgs / IA</th>
                    <th className="px-3 py-2.5 font-semibold">Conv. Ini/Conc</th>
                    <th className="px-3 py-2.5 font-semibold">Leads Qual.</th>
                    <th className="px-3 py-2.5 font-semibold">Transb. / Erros</th>
                    <th className="px-3 py-2.5 font-semibold">Req. IA / Limite</th>
                    <th className="px-3 py-2.5 font-semibold">Tokens (Medido / Est.)</th>
                    <th className="rounded-r-xl py-2.5 pl-3 pr-3 font-semibold">Custo Ref. (USD)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {overview.companies.map((c) => (
                    <tr key={c.id} className="hover:bg-gray-50/70">
                      <td className="py-3.5 pl-3 pr-3 font-semibold text-gray-900">{c.name}</td>
                      <td className="px-3 py-3.5 align-top tabular-nums">
                        {c.metrics.messagesReceived} / {c.metrics.aiReplies}
                      </td>
                      <td className="px-3 py-3.5 align-top tabular-nums">
                        {c.metrics.conversationsStarted} / {c.metrics.conversationsResolved}
                      </td>
                      <td className="px-3 py-3.5 align-top tabular-nums">{c.metrics.qualifiedLeads}</td>
                      <td className="px-3 py-3.5 align-top tabular-nums">
                        {c.metrics.humanHandovers} /{' '}
                        <span className={c.metrics.attendanceErrors > 0 ? 'text-red-600 font-semibold' : ''}>
                          {c.metrics.attendanceErrors}
                        </span>
                      </td>
                      <td className="px-3 py-3.5 align-top tabular-nums">
                        <span
                          className={`font-semibold ${
                            c.usage.alertLevel === 'limit_reached'
                              ? 'text-red-700'
                              : c.usage.alertLevel === 'approaching'
                              ? 'text-amber-700'
                              : 'text-gray-900'
                          }`}
                        >
                          {c.usage.requestsTotal} / {c.usage.requestsLimit} ({c.usage.requestsPct}%)
                        </span>
                        <div className="mt-1.5 h-1.5 w-28 overflow-hidden rounded-full bg-gray-100" aria-hidden="true">
                          <div
                            className={`h-full rounded-full ${
                              c.usage.alertLevel === 'limit_reached'
                                ? 'bg-red-500'
                                : c.usage.alertLevel === 'approaching'
                                ? 'bg-amber-500'
                                : 'bg-indigo-600'
                            }`}
                            style={{ width: `${Math.min(100, Math.max(0, c.usage.requestsPct))}%` }}
                          />
                        </div>
                      </td>
                      <td className="px-3 py-3.5 align-top tabular-nums">
                        {c.usage.measuredTokens.toLocaleString('pt-BR')} /{' '}
                        {c.usage.estimatedTokens.toLocaleString('pt-BR')}
                      </td>
                      <td className="px-3 py-3.5 align-top font-mono tabular-nums">
                        US$ {c.usage.estimatedCostUsd.toFixed(4)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* SUBTAB: COMMERCIAL PLANS & MANUAL PAYMENTS */}
      {subTab === 'commercial' && canRenderFullCentral && overview && (
        <div className="space-y-5">
          <div className="rounded-3xl border border-gray-200 bg-white p-6 shadow-sm space-y-4">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div>
                <h3 className="font-display text-lg font-bold text-gray-900">Planos Comerciais Nech Flow</h3>
                <p className="text-xs text-gray-500">
                  Catálogo de limites e valores de referência (sem cobrança automática ou gateway de cartão).
                </p>
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {overview.plans.map((plan) => (
                <div key={plan.id} className="rounded-2xl border border-gray-200 bg-gray-50/60 p-5 space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-sm text-gray-900">{plan.display_name}</span>
                    <span className="font-bold text-indigo-700">R$ {plan.monthly_price_brl.toFixed(2)}/mês</span>
                  </div>
                  <p className="text-gray-600">{plan.description}</p>
                  <div className="pt-2 border-t border-gray-200 space-y-0.5 text-gray-700">
                    <p>Limite de requisições IA/mês: <strong>{plan.monthly_ai_requests_limit.toLocaleString('pt-BR')}</strong></p>
                    <p>Limite de tokens/mês: <strong>{plan.monthly_tokens_limit.toLocaleString('pt-BR')}</strong></p>
                    <p>Membros na equipe: <strong>até {plan.max_team_members}</strong></p>
                    <p>Trial padrão: <strong>{plan.default_trial_days} dias</strong></p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-3xl border border-gray-200 bg-white p-6 shadow-sm space-y-4">
            <div>
              <h3 className="font-display text-lg font-bold text-gray-900">Módulos cobrados à parte</h3>
              <p className="text-xs text-gray-500">
                Marque o módulo como extra e defina o valor mensal. O extra só entra no total da empresa quando
                está ligado para ela. Valor de referência: não existe cobrança automática.
              </p>
            </div>
            <div className="space-y-2">
              {modulePrices.map((row) => {
                const draft = priceDrafts[row.module_key];
                const shown = draft ?? String(row.monthly_price_brl).replace('.', ',');
                return (
                  <div
                    key={row.module_key}
                    className="flex flex-wrap items-center gap-3 rounded-xl border border-gray-200 bg-gray-50/60 px-3 py-2"
                  >
                    <span className="w-40 text-sm font-semibold text-gray-900">
                      {ROTULOS_DOS_MODULOS[row.module_key]}
                    </span>
                    <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-gray-800">
                      <input
                        type="checkbox"
                        checked={row.is_extra}
                        disabled={savingPriceKey === row.module_key}
                        onChange={(e) => handleSaveModulePrice(row.module_key, { is_extra: e.target.checked })}
                      />
                      Cobrar à parte
                    </label>
                    <div className="flex items-center gap-1.5 text-xs text-gray-700">
                      R$
                      <input
                        type="text"
                        inputMode="decimal"
                        value={shown}
                        onChange={(e) => setPriceDrafts((prev) => ({ ...prev, [row.module_key]: e.target.value }))}
                        className="w-24 rounded-lg border border-gray-200 bg-white px-2 py-1.5 text-sm focus:border-indigo-500 focus:outline-none"
                      />
                      /mês
                    </div>
                    {draft !== undefined && (
                      <Button
                        type="button"
                        variant="primary"
                        size="sm"
                        disabled={savingPriceKey === row.module_key}
                        onClick={() => {
                          const value = parseBRLInput(draft);
                          if (value === null) {
                            setErrorMsg('Digite o valor em reais, por exemplo 49,90.');
                            return;
                          }
                          handleSaveModulePrice(row.module_key, { monthly_price_brl: value });
                        }}
                      >
                        Salvar valor
                      </Button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="rounded-3xl border border-gray-200 bg-white p-6 shadow-sm space-y-4">
            <div>
              <h3 className="font-display text-lg font-bold text-gray-900">
                Registro Administrativo Manual de Pagamentos
              </h3>
              <p className="text-xs text-gray-500">
                Controle interno de mensalidades combinadas diretamente com o cliente. Nenhum processamento de cartão ou cobrança automática ocorre nesta etapa.
              </p>
            </div>

            <form onSubmit={handleRecordManualPayment} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-gray-700">Empresa</label>
                <select
                  value={payCompanyId}
                  onChange={(e) => setPayCompanyId(e.target.value)}
                  className="w-full rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
                >
                  {overview.companies.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-gray-700">Competência (AAAA-MM)</label>
                <input
                  type="text"
                  required
                  pattern="\d{4}-\d{2}"
                  value={payMonth}
                  onChange={(e) => setPayMonth(e.target.value)}
                  className="w-full rounded-xl border border-gray-200 px-3 py-2.5 font-mono text-sm focus:border-indigo-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-gray-700">Valor (R$)</label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  required
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                  className="w-full rounded-xl border border-gray-200 px-3 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-gray-700">Situação</label>
                <select
                  value={payStatus}
                  onChange={(e) => setPayStatus(e.target.value as any)}
                  className="w-full rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
                >
                  <option value="paid">Pago</option>
                  <option value="pending">Pendente</option>
                  <option value="overdue">Em atraso</option>
                  <option value="waived">Cortesia / Isento</option>
                </select>
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-gray-700">Forma / Observação</label>
                <input
                  type="text"
                  value={payMethodNote}
                  onChange={(e) => setPayMethodNote(e.target.value)}
                  className="w-full rounded-xl border border-gray-200 px-3 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
                />
              </div>
              <Button
                type="submit"
                variant="primary"
              >
                Registrar Pagamento
              </Button>
            </form>
          </div>
        </div>
      )}

      {/* SUBTAB: SUPPORT REQUESTS */}
      {subTab === 'support' && canRenderFullCentral && overview && (
        <div className="rounded-3xl border border-gray-200 bg-white p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-lg font-bold text-gray-900">
              Chamados de Ajuda das Empresas Clientes
            </h3>
            <span className="text-xs text-gray-500">
              {overview.supportRequests.length} chamado(s)
            </span>
          </div>

          {overview.supportRequests.length === 0 ? (
            <p className="text-xs text-gray-500">Nenhum chamado registrado até o momento.</p>
          ) : (
            <div className="space-y-3">
              {overview.supportRequests.map((req) => (
                <div key={req.id} className="rounded-2xl border border-gray-200 p-4 space-y-2 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-bold text-gray-900">{req.subject}</span>{' '}
                      <span className="text-gray-500">· {req.companyName || req.company_id} · {req.category}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge
                        tone={
                          req.status === 'resolved' ? 'success' :
                          req.status === 'in_progress' ? 'info' : 'warning'
                        }
                      >
                        {req.status === 'resolved' ? 'Resolvido' : req.status === 'in_progress' ? 'Em atendimento' : 'Aberto'}
                      </Badge>
                      <Button
                        variant="default"
                        size="sm"
                        onClick={() => {
                          setReplyTargetId(req.id);
                          setReplyText(req.admin_response || '');
                          setReplyStatus('resolved');
                        }}
                      >
                        Responder
                      </Button>
                    </div>
                  </div>
                  <p className="text-gray-600">{req.message}</p>
                  {req.admin_response && (
                    <div className="rounded-xl border border-indigo-100 bg-indigo-50 p-3 text-indigo-950">
                      <strong>Resposta atual:</strong> {req.admin_response}
                    </div>
                  )}
                  {replyTargetId === req.id && (
                    <div className="pt-2 border-t border-gray-100 flex flex-col sm:flex-row gap-2">
                      <select
                        value={replyStatus}
                        onChange={(e) => setReplyStatus(e.target.value as any)}
                        className="rounded-xl border border-gray-200 bg-white px-3 py-2 focus:border-indigo-500 focus:outline-none"
                      >
                        <option value="in_progress">Em atendimento</option>
                        <option value="resolved">Resolvido</option>
                        <option value="open">Manter aberto</option>
                      </select>
                      <input
                        type="text"
                        value={replyText}
                        onChange={(e) => setReplyText(e.target.value)}
                        placeholder="Escreva a resposta para a empresa..."
                        className="flex-1 rounded-xl border border-gray-200 px-3 py-2 focus:border-indigo-500 focus:outline-none"
                      />
                      <Button
                        type="button"
                        variant="primary"
                        size="sm"
                        onClick={() => handleReplySupport(req.id)}
                      >
                        Enviar
                      </Button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* SUBTAB: DEMO LEADS — Interessados da demonstração */}
      {subTab === 'demo_leads' && canRenderFullCentral && (
        <div className="rounded-3xl border border-gray-200 bg-white p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-lg font-bold text-gray-900">
              Interessados da demonstração
            </h3>
            <span className="text-xs text-gray-500">
              {demoLeads.length} interessado(s)
            </span>
          </div>

          {demoLeadsLoading ? (
            <div className="flex items-center justify-center py-8">
              <div className="animate-spin rounded-full h-6 w-6 border-2 border-indigo-600 border-t-transparent" />
              <span className="ml-3 text-sm text-gray-600">Carregando interessados...</span>
            </div>
          ) : demoLeadsError ? (
            <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700" role="alert">
              <strong>Erro ao carregar:</strong> {demoLeadsError}
              <Button
                variant="default"
                size="sm"
                onClick={loadDemoLeads}
                className="ml-3"
              >
                Tentar novamente
              </Button>
            </div>
          ) : demoLeads.length === 0 ? (
            <div className="text-center py-12">
              <MessageSquare className="h-12 w-12 text-gray-300 mx-auto mb-4" strokeWidth={1.5} />
              <p className="text-gray-500">Nenhum interessado ainda</p>
              <p className="mt-1 text-xs text-gray-400">Quando alguém clicar em "Quero isso no meu negócio" na demonstração, aparecerá aqui.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm" role="table">
                <thead>
                  <tr className="border-b border-gray-200 text-left text-xs font-semibold text-gray-500 uppercase">
                    <th className="pb-2 pr-4">Nome</th>
                    <th className="pb-2 pr-4">Setor</th>
                    <th className="pb-2 pr-4">Módulos</th>
                    <th className="pb-2 pr-4">Data</th>
                    <th className="pb-2 pr-4">Status</th>
                    <th className="pb-2 pr-4">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {demoLeads.map((lead) => (
                    <tr key={lead.id} className="hover:bg-gray-50/50">
                      <td className="py-3 pr-4 font-medium text-gray-900">{lead.name}</td>
                      <td className="py-3 pr-4 text-gray-600 capitalize">{lead.sector}</td>
                      <td className="py-3 pr-4">
                        <div className="flex flex-wrap gap-1">
                          {lead.recommended_modules?.map((mod: string) => (
                            <span key={mod}><Badge tone="brand">
                              {mod}
                            </Badge></span>
                          ))}
                        </div>
                      </td>
                      <td className="py-3 pr-4 text-gray-500">
                        {new Date(lead.created_at).toLocaleDateString('pt-BR', {
                          day: '2-digit',
                          month: '2-digit',
                          year: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </td>
                      <td className="py-3 pr-4">
                        <select
                          value={lead.status}
                          onChange={(e) => handleUpdateDemoLeadStatus(lead.id, e.target.value)}
                          disabled={demoLeadsUpdating === lead.id}
                          className="rounded-lg border border-gray-200 bg-white px-2 py-1.5 text-xs focus:border-indigo-500 focus:outline-none disabled:opacity-50"
                        >
                          <option value="new">Novo</option>
                          <option value="contacted">Contatado</option>
                          <option value="won">Convertido</option>
                          <option value="lost">Perdido</option>
                        </select>
                      </td>
                      <td className="py-3 pr-4">
                        <div className="flex items-center gap-2">
                          {lead.status !== 'won' && isSuperAdmin && isConfigured && (
                            <Button
                              type="button"
                              variant="primary"
                              size="sm"
                              onClick={() => handleCreateCompanyFromLead(lead)}
                            >
                              Criar empresa
                            </Button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleOpenWhatsApp(lead.whatsapp)}
                            className="inline-flex items-center gap-1 rounded-xl bg-green-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-green-700 transition-colors"
                            title="Abrir WhatsApp"
                          >
                            <MessageSquare className="h-3.5 w-3.5" strokeWidth={2.5} />
                            <span>WhatsApp</span>
                          </button>
                          {lead.message && (
                            <Button
                              type="button"
                              variant="default"
                              size="sm"
                              onClick={() => {
                                const msg = lead.message || '';
                                navigator.clipboard.writeText(msg);
                                setStatusNotice('Mensagem copiada para a área de transferência.');
                              }}
                              title="Copiar mensagem"
                            >
                              <span className="text-[10px]">📋</span>
                              <span>Copiar</span>
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
