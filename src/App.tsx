/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import {
  Sparkles,
  ChevronDown,
  Lock,
  Crown,
  Building2,
} from 'lucide-react';
import {
  AuthSessionProfile,
  AuthStatusInfo,
  BusinessConfig,
  CompanyWorkspacePayload,
  LeadItem,
} from './types';
import { NICHE_PRESETS } from './data/presets';
import { ChatSimulator } from './components/ChatSimulator';
import { BusinessEditor } from './components/BusinessEditor';
import { ObjectionLab } from './components/ObjectionLab';
import { LeadPipeline } from './components/LeadPipeline';
import { PromptInspector } from './components/PromptInspector';
import { InboxPanel } from './components/InboxPanel';
import { WidgetChannelPanel } from './components/WidgetChannelPanel';
import { AuthLoginPanel } from './components/AuthLoginPanel';
import { CentralAdminPanel } from './components/CentralAdminPanel';
import { CompanyDashboardPanel } from './components/CompanyDashboardPanel';
import { dispatchWebhookEvent, getStoredWebhookConfig } from './utils/webhookSender';

type AppTab = 'dashboard' | 'chat' | 'inbox' | 'widget' | 'nicho' | 'objecoes' | 'crm' | 'prompt' | 'central' | 'auth';

export default function App() {
  const [activeTab, setActiveTab] = useState<AppTab>('chat');

  // Sandbox local state (used when not inside an authenticated Supabase company workspace)
  const [sandboxBusinessConfig, setSandboxBusinessConfig] = useState<BusinessConfig>(() => {
    const saved = localStorage.getItem('robo_vendas_business');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch {
        // fallback
      }
    }
    return NICHE_PRESETS[0];
  });

  const getSandboxLeadsStorageKey = (businessId: string) => `nech_sandbox_leads_${businessId}`;

  const getDefaultSandboxLeadsForBusiness = (businessId: string): LeadItem[] => {
    if (businessId !== 'clinica_odonto') {
      return [];
    }
    return [
      {
        id: 'lead-demo-1',
        nome: 'Mariana Duarte',
        telefone: '(11) 98123-4567',
        email: 'mariana.duarte@email.com',
        produtoInteresse: 'Alinhadores Invisíveis / Clareamento',
        temperatura: 'QUENTE',
        intencao: 'INTENÇÃO DE COMPRA',
        necessidade: 'Quer alinhar os dentes sem usar aparelho metálico convencional',
        orcamento: 'Parcelamento em até 12x',
        urgencia: 'Próxima semana',
        status: 'em_atendimento',
        dataCriacao: new Date().toLocaleDateString('pt-BR'),
        ultimaMensagem: 'Tem horário disponível para avaliação na quinta-feira?',
        mensagensTotal: 6,
        origem: 'simulator',
      },
      {
        id: 'lead-demo-2',
        nome: 'Rodrigo Santos',
        telefone: '(11) 97654-3210',
        email: 'rodrigo.santos@email.com',
        produtoInteresse: 'Implante Unitário Guiado',
        temperatura: 'PRONTO',
        intencao: 'PRONTO PARA COMPRAR',
        necessidade: 'Precisa repor dente molar com urgência e sem dor',
        orcamento: 'PIX à vista com desconto',
        urgencia: 'Imediata',
        status: 'ganho_fechado',
        dataCriacao: new Date().toLocaleDateString('pt-BR'),
        ultimaMensagem: 'Pode me enviar o link para pagar a reserva?',
        mensagensTotal: 8,
        origem: 'simulator',
      },
      {
        id: 'lead-demo-3',
        nome: 'Carlos Eduardo',
        telefone: '(11) 99888-7766',
        produtoInteresse: 'Limpeza e Profilaxia',
        temperatura: 'MORNO',
        intencao: 'INFORMAÇÃO',
        necessidade: 'Queria saber se a limpeza ultrassônica remove manchas de café',
        status: 'em_atendimento',
        dataCriacao: new Date().toLocaleDateString('pt-BR'),
        ultimaMensagem: 'Quanto tempo dura a sessão de limpeza?',
        mensagensTotal: 4,
        origem: 'simulator',
      },
      {
        id: 'lead-demo-4',
        nome: 'Patrícia Lima',
        telefone: '(11) 98777-6655',
        produtoInteresse: 'Harmonização / Botox',
        temperatura: 'FRIO',
        intencao: 'CURIOSIDADE',
        necessidade: 'Pesquisando valores para o final do ano',
        status: 'recuperacao',
        dataCriacao: new Date().toLocaleDateString('pt-BR'),
        ultimaMensagem: 'Obrigada pelas informações, vou avaliar com calma.',
        mensagensTotal: 3,
        origem: 'simulator',
      },
    ];
  };

  const readCompanySandboxLeads = (businessId: string): LeadItem[] => {
    const saved = localStorage.getItem(getSandboxLeadsStorageKey(businessId));
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      } catch {
        // fallback
      }
    }
    return getDefaultSandboxLeadsForBusiness(businessId);
  };

  const [sandboxLeads, setSandboxLeads] = useState<LeadItem[]>(() =>
    readCompanySandboxLeads(sandboxBusinessConfig.id)
  );

  // Phase 3 Auth & Isolated Company Workspace state (accessToken kept strictly in memory)
  const [authStatus, setAuthStatus] = useState<AuthStatusInfo | null>(null);
  const [authAccessToken, setAuthAccessToken] = useState<string | null>(null);
  const [sessionProfile, setSessionProfile] = useState<AuthSessionProfile | null>(null);
  const [activeCompanyId, setActiveCompanyId] = useState<string | null>(null);
  const [activeWorkspace, setActiveWorkspace] = useState<CompanyWorkspacePayload | null>(null);
  const [workspaceError, setWorkspaceError] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/auth/status')
      .then((res) => res.json())
      .then((data) => setAuthStatus(data))
      .catch(() => {
        setAuthStatus({
          configured: false,
          mode: 'unconfigured_sandbox',
          authProvider: 'supabase_auth',
          missingEnvVars: ['SUPABASE_URL', 'SUPABASE_ANON_KEY', 'SUPABASE_SERVICE_ROLE_KEY'],
          rolesSupported: ['superadmin_nech', 'company_admin', 'company_agent', 'company_viewer'],
        });
      });
  }, []);

  // Save sandbox business config to localStorage
  useEffect(() => {
    localStorage.setItem('robo_vendas_business', JSON.stringify(sandboxBusinessConfig));
  }, [sandboxBusinessConfig]);

  // Reload isolated leads strictly for the active Sandbox company when switching businessId
  useEffect(() => {
    setSandboxLeads(readCompanySandboxLeads(sandboxBusinessConfig.id));
  }, [sandboxBusinessConfig.id]);

  // Persist sandbox leads strictly under the active company's isolated key
  useEffect(() => {
    localStorage.setItem(getSandboxLeadsStorageKey(sandboxBusinessConfig.id), JSON.stringify(sandboxLeads));
  }, [sandboxLeads, sandboxBusinessConfig.id]);

  const loadCompanyWorkspace = async (token: string, companyId: string) => {
    setWorkspaceError(null);
    try {
      const res = await fetch(`/api/companies/${encodeURIComponent(companyId)}/workspace`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.error || 'Não foi possível abrir o espaço da empresa.');
      }
      setActiveCompanyId(companyId);
      setActiveWorkspace(data);
    } catch (err: any) {
      setWorkspaceError(err?.message || 'Falha ao carregar espaço isolado da empresa.');
    }
  };

  const handleLoginSuccess = async (token: string, profile: AuthSessionProfile) => {
    setAuthAccessToken(token);
    setSessionProfile(profile);
    setWorkspaceError(null);

    if (profile.globalRole === 'superadmin_nech') {
      setActiveTab('central');
      return;
    }

    const firstCompany = profile.memberships.find((m) => m.isActive && m.companyStatus === 'active');
    if (firstCompany) {
      await loadCompanyWorkspace(token, firstCompany.companyId);
      setActiveTab('chat');
    }
  };

  const handleLogout = async () => {
    if (authAccessToken) {
      try {
        await fetch('/api/auth/logout', {
          method: 'POST',
          headers: { Authorization: `Bearer ${authAccessToken}` },
        });
      } catch {
        // ignore network errors on logout
      }
    }
    setAuthAccessToken(null);
    setSessionProfile(null);
    setActiveCompanyId(null);
    setActiveWorkspace(null);
    setWorkspaceError(null);
    setActiveTab('chat');
  };

  const handleOpenCompanyWorkspace = async (companyId: string) => {
    if (!authAccessToken) return;
    await loadCompanyWorkspace(authAccessToken, companyId);
    setActiveTab('chat');
  };

  const isAuthenticatedWorkspace = Boolean(authAccessToken && activeCompanyId && activeWorkspace);
  const currentWorkspaceRole = activeWorkspace?.role || null;
  const isViewerRole = currentWorkspaceRole === 'company_viewer';
  const canEditAgentConfig =
    !isAuthenticatedWorkspace ||
    currentWorkspaceRole === 'superadmin_nech' ||
    currentWorkspaceRole === 'company_admin';

  // Effective config & leads strictly isolated per workspace when authenticated
  const activeBusinessConfig: BusinessConfig = isAuthenticatedWorkspace
    ? activeWorkspace!.agentConfig?.business_data || {
        ...NICHE_PRESETS[0],
        id: activeWorkspace!.company.id,
        nomeEmpresa: activeWorkspace!.company.name,
        nicho: activeWorkspace!.company.nicho,
      }
    : sandboxBusinessConfig;

  const activeLeads: LeadItem[] = isAuthenticatedWorkspace
    ? activeWorkspace!.leads
    : sandboxLeads;

  const refreshActiveLeads = async () => {
    if (isAuthenticatedWorkspace && authAccessToken && activeCompanyId) {
      try {
        const res = await fetch(`/api/companies/${encodeURIComponent(activeCompanyId)}/leads`, {
          headers: { Authorization: `Bearer ${authAccessToken}` },
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok && Array.isArray(data?.leads)) {
          setActiveWorkspace((prev) => (prev ? { ...prev, leads: data.leads } : prev));
        }
      } catch {
        // ignore background sync errors
      }
      return;
    }

    if (authStatus?.configured) return;

    const currentBusinessId = sandboxBusinessConfig.id;
    try {
      const res = await fetch(
        `/api/sandbox-widget/leads?businessId=${encodeURIComponent(currentBusinessId)}`
      );
      if (!res.ok) return;
      const data = await res.json().catch(() => ({}));
      const widgetLeads: LeadItem[] = Array.isArray(data?.leads) ? data.leads : [];
      if (widgetLeads.length === 0) return;

      setSandboxLeads((prev) => {
        const existingMap = new Map<string, LeadItem>(prev.map((l) => [l.id, l]));
        let changed = false;
        const next = [...prev];

        for (const wl of widgetLeads) {
          const existing = existingMap.get(wl.id);
          if (!existing) {
            next.unshift({ ...wl, origem: 'web_widget' });
            changed = true;
          } else if (
            existing.ultimaMensagem !== wl.ultimaMensagem ||
            existing.mensagensTotal !== wl.mensagensTotal ||
            existing.temperatura !== wl.temperatura ||
            existing.status !== wl.status ||
            existing.nome !== wl.nome
          ) {
            const idx = next.findIndex((item) => item.id === wl.id);
            if (idx >= 0) {
              next[idx] = { ...existing, ...wl, origem: 'web_widget' };
              changed = true;
            }
          }
        }

        return changed ? next : prev;
      });
    } catch {
      // ignore sandbox widget sync errors
    }
  };

  useEffect(() => {
    if (activeTab === 'crm' || activeTab === 'dashboard' || activeTab === 'inbox') {
      refreshActiveLeads();
    }
  }, [activeTab, sandboxBusinessConfig.id, activeCompanyId, isAuthenticatedWorkspace, authStatus?.configured]);

  const triggerLeadWebhooks = (lead: LeadItem) => {
    const serverWebhook = isAuthenticatedWorkspace
      ? activeWorkspace?.webhookConfigSummary
      : null;
    const localWebhook = getStoredWebhookConfig();

    const activeConfig = serverWebhook || localWebhook;
    if (!activeConfig || !activeConfig.enabled || !activeConfig.url) {
      return;
    }

    const empresaPayload = {
      id: activeBusinessConfig.id,
      nome: activeBusinessConfig.nomeEmpresa,
      nicho: activeBusinessConfig.nicho,
    };

    const dispatchOptions = {
      authAccessToken: isAuthenticatedWorkspace ? authAccessToken : null,
      companyId: isAuthenticatedWorkspace ? activeCompanyId : null,
    };

    if (lead.status === 'ganho_fechado' && activeConfig.events.leadClosed) {
      dispatchWebhookEvent({
        event: 'lead.closed',
        data: { empresa: empresaPayload, lead },
        ...dispatchOptions,
      });
    } else if (lead.status === 'encaminhado_humano' && activeConfig.events.humanHandover) {
      dispatchWebhookEvent({
        event: 'lead.handover',
        data: { empresa: empresaPayload, lead },
        ...dispatchOptions,
      });
    } else if (
      (lead.temperatura === 'QUENTE' || lead.temperatura === 'PRONTO') &&
      activeConfig.events.leadQualified
    ) {
      dispatchWebhookEvent({
        event: 'lead.qualified',
        data: { empresa: empresaPayload, lead },
        ...dispatchOptions,
      });
    }
  };

  const handleSaveLead = async (newLead: LeadItem) => {
    if (isAuthenticatedWorkspace && authAccessToken && activeCompanyId) {
      if (isViewerRole) return;
      try {
        const res = await fetch(`/api/companies/${encodeURIComponent(activeCompanyId)}/leads`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authAccessToken}`,
          },
          body: JSON.stringify({ lead: newLead }),
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok && data.lead) {
          setActiveWorkspace((prev) =>
            prev ? { ...prev, leads: [data.lead, ...prev.leads.filter((l) => l.id !== data.lead.id)] } : prev
          );
          triggerLeadWebhooks(data.lead);
        }
      } catch (err) {
        console.error(err);
      }
      return;
    }

    setSandboxLeads((prev) => {
      const existingIdx = prev.findIndex(
        (l) => l.id === newLead.id || (l.nome === newLead.nome && l.nome !== 'Cliente em Atendimento')
      );
      if (existingIdx >= 0) {
        const updated = [...prev];
        updated[existingIdx] = { ...updated[existingIdx], ...newLead };
        return updated;
      }
      return [newLead, ...prev];
    });
    triggerLeadWebhooks(newLead);
  };

  const handleUpdateLead = async (updatedLead: LeadItem) => {
    if (isAuthenticatedWorkspace && authAccessToken && activeCompanyId) {
      if (isViewerRole) return;
      try {
        const res = await fetch(`/api/companies/${encodeURIComponent(activeCompanyId)}/leads`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authAccessToken}`,
          },
          body: JSON.stringify({ lead: updatedLead }),
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok && data.lead) {
          setActiveWorkspace((prev) =>
            prev
              ? { ...prev, leads: prev.leads.map((l) => (l.id === data.lead.id ? data.lead : l)) }
              : prev
          );
          triggerLeadWebhooks(data.lead);
        }
      } catch (err) {
        console.error(err);
      }
      return;
    }

    setSandboxLeads((prev) => prev.map((l) => (l.id === updatedLead.id ? updatedLead : l)));
    if (updatedLead.id.startsWith('lead_w_') && !authStatus?.configured) {
      void fetch(`/api/sandbox-widget/leads/${encodeURIComponent(updatedLead.id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          businessId: sandboxBusinessConfig.id,
          patch: updatedLead,
        }),
      }).catch(() => {});
    }
    triggerLeadWebhooks(updatedLead);
  };

  const handleDeleteLead = async (leadId: string) => {
    if (isAuthenticatedWorkspace && authAccessToken && activeCompanyId) {
      if (isViewerRole || currentWorkspaceRole === 'company_agent') return;
      try {
        const res = await fetch(
          `/api/companies/${encodeURIComponent(activeCompanyId)}/leads/${encodeURIComponent(leadId)}`,
          {
            method: 'DELETE',
            headers: { Authorization: `Bearer ${authAccessToken}` },
          }
        );
        if (res.ok) {
          setActiveWorkspace((prev) =>
            prev ? { ...prev, leads: prev.leads.filter((l) => l.id !== leadId) } : prev
          );
        }
      } catch (err) {
        console.error(err);
      }
      return;
    }

    setSandboxLeads((prev) => prev.filter((l) => l.id !== leadId));
    if (leadId.startsWith('lead_w_') && !authStatus?.configured) {
      void fetch(
        `/api/sandbox-widget/leads/${encodeURIComponent(leadId)}?businessId=${encodeURIComponent(
          sandboxBusinessConfig.id
        )}`,
        { method: 'DELETE' }
      ).catch(() => {});
    }
  };

  const handleAddSampleLeads = () => {
    if (isAuthenticatedWorkspace) return;
    const samples: LeadItem[] = [
      {
        id: `lead-${Date.now()}-1`,
        nome: 'Lucas Andrade',
        telefone: '(11) 98765-1122',
        produtoInteresse: activeBusinessConfig.nicho,
        temperatura: 'QUENTE',
        intencao: 'INTENÇÃO DE COMPRA',
        necessidade: 'Procurando disponibilidade e condições de pagamento',
        status: 'em_atendimento',
        dataCriacao: new Date().toLocaleDateString('pt-BR'),
        ultimaMensagem: 'Vocês parcelam no cartão em quantas vezes?',
        mensagensTotal: 5,
      },
      {
        id: `lead-${Date.now()}-2`,
        nome: 'Fernanda Rocha',
        telefone: '(11) 99123-9988',
        produtoInteresse: activeBusinessConfig.nicho,
        temperatura: 'PRONTO',
        intencao: 'PRONTO PARA COMPRAR',
        necessidade: 'Quer fechar o pedido hoje',
        status: 'ganho_fechado',
        dataCriacao: new Date().toLocaleDateString('pt-BR'),
        ultimaMensagem: 'Quero fechar, pode me mandar a chave PIX?',
        mensagensTotal: 7,
      },
    ];
    setSandboxLeads((prev) => [...samples, ...prev]);
  };

  const handleSaveCompanyConfig = async (newConfig: BusinessConfig): Promise<BusinessConfig> => {
    if (!authAccessToken || !activeCompanyId) {
      throw new Error('Sessão da empresa não encontrada.');
    }
    const res = await fetch(`/api/companies/${encodeURIComponent(activeCompanyId)}/agent-config`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authAccessToken}`,
      },
      body: JSON.stringify({ businessData: newConfig }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data?.error || 'Erro ao salvar configuração da empresa.');
    }
    setActiveWorkspace((prev) => (prev ? { ...prev, agentConfig: data.agentConfig } : prev));
    return data.agentConfig.business_data as BusinessConfig;
  };

  const handleSendPromptToChat = () => {
    setActiveTab('chat');
  };

  const roleDisplayName = (role: string | null) => {
    if (role === 'superadmin_nech') return 'SuperAdmin NechLabs';
    if (role === 'company_admin') return 'Admin da Empresa';
    if (role === 'company_agent') return 'Atendente';
    if (role === 'company_viewer') return 'Visualizador';
    return 'Sandbox Local';
  };

  return (
    <div className="min-h-screen bg-[#F3F4F6] text-gray-900 flex flex-col font-sans selection:bg-indigo-600 selection:text-white">
      {/* Top Main Navigation Header - Professional Dark Slate (#1E293B) */}
      <header className="sticky top-0 z-40 bg-[#1E293B] border-b border-slate-700/80 shadow-md backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16 gap-4">
            {/* Logo and Brand Title */}
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 bg-indigo-600 rounded-lg flex items-center justify-center text-white font-bold shadow-sm shadow-indigo-950/50">
                <span className="text-sm font-black tracking-wider">PM</span>
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="font-semibold text-white text-base sm:text-lg tracking-tight font-display">
                    PROMPT MESTRE
                  </h1>
                  <span className="hidden md:inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-indigo-600/20 text-indigo-300 border border-indigo-500/30">
                    <Sparkles className="w-2.5 h-2.5 text-indigo-400" /> NechLabs Smart Business
                  </span>
                </div>
                <p className="text-[11px] text-slate-400 hidden sm:block">
                  {isAuthenticatedWorkspace
                    ? `Espaço Isolado: ${activeWorkspace!.company.name} · Perfil: ${roleDisplayName(currentWorkspaceRole)}`
                    : 'Atendimento Comercial Consultivo · Conversão de Leads & Quebra de Objeções'}
                </p>
              </div>
            </div>

            {/* Right Controls: Company/Niche Switcher & Auth Trigger */}
            <div className="flex items-center gap-2">
              {isAuthenticatedWorkspace && sessionProfile && sessionProfile.memberships.length > 0 ? (
                <div className="relative">
                  <select
                    value={activeCompanyId || ''}
                    onChange={(e) => {
                      if (e.target.value === '__sandbox__') {
                        setActiveCompanyId(null);
                        setActiveWorkspace(null);
                      } else if (e.target.value) {
                        handleOpenCompanyWorkspace(e.target.value);
                      }
                    }}
                    className="appearance-none bg-slate-800 hover:bg-slate-700/90 border border-slate-700 text-xs text-white font-semibold rounded-lg pl-3 pr-8 py-2 focus:outline-none focus:border-indigo-500 cursor-pointer shadow-sm"
                  >
                    {sessionProfile.memberships.map((m) => (
                      <option key={m.companyId} value={m.companyId} className="bg-slate-900 text-white">
                        {m.companyName} ({roleDisplayName(m.role)})
                      </option>
                    ))}
                    <option value="__sandbox__" className="bg-slate-900 text-slate-300">
                      Voltar ao Sandbox Local
                    </option>
                  </select>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
              ) : (
                <div className="relative">
                  <select
                    value={sandboxBusinessConfig.id}
                    onChange={(e) => {
                      const found = NICHE_PRESETS.find((p) => p.id === e.target.value);
                      if (found) setSandboxBusinessConfig(found);
                    }}
                    className="appearance-none bg-slate-800 hover:bg-slate-700/90 border border-slate-700 text-xs text-white font-semibold rounded-lg pl-3 pr-8 py-2 focus:outline-none focus:border-indigo-500 cursor-pointer shadow-sm"
                  >
                    {NICHE_PRESETS.map((preset) => (
                      <option key={preset.id} value={preset.id} className="bg-slate-900 text-white">
                        {preset.nomeEmpresa} ({preset.nicho.split('&')[0]})
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
              )}

              <button
                type="button"
                onClick={() => setActiveTab('auth')}
                className={`px-3 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 border transition-colors cursor-pointer ${
                  sessionProfile
                    ? 'bg-emerald-600/20 border-emerald-500/40 text-emerald-200 hover:bg-emerald-600/30'
                    : 'bg-slate-800 border-slate-700 text-slate-200 hover:bg-slate-700'
                }`}
              >
                <Lock className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">
                  {sessionProfile ? sessionProfile.email.split('@')[0] : 'Entrar'}
                </span>
              </button>
            </div>
          </div>

          {/* Navigation Tabs Bar */}
          <div className="flex gap-1 -mb-px overflow-x-auto no-scrollbar py-1">
            {[
              { id: 'dashboard', label: '📈 Meu Painel', count: undefined },
              { id: 'chat', label: '💬 Live Preview & Cockpit', count: undefined },
              { id: 'inbox', label: '📥 Inbox & Atendimento', count: undefined },
              { id: 'widget', label: '🌐 Widget de Site', count: undefined },
              { id: 'nicho', label: '🏢 Base de Conhecimento (14 Itens)', count: undefined },
              { id: 'objecoes', label: '🛡️ Quebra de Objeções (Regra 7)', count: undefined },
              { id: 'crm', label: '📊 Leads & Conversão', count: activeLeads.length },
              { id: 'prompt', label: '📜 Prompt Mestre & API', count: undefined },
              { id: 'central', label: '🏛️ Painel Central NechLabs', count: undefined },
              { id: 'auth', label: '🔐 Acesso & Perfis', count: undefined },
            ].map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id as AppTab)}
                  className={`px-3.5 py-2 text-xs font-semibold border-b-2 flex items-center gap-1.5 transition-all whitespace-nowrap ${
                    isActive
                      ? 'border-indigo-400 text-indigo-300 bg-indigo-600/20 rounded-t-md font-bold'
                      : 'border-transparent text-slate-400 hover:text-slate-200 hover:bg-slate-800/60 rounded-t-md'
                  }`}
                >
                  <span>{tab.label}</span>
                  {tab.count !== undefined && (
                    <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-slate-800 text-slate-300 font-normal">
                      {tab.count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </header>

      {/* Isolated Company Context Banner when inside a real company workspace */}
      {isAuthenticatedWorkspace && activeWorkspace && (
        <div className="bg-indigo-950 text-indigo-100 border-b border-indigo-900">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2">
              <Building2 className="w-3.5 h-3.5 text-indigo-300" />
              <span className="font-semibold">{activeWorkspace.company.name}</span>
              <span className="text-indigo-300">·</span>
              <span>Nicho: {activeWorkspace.company.niche}</span>
              <span className="text-indigo-300">·</span>
              <span>Papel: {roleDisplayName(currentWorkspaceRole)}</span>
            </div>
            {sessionProfile?.globalRole === 'superadmin_nech' && (
              <button
                type="button"
                onClick={() => setActiveTab('central')}
                className="text-amber-300 hover:text-amber-200 font-semibold flex items-center gap-1 cursor-pointer"
              >
                <Crown className="w-3.5 h-3.5" /> Voltar ao Painel Central
              </button>
            )}
          </div>
        </div>
      )}

      {workspaceError && (
        <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 pt-4">
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700 font-medium">
            {workspaceError}
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {activeTab === 'dashboard' && (
          <CompanyDashboardPanel
            businessConfig={activeBusinessConfig}
            leads={activeLeads}
            authAccessToken={isAuthenticatedWorkspace ? authAccessToken : null}
            activeCompanyId={isAuthenticatedWorkspace ? activeCompanyId : null}
            companyRole={currentWorkspaceRole}
            isAdminRole={canEditAgentConfig}
            isReadOnlyRole={isViewerRole}
            onNavigateTab={(tab) => setActiveTab(tab)}
          />
        )}

        {activeTab === 'chat' && (
          <ChatSimulator
            businessConfig={activeBusinessConfig}
            onSaveLead={handleSaveLead}
            onSelectObjectionTest={handleSendPromptToChat}
            authAccessToken={isAuthenticatedWorkspace ? authAccessToken : null}
            activeCompanyId={isAuthenticatedWorkspace ? activeCompanyId : null}
            isReadOnlyRole={isViewerRole}
          />
        )}

        {activeTab === 'inbox' && (
          <InboxPanel
            businessConfig={activeBusinessConfig}
            leads={activeLeads}
            authAccessToken={isAuthenticatedWorkspace ? authAccessToken : null}
            activeCompanyId={isAuthenticatedWorkspace ? activeCompanyId : null}
            isReadOnlyRole={isViewerRole}
            isAdminRole={canEditAgentConfig}
            onSaveLead={handleSaveLead}
            onRefreshLeads={refreshActiveLeads}
          />
        )}

        {activeTab === 'widget' && (
          <WidgetChannelPanel
            businessConfig={activeBusinessConfig}
            authAccessToken={isAuthenticatedWorkspace ? authAccessToken : null}
            activeCompanyId={isAuthenticatedWorkspace ? activeCompanyId : null}
            isAdminRole={canEditAgentConfig}
          />
        )}

        {activeTab === 'nicho' && (
          <BusinessEditor
            currentConfig={activeBusinessConfig}
            onUpdateConfig={(newConfig) => {
              if (!isAuthenticatedWorkspace) {
                setSandboxBusinessConfig(newConfig);
              }
            }}
            onSaveCompanyConfig={isAuthenticatedWorkspace ? handleSaveCompanyConfig : undefined}
            isConfigReadOnly={!canEditAgentConfig}
          />
        )}

        {activeTab === 'objecoes' && (
          <ObjectionLab
            businessConfig={activeBusinessConfig}
            onSendToChat={handleSendPromptToChat}
          />
        )}

        {activeTab === 'crm' && (
          <LeadPipeline
            leads={activeLeads}
            businessConfig={activeBusinessConfig}
            onUpdateLead={handleUpdateLead}
            onDeleteLead={handleDeleteLead}
            onAddSampleLeads={handleAddSampleLeads}
            isReadOnlyRole={isViewerRole}
          />
        )}

        {activeTab === 'prompt' && (
          <PromptInspector
            businessConfig={activeBusinessConfig}
            authAccessToken={isAuthenticatedWorkspace ? authAccessToken : null}
            activeCompanyId={isAuthenticatedWorkspace ? activeCompanyId : null}
            isAdminRole={canEditAgentConfig}
          />
        )}

        {activeTab === 'central' && (
          <CentralAdminPanel
            authStatus={authStatus}
            authAccessToken={authAccessToken}
            sessionProfile={sessionProfile}
            onOpenCompanyWorkspace={handleOpenCompanyWorkspace}
            onGoToLogin={() => setActiveTab('auth')}
          />
        )}

        {activeTab === 'auth' && (
          <AuthLoginPanel
            authStatus={authStatus}
            sessionProfile={sessionProfile}
            activeCompanyId={activeCompanyId}
            onLoginSuccess={handleLoginSuccess}
            onLogout={handleLogout}
            onSelectCompanyWorkspace={handleOpenCompanyWorkspace}
            onOpenCentralPanel={() => setActiveTab('central')}
            onReturnToSandbox={() => {
              setActiveCompanyId(null);
              setActiveWorkspace(null);
              setActiveTab('chat');
            }}
          />
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-gray-200 bg-white py-4 text-center text-xs text-gray-500">
        <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-2">
          <span>NechLabs Smart Business · Prompt Mestre & Atendimento Multiempresa</span>
          <span>Dúvida → Entendimento → Necessidade → Solução → Confiança → Conversão</span>
        </div>
      </footer>
    </div>
  );
}
