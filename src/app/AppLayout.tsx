import React from 'react';
import { Outlet, useRouterState } from '@tanstack/react-router';
import {
  Bot,
  ChevronDown,
  Lock,
  Crown,
  Building2,
  LayoutDashboard,
  Inbox,
  KanbanSquare,
  Globe,
  Landmark,
  UserCog,
  Settings,
  Users,
  CalendarDays,
  Wallet,
  Package,
  LifeBuoy,
} from 'lucide-react';
import { NICHE_PRESETS } from '../data/presets';
import { useSession } from './SessionProvider';
import { useVertical } from '../hooks/useVertical';
import { ROTULOS_DOS_MODULOS, temModulo } from '../config/verticals';
import { moduloDaRota } from '../lib/moduleRoutes';
import { buildCompanySelectorOptions, shouldShowCompanySelector } from '../lib/companySelector';
import { AppShell, type NavItem } from '../components/AppShell';

const iconClass = 'h-4 w-4 shrink-0';

export function AppLayout() {
  const {
    setActiveTab,
    sandboxBusinessConfig,
    setSandboxBusinessConfig,
    sessionProfile,
    activeCompanyId,
    setActiveCompanyId,
    activeWorkspace,
    setActiveWorkspace,
    workspaceError,
    isAuthenticatedWorkspace,
    currentWorkspaceRole,
    activeLeads,
    handleOpenCompanyWorkspace,
    roleDisplayName,
  } = useSession();

  const isSuperadmin = sessionProfile?.globalRole === 'superadmin_nech';
  const { data: verticalData } = useVertical();
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  // Tela de um módulo desligado: só bloqueia em empresa real aberta.
  const moduloBloqueado = (() => {
    if (!isAuthenticatedWorkspace) return null;
    const modulo = moduloDaRota(pathname);
    return modulo && !temModulo(verticalData, modulo) ? modulo : null;
  })();

  const nav: NavItem[] = [
    { label: 'Indicadores', to: '/', group: 'Visão geral', icon: <LayoutDashboard className={iconClass} /> },
    // Cada item do menu segue os módulos da empresa (padrão do setor ou lista ligada pelo SuperAdmin).
    ...(temModulo(verticalData, 'mensagens')
      ? [{ label: 'Mensagens', to: '/mensagens', group: 'Atendimento', icon: <Inbox className={iconClass} /> }]
      : []),
    ...(temModulo(verticalData, 'clientes')
      ? [{ label: verticalData.rotulos.clientes, to: '/clientes', group: 'Atendimento', icon: <Users className={iconClass} /> }]
      : []),
    // Ex.: Loja sem Agenda, Psicologia sem Vendas.
    ...(temModulo(verticalData, 'agenda')
      ? [{ label: verticalData.rotulos.agenda, to: '/agenda', group: 'Atendimento', icon: <CalendarDays className={iconClass} /> }]
      : []),
    ...(temModulo(verticalData, 'vendas')
      ? [
          {
            label: 'Vendas',
            to: '/vendas',
            group: 'Atendimento',
            icon: <KanbanSquare className={iconClass} />,
            badge: activeLeads.length,
          },
        ]
      : []),
    // Financeiro: só em empresa real, com o módulo ligado e só para quem pode ler (administrador e atendente).
    ...(isAuthenticatedWorkspace &&
    temModulo(verticalData, 'financeiro') &&
    (currentWorkspaceRole === 'company_admin' ||
      currentWorkspaceRole === 'company_agent' ||
      currentWorkspaceRole === 'superadmin_nech')
      ? [{ label: 'Financeiro', to: '/financeiro', group: 'Atendimento', icon: <Wallet className={iconClass} /> }]
      : []),
    // Estoque: mesma regra do Financeiro (administrador e atendente; visualizador não vê).
    ...(isAuthenticatedWorkspace &&
    temModulo(verticalData, 'financeiro') &&
    (currentWorkspaceRole === 'company_admin' ||
      currentWorkspaceRole === 'company_agent' ||
      currentWorkspaceRole === 'superadmin_nech')
      ? [{ label: 'Estoque', to: '/estoque', group: 'Atendimento', icon: <Package className={iconClass} /> }]
      : []),
    ...(temModulo(verticalData, 'ia')
      ? [
          {
            label: 'Atendente IA',
            to: '/simulador',
            match: ['/negocio', '/objecoes', '/prompt'],
            group: 'Atendimento',
            icon: <Bot className={iconClass} />,
          },
        ]
      : []),
    ...(temModulo(verticalData, 'mensagens')
      ? [{ label: 'Widget do site', to: '/integracoes', group: 'Canais', icon: <Globe className={iconClass} /> }]
      : []),
    ...(isSuperadmin
      ? [{ label: 'Plataforma', to: '/plataforma', group: 'Plataforma', icon: <Landmark className={iconClass} /> }]
      : []),
    {
      label: 'Ajustes',
      to: '/ajustes',
      match: ['/equipe', '/contas', '/catalogo', '/tabelas'],
      group: 'Conta',
      icon: <Settings className={iconClass} />,
    },
    { label: 'Acesso e perfis', to: '/login', group: 'Conta', icon: <UserCog className={iconClass} /> },
    { label: 'Ajuda', to: '/ajuda', group: 'Conta', icon: <LifeBuoy className={iconClass} /> },
  ];

  const selectClass =
    'appearance-none max-w-[16rem] truncate bg-gray-50 hover:bg-gray-100 border border-gray-200 text-xs text-gray-900 font-semibold rounded-xl pl-3 pr-8 py-2 focus:outline-none focus:border-indigo-500 cursor-pointer';

  const topbar = (
    <>
      {isAuthenticatedWorkspace && activeWorkspace && (
        <span className="hidden text-[11px] text-gray-500 lg:inline">
          {activeWorkspace.company.name} · Perfil: {roleDisplayName(currentWorkspaceRole)}
        </span>
      )}

      {shouldShowCompanySelector({
        isAuthenticatedWorkspace,
        hasSession: Boolean(sessionProfile),
        membershipsCount: sessionProfile?.memberships.length ?? 0,
        hasActiveWorkspace: Boolean(activeWorkspace),
      }) && sessionProfile ? (
        <div className="relative min-w-0">
          <select
            value={activeCompanyId || ''}
            onChange={(e) => {
              if (e.target.value === '__sandbox__') {
                setActiveCompanyId(null);
                setActiveWorkspace(null);
              } else if (e.target.value === '__plataforma__') {
                setActiveTab('central');
              } else if (e.target.value && e.target.value !== activeCompanyId) {
                handleOpenCompanyWorkspace(e.target.value);
              }
            }}
            className={selectClass}
            aria-label="Empresa ativa"
          >
            {buildCompanySelectorOptions(
              sessionProfile.memberships,
              activeWorkspace ? { id: activeWorkspace.company.id, name: activeWorkspace.company.name } : null
            ).map((option) => (
              <option key={option.companyId} value={option.companyId}>
                {option.companyName} ({roleDisplayName(option.role ?? currentWorkspaceRole)})
              </option>
            ))}
            {isSuperadmin && <option value="__plataforma__">Trocar de empresa na Plataforma…</option>}
            <option value="__sandbox__">
              Voltar ao Sandbox Local
            </option>
          </select>
          <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-gray-500" />
        </div>
      ) : (
        <div className="relative min-w-0">
          <select
            value={sandboxBusinessConfig.id}
            onChange={(e) => {
              const found = NICHE_PRESETS.find((p) => p.id === e.target.value);
              if (found) setSandboxBusinessConfig(found);
            }}
            className={selectClass}
            aria-label="Negócio de demonstração"
          >
            {NICHE_PRESETS.map((preset) => (
              <option key={preset.id} value={preset.id}>
                {preset.nomeEmpresa} ({preset.nicho.split('&')[0]})
              </option>
            ))}
          </select>
          <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-gray-500" />
        </div>
      )}

      <button
        type="button"
        onClick={() => setActiveTab('auth')}
        className={`flex cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${
          sessionProfile
            ? 'border-indigo-700 bg-indigo-700 text-white hover:bg-indigo-800'
            : 'border-gray-200 bg-gray-50 text-gray-700 hover:bg-gray-100'
        }`}
      >
        <Lock className="h-3.5 w-3.5" />
        <span className="hidden sm:inline">{sessionProfile ? sessionProfile.email.split('@')[0] : 'Entrar'}</span>
      </button>
    </>
  );

  return (
    <AppShell nav={nav} topbar={topbar}>
      {/* Faixa de contexto quando há empresa real aberta */}
      {isAuthenticatedWorkspace && activeWorkspace && (
        <div className="border-b border-indigo-100 bg-indigo-50 text-indigo-800">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-2 text-xs sm:px-6 lg:px-8">
            <div className="flex items-center gap-2">
              <Building2 className="h-3.5 w-3.5 text-indigo-600" />
              <span className="font-semibold">{activeWorkspace.company.name}</span>
              <span className="text-indigo-400">·</span>
              <span>Nicho: {activeWorkspace.company.niche}</span>
              <span className="text-indigo-400">·</span>
              <span>Papel: {roleDisplayName(currentWorkspaceRole)}</span>
            </div>
            {isSuperadmin && (
              <button
                type="button"
                onClick={() => setActiveTab('central')}
                className="flex cursor-pointer items-center gap-1 font-semibold text-amber-700 hover:text-amber-900"
              >
                <Crown className="h-3.5 w-3.5" /> Voltar à Plataforma
              </button>
            )}
          </div>
        </div>
      )}

      {workspaceError && (
        <div className="mx-auto w-full max-w-7xl px-4 pt-4 sm:px-6 lg:px-8">
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
            {workspaceError}
          </div>
        </div>
      )}

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
        {moduloBloqueado ? (
          <div className="mx-auto max-w-xl rounded-2xl border border-amber-200 bg-amber-50 p-6 text-center">
            <h2 className="text-base font-bold text-amber-900">
              {ROTULOS_DOS_MODULOS[moduloBloqueado]} não está disponível para esta empresa
            </h2>
            <p className="mt-2 text-sm text-amber-800">
              Este módulo não está ligado no plano da empresa. Fale com o administrador da plataforma para ativá-lo.
            </p>
          </div>
        ) : (
          <Outlet />
        )}
      </main>

      <footer className="border-t border-gray-200 bg-white md:rounded-b-[25px] py-4 text-center text-xs text-gray-500">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 px-4 sm:flex-row">
          <span>Nech Flow · Atendimento com IA para várias empresas</span>
          <span>Dúvida → Entendimento → Necessidade → Solução → Confiança → Conversão</span>
        </div>
      </footer>
    </AppShell>
  );
}
