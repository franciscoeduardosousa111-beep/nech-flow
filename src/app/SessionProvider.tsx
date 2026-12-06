import { createContext, useContext, useState, useEffect, ReactNode, useRef, useCallback } from 'react';
import {
  AuthSessionProfile,
  AuthStatusInfo,
  BusinessConfig,
  CompanyWorkspacePayload,
  LeadItem,
} from '../types';
import { NICHE_PRESETS } from '../data/presets';
import { dispatchWebhookEvent, getStoredWebhookConfig } from '../utils/webhookSender';
import { DiagnosticoDemo, parseDiagnosticoSalvo } from '../demo/demoSession';

const SessionContext = createContext<any>(null);

export type AppTab = 'dashboard' | 'chat' | 'inbox' | 'widget' | 'nicho' | 'objecoes' | 'crm' | 'prompt' | 'central' | 'auth' | 'ajustes' | 'clientes' | 'agenda' | 'equipe' | 'financeiro' | 'ajuda' | 'contas' | 'estoque' | 'catalogo' | 'tabelas'| 'questionarios';

type RefreshResult = { accessToken: string; expiresAt: number | null; profile: AuthSessionProfile };
let refreshInFlight: Promise<RefreshResult | null> | null = null;

/**
 * Chama POST /api/auth/refresh (o cookie HttpOnly vai sozinho).
 * Devolve null se não há sessão; lança erro só em falha de rede.
 * Chamadas simultâneas (ex.: StrictMode) compartilham a mesma requisição.
 */
function requestSessionRefreshOnce(): Promise<RefreshResult | null> {
  if (refreshInFlight) return refreshInFlight;
  refreshInFlight = (async () => {
    const res = await fetch('/api/auth/refresh', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data?.accessToken && data?.profile) {
      return { accessToken: data.accessToken, expiresAt: data.expiresAt ?? null, profile: data.profile };
    }
    return null;
  })().finally(() => {
    refreshInFlight = null;
  });
  return refreshInFlight;
}

