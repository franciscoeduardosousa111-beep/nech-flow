import React from 'react';
import { Outlet } from '@tanstack/react-router';
import {
  ChevronDown,
  Lock,
  Crown,
  Building2,
  LayoutDashboard,
  Inbox,
  KanbanSquare,
  MessageSquare,
  BookOpen,
  ShieldCheck,
  FileText,
  Globe,
  Landmark,
  UserCog,
  Settings,
  Users,
  CalendarDays,
} from 'lucide-react';
import { NICHE_PRESETS } from '../data/presets';
import { useSession } from './SessionProvider';
import { useVertical } from '../hooks/useVertical';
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

  const nav: NavItem[] = [
    { label: 'Indicadores', to: '/', group: 'Visão geral', icon: <LayoutDashboard className={iconClass} /> },
    { label: 'Mensagens', to: '/mensagens', group: 'Atendimento', icon: <Inbox className={iconClass} /> },
    { label: verticalData.rotulos.clientes, to: '/clientes', group: 'Atendimento', icon: <Users className={iconClass} /> },
    { label: verticalData.rotulos.agenda, to: '/agenda', group: 'Atendimento', icon: <CalendarDays className={iconClass} /> },
    {
      label: 'Vendas',
      to: '/vendas',
      group: 'Atendimento',
      icon: <KanbanSquare className={iconClass} />,
      badge: activeLeads.length,
    },
    { label: 'Simulador', to: '/simulador', group: 'Atendente IA', icon: <MessageSquare className={iconClass} /> },
    { label: 'Base de conhecimento', to: '/negocio', group: 'Atendente IA', icon: <BookOpen className={iconClass} /> },
    { label: 'Quebra de objeções', to: '/objecoes', group: 'Atendente IA', icon: <ShieldCheck className={iconClass} /> },
    { label: 'Prompt e API', to: '/prompt', group: 'Atendente IA', icon: <FileText className={iconClass} /> },
    { label: 'Widget do site', to: '/integracoes', group: 'Canais', icon: <Globe className={iconClass} /> },
    ...(isSuperadmin
      ? [{ label: 'Plataforma', to: '/plataforma', group: 'Plataforma', icon: <Landmark className={iconClass} /> }]
      : []),
    { label: 'Dados da empresa', to: '/ajustes', group: 'Conta', icon: <Settings className={iconClass} /> },
    { label: 'Acesso e perfis', to: '/login', group: 'Conta', icon: <UserCog className={iconClass} /> },
  ];

  const selectClass =
    'appearance-none bg-slate-800 hover:bg-slate-700/90 border border-slate-700 text-xs text-white font-semibold rounded-lg pl-3 pr-8 py-2 focus:outline-none focus:border-indigo-500 cursor-pointer shadow-sm';

  const topbar = (
    <>
      {isAuthenticatedWorkspace && activeWorkspace && (
        <span className="hidden text-[11px] text-slate-400 lg:inline">
          {activeWorkspace.company.name} · Perfil: {roleDisplayName(currentWorkspaceRole)}
        </span>
      )}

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
            className={selectClass}
            aria-label="Empresa ativa"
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
          <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
        </div>
      ) : (
        <div className="relative">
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
              <option key={preset.id} value={preset.id} className="bg-slate-900 text-white">
                {preset.nomeEmpresa} ({preset.nicho.split('&')[0]})
              </option>
            ))}
          </select>
          <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
        </div>
      )}

      <button
        type="button"
        onClick={() => setActiveTab('auth')}
        className={`flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors ${
          sessionProfile
            ? 'border-emerald-500/40 bg-emerald-600/20 text-emerald-200 hover:bg-emerald-600/30'
            : 'border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700'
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
        <div className="border-b border-indigo-900 bg-indigo-950 text-indigo-100">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-2 text-xs sm:px-6 lg:px-8">
            <div className="flex items-center gap-2">
              <Building2 className="h-3.5 w-3.5 text-indigo-300" />
              <span className="font-semibold">{activeWorkspace.company.name}</span>
              <span className="text-indigo-300">·</span>
              <span>Nicho: {activeWorkspace.company.niche}</span>
              <span className="text-indigo-300">·</span>
              <span>Papel: {roleDisplayName(currentWorkspaceRole)}</span>
            </div>
            {isSuperadmin && (
              <button
                type="button"
                onClick={() => setActiveTab('central')}
                className="flex cursor-pointer items-center gap-1 font-semibold text-amber-300 hover:text-amber-200"
              >
                <Crown className="h-3.5 w-3.5" /> Voltar ao Painel Central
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
        <Outlet />
      </main>

      <footer className="border-t border-gray-200 bg-white py-4 text-center text-xs text-gray-500">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 px-4 sm:flex-row">
          <span>Nech Flow · Prompt Mestre & Atendimento Multiempresa</span>
          <span>Dúvida → Entendimento → Necessidade → Solução → Confiança → Conversão</span>
        </div>
      </footer>
    </AppShell>
  );
}