export function SessionProvider({ children }: { children: ReactNode }) {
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

  // Demo diagnosis state (loaded from localStorage on init)
  const [demoDiagnostico, setDemoDiagnosticoState] = useState<DiagnosticoDemo | null>(() => {
    try {
      const saved = localStorage.getItem('nech_demo_diagnostico');
      if (saved) {
        const parsed = JSON.parse(saved);
        return parseDiagnosticoSalvo(parsed);
      }
    } catch {
      // ignora erro de parse
    }
    return null;
  });

  // Persist demoDiagnostico to localStorage
  useEffect(() => {
    if (demoDiagnostico === null) {
      localStorage.removeItem('nech_demo_diagnostico');
    } else {
      localStorage.setItem('nech_demo_diagnostico', JSON.stringify(demoDiagnostico));
    }
  }, [demoDiagnostico]);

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

  // Phase 3 Auth & Isolated Company Workspace state (accessToken kept strictly in memory)
  const [authStatus, setAuthStatus] = useState<AuthStatusInfo | null>(null);
  const [authAccessToken, setAuthAccessToken] = useState<string | null>(null);
  const [sessionProfile, setSessionProfile] = useState<AuthSessionProfile | null>(null);
  const [activeCompanyId, setActiveCompanyId] = useState<string | null>(null);
  const [activeWorkspace, setActiveWorkspace] = useState<CompanyWorkspacePayload | null>(null);
  const [workspaceError, setWorkspaceError] = useState<string | null>(null);
  const [sessionLoading, setSessionLoading] = useState(true);
  const refreshTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isRefreshingRef = useRef(false);
  // Muda a cada login/logout: uma restauração antiga não pode sobrescrever uma sessão mais nova.
  const sessionEpochRef = useRef(0);
  const performRefreshRef = useRef<() => Promise<void>>(async () => {});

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

  // Restaura a sessão ao abrir/recarregar a página: o servidor lê o cookie HttpOnly e devolve um novo token.
  // Não muda a aba nem a rota atual. Sem cookie (visitante/demo) dá 401 e nada acontece.
  useEffect(() => {
    let mounted = true;
    const epochAtStart = sessionEpochRef.current;

    const restoreSession = async () => {
      try {
        // Uma única chamada em andamento, mesmo com o StrictMode montando duas vezes.
        const result = await requestSessionRefreshOnce();
        if (!mounted || sessionEpochRef.current !== epochAtStart) return;
        if (!result) return; // visitante

        setAuthAccessToken(result.accessToken);
        setSessionProfile(result.profile);
        setWorkspaceError(null);
        if (result.expiresAt) scheduleTokenRefresh(result.expiresAt);

        // Superadmin: só token e perfil. Demais: primeira empresa ativa (limitação aceita).
        if (result.profile.globalRole !== 'superadmin_nech') {
          const firstCompany = result.profile.memberships.find(
            (m) => m.isActive && m.companyStatus === 'active'
          );
          if (firstCompany) {
            await loadCompanyWorkspace(result.accessToken, firstCompany.companyId);
          }
        }
      } catch {
        // Falha de rede: segue como visitante.
      } finally {
        if (mounted) setSessionLoading(false);
      }
    };

    restoreSession();
    return () => {
      mounted = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Cleanup refresh timer on unmount
  useEffect(() => {
    return () => {
      if (refreshTimerRef.current) {
        clearTimeout(refreshTimerRef.current);
        refreshTimerRef.current = null;
      }
    };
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

  // Agenda a renovação ~60s antes de vencer (setTimeout, nunca setInterval).
  const scheduleTokenRefresh = useCallback((expiresAt: number) => {
    if (refreshTimerRef.current) {
      clearTimeout(refreshTimerRef.current);
      refreshTimerRef.current = null;
    }
    const delayMs = Math.max(5_000, expiresAt * 1000 - 60_000 - Date.now());
    refreshTimerRef.current = setTimeout(() => {
      refreshTimerRef.current = null;
      void performRefreshRef.current();
    }, delayMs);
  }, []);

  const performTokenRefresh = async () => {
    if (isRefreshingRef.current) return; // nunca duas renovações ao mesmo tempo
    isRefreshingRef.current = true;
    const epoch = sessionEpochRef.current;
    try {
      const result = await requestSessionRefreshOnce();
      if (sessionEpochRef.current !== epoch) return; // logout/login aconteceu no meio
      if (result) {
        setAuthAccessToken(result.accessToken);
        setSessionProfile(result.profile);
        if (result.expiresAt) scheduleTokenRefresh(result.expiresAt);
      } else {
        // Sessão acabou (conta/empresa desativada ou cookie vencido): vira visitante.
        setAuthAccessToken(null);
        setSessionProfile(null);
        setActiveCompanyId(null);
        setActiveWorkspace(null);
        setWorkspaceError(null);
      }
    } catch {
      // Falha de rede: tenta de novo em 15s, sem deslogar.
      if (sessionEpochRef.current === epoch) {
        refreshTimerRef.current = setTimeout(() => {
          refreshTimerRef.current = null;
          void performRefreshRef.current();
        }, 15_000);
      }
    } finally {
      isRefreshingRef.current = false;
    }
  };
  performRefreshRef.current = performTokenRefresh;

  const handleLoginSuccess = async (token: string, profile: AuthSessionProfile, expiresAt?: number | null) => {
    sessionEpochRef.current += 1;
    setAuthAccessToken(token);
    setSessionProfile(profile);
    setWorkspaceError(null);

    // Schedule token refresh if expiresAt is provided
    if (expiresAt) {
      scheduleTokenRefresh(expiresAt);
    }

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
    // Clear any pending token refresh timer
    if (refreshTimerRef.current) {
      clearTimeout(refreshTimerRef.current);
      refreshTimerRef.current = null;
    }
    isRefreshingRef.current = false;
    sessionEpochRef.current += 1;

    // Sempre avisa o servidor: é ele quem apaga o cookie (mesmo com token vencido ou ausente).
    try {
      await fetch('/api/auth/logout', {
        method: 'POST',
        headers: authAccessToken ? { Authorization: `Bearer ${authAccessToken}` } : {},
      });
    } catch {
      // ignora erro de rede no logout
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

    // No modo demo pós-diagnóstico, não buscar leads do widget
    if (isDemoDiagnostico) return;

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

  const handleMoveLead = async (lead: LeadItem, temperatura: LeadItem['temperatura']): Promise<boolean> => {
    const updated = { ...lead, temperatura };
    if (isAuthenticatedWorkspace && authAccessToken && activeCompanyId) {
      if (isViewerRole) return false;
      const setTemp = (value: LeadItem['temperatura']) =>
        setActiveWorkspace((prev) =>
          prev
            ? { ...prev, leads: prev.leads.map((l) => (l.id === lead.id ? { ...l, temperatura: value } : l)) }
            : prev
        );
      setTemp(temperatura);
      try {
        const res = await fetch(
          `/api/companies/${encodeURIComponent(activeCompanyId)}/leads/${encodeURIComponent(lead.id)}/temperature`,
          {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${authAccessToken}` },
            body: JSON.stringify({ temperature: temperatura }),
          }
        );
        if (!res.ok) throw new Error('falha');
        triggerLeadWebhooks(updated);
        return true;
      } catch {
        setTemp(lead.temperatura);
        return false;
      }
    }
    await handleUpdateLead(updated);
    return true;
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

  const handleGenerateCompanyPreset = async (nicheDescription: string) => {
    if (!authAccessToken || !activeCompanyId) {
      throw new Error('Sessão da empresa não encontrada.');
    }
    const res = await fetch(`/api/companies/${encodeURIComponent(activeCompanyId)}/generate-business-preset`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authAccessToken}`,
      },
      body: JSON.stringify({ nicheDescription }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data?.error || 'Erro ao gerar a base de conhecimento com IA.');
    }
    return data;
  };

  const handleSendPromptToChat = () => {
    setActiveTab('chat');
  };

  const roleDisplayName = (role: string | null) => {
    if (role === 'superadmin_nech') return 'SuperAdmin Nech Flow';
    if (role === 'company_admin') return 'Admin da Empresa';
    if (role === 'company_agent') return 'Atendente';
    if (role === 'company_viewer') return 'Visualizador';
    return 'Sandbox Local';
  };

  const isDemoDiagnostico = !isAuthenticatedWorkspace && demoDiagnostico !== null;

  const setDemoDiagnostico = (next: DiagnosticoDemo | null) => {
    setDemoDiagnosticoState(next);
  };

  const sairDaDemonstracao = () => {
    setDemoDiagnosticoState(null);
    // Restaura sandboxBusinessConfig para o padrão (primeiro preset)
    setSandboxBusinessConfig(NICHE_PRESETS[0]);
  };

  const value = {
    activeTab,
    setActiveTab,
    sandboxBusinessConfig,
    setSandboxBusinessConfig,
    sandboxLeads,
    setSandboxLeads,
    authStatus,
    setAuthStatus,
    authAccessToken,
    setAuthAccessToken,
    sessionProfile,
    setSessionProfile,
    activeCompanyId,
    setActiveCompanyId,
    activeWorkspace,
    setActiveWorkspace,
    workspaceError,
    setWorkspaceError,
    sessionLoading,
    isAuthenticatedWorkspace,
    currentWorkspaceRole,
    isViewerRole,
    canEditAgentConfig,
    activeBusinessConfig,
    activeLeads,
    getSandboxLeadsStorageKey,
    getDefaultSandboxLeadsForBusiness,
    readCompanySandboxLeads,
    loadCompanyWorkspace,
    handleLoginSuccess,
    handleLogout,
    handleOpenCompanyWorkspace,
    refreshActiveLeads,
    triggerLeadWebhooks,
    handleSaveLead,
    handleUpdateLead,
    handleMoveLead,
    handleDeleteLead,
    handleAddSampleLeads,
    handleSaveCompanyConfig,
    handleGenerateCompanyPreset,
    handleSendPromptToChat,
    roleDisplayName,
    demoDiagnostico,
    setDemoDiagnostico,
    isDemoDiagnostico,
    sairDaDemonstracao,
  };

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession() {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error('useSession deve ser usado dentro de SessionProvider');
  return ctx;
}