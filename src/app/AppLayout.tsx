import React from 'react';
import { Outlet, useRouterState, useNavigate } from '@tanstack/react-router';
import {
  Bot,
  ChevronDown,
  Lock,
  Crown,
  Building2,
  LayoutDashboard,
  Landmark,
  UserCog,
  Settings,
  Users,
  CalendarDays,
  Wallet,
  Package,
  LifeBuoy,
  RotateCcw,
  LogOut,
  AlertTriangle,
  TrendingUp,
  MessageSquare,
  Plug,
} from 'lucide-react';
import { NICHE_PRESETS } from '../data/presets';
import { useSession } from './SessionProvider';
import { useVertical } from '../hooks/useVertical';
import { TourProvider } from '../components/onboarding/TourProvider';
import { TourInvite } from '../components/onboarding/TourInvite';
import { verticals, temModulo, ModuloVertical, ROTULOS_DOS_MODULOS, VerticalDefinition, VerticalKey } from '../config/verticals';
import { moduloDaRota } from '../lib/moduleRoutes';
import { buildCompanySelectorOptions, shouldShowCompanySelector } from '../lib/companySelector';
import { AppShell, type NavItem } from '../components/AppShell';
import { DiagnosticoDemo, estadoDoModuloNaDemo, modulosBloqueadosDaDemo, modulosDoMenuNaDemo } from '../demo/demoSession';
import { ordenarMenu } from './navOrder';
import { tituloDaRota } from './breadcrumbTitle';
import { rotuloDoPlano } from './sidebarFooter';
import { Breadcrumb } from '../components/topbar/Breadcrumb';
import { NotificationsButton } from '../components/topbar/NotificationsButton';
import { UserMenu } from '../components/topbar/UserMenu';
import { Badge } from '../components/ui/custom/Badge';
import { ModuloBloqueadoDemo } from '../demo/ModuloBloqueadoDemo';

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
    demoDiagnostico,
    isDemoDiagnostico,
    sairDaDemonstracao,
    handleLogout,
  } = useSession();

  const navigate = useNavigate();
  const isSuperadmin = sessionProfile?.globalRole === 'superadmin_nech';
  const { data: verticalData, key: verticalKey } = useVertical();
  const pathname = useRouterState({ select: (state) => state.location.pathname });

  // No modo demo pós-diagnóstico, calcula o estado do módulo da rota atual
  const moduloDaRotaAtual = moduloDaRota(pathname);
  const estadoModuloRota = isDemoDiagnostico && demoDiagnostico && moduloDaRotaAtual
    ? estadoDoModuloNaDemo(demoDiagnostico, moduloDaRotaAtual)
    : 'ativo';

  // Tela de um módulo desligado: só bloqueia em empresa real aberta.
  const moduloBloqueadoEmpresa = (() => {
    if (!isAuthenticatedWorkspace) return null;
    const modulo = moduloDaRota(pathname);
    return modulo && !temModulo(verticalData, modulo) ? modulo : null;
  })();

  // Constrói o menu de navegação e aplica ordenação fixa
  const nav = ordenarMenu(buildNav({
    verticalData,
    activeLeads,
    isAuthenticatedWorkspace,
    currentWorkspaceRole,
    isSuperadmin,
    isDemoDiagnostico,
    demoDiagnostico,
    verticalKey,
    modulosDoMenuNaDemo: isDemoDiagnostico && demoDiagnostico ? modulosDoMenuNaDemo(demoDiagnostico) : null,
  }));

  const selectClass =
    'appearance-none max-w-[9rem] sm:max-w-[22rem] truncate bg-gray-50 hover:bg-gray-100 border border-gray-200 text-xs text-gray-900 font-semibold rounded-xl pl-3 pr-8 py-2 focus:outline-none focus:border-indigo-500 cursor-pointer';

  const topbar = buildTopbar({
    isAuthenticatedWorkspace,
    activeWorkspace,
    sessionProfile,
    currentWorkspaceRole,
    isSuperadmin,
    sandboxBusinessConfig,
    setSandboxBusinessConfig,
    setActiveTab,
    roleDisplayName,
    isDemoDiagnostico,
    demoDiagnostico,
    verticalKey,
    sairDaDemonstracao,
    activeCompanyId,
    setActiveCompanyId,
    setActiveWorkspace,
    handleOpenCompanyWorkspace,
    navigate,
    selectClass,
    handleLogout,
  });

  return (
    <TourProvider>
    <AppShell
      nav={nav}
      topbar={topbar}
      breadcrumb={<Breadcrumb title={tituloDaRota(pathname, verticalData.rotulos)} />}
      planLabel={isAuthenticatedWorkspace && activeWorkspace ? rotuloDoPlano(activeWorkspace.company) : null}
    >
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

      {/* Banner de demonstração (apenas no modo demo pós-diagnóstico) */}
      {isDemoDiagnostico && (
        <div className="border-b border-amber-200 bg-amber-50 text-amber-800">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-4 py-1.5 text-xs sm:px-6 lg:px-8">
            <div className="flex items-center gap-1.5">
              <AlertTriangle className="h-3.5 w-3.5 flex-shrink-0" strokeWidth={2} />
              <span className="font-medium">Você está vendo uma demonstração com dados fictícios. Nada aqui é salvo.</span>
            </div>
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
        <TourInvite />
        {/* Empresa real: módulo não licenciado */}
        {moduloBloqueadoEmpresa ? (
          <div className="mx-auto max-w-xl rounded-2xl border border-amber-200 bg-amber-50 p-6 text-center">
            <h2 className="text-base font-bold text-amber-900">
              {ROTULOS_DOS_MODULOS[moduloBloqueadoEmpresa]} não está disponível para esta empresa
            </h2>
            <p className="mt-2 text-sm text-amber-800">
              Este módulo não está ligado no plano da empresa. Fale com o administrador da plataforma para ativá-lo.
            </p>
          </div>
        ) : (
          // Demo: módulo bloqueado (não recomendado mas existe no setor)
          isDemoDiagnostico && estadoModuloRota === 'bloqueado' && moduloDaRotaAtual ? (
            <ModuloBloqueadoDemo modulo={moduloDaRotaAtual} setor={verticalKey} />
          ) : (
            // Demo: módulo fora do setor (alguém digitou a URL)
            isDemoDiagnostico && estadoModuloRota === 'fora_do_setor' ? (
              <ModuloForaDoSetorDemo />
            ) : (
              // Normal: renderiza a página
              <Outlet />
            )
          )
        )}
      </main>

      <footer className="border-t border-gray-200 bg-white md:rounded-b-[25px] py-4 text-center text-xs text-gray-500">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 px-4 sm:flex-row">
          <span>Nech Flow · Atendimento com IA para várias empresas</span>
          <span>Dúvida → Entendimento → Necessidade → Solução → Confiança → Conversão</span>
        </div>
      </footer>
    </AppShell>
    </TourProvider>
  );
}

// ============================================================================
// Helpers para construir o menu e a topbar
// ============================================================================

interface BuildNavParams {
  verticalData: VerticalDefinition;
  activeLeads: import('../types').LeadItem[];
  isAuthenticatedWorkspace: boolean;
  currentWorkspaceRole: string | null;
  isSuperadmin: boolean;
  isDemoDiagnostico: boolean;
  demoDiagnostico: DiagnosticoDemo | null;
  verticalKey: VerticalKey;
  modulosDoMenuNaDemo: Array<{ modulo: ModuloVertical; locked: boolean }> | null;
}

function buildNav({
  verticalData,
  activeLeads,
  isAuthenticatedWorkspace,
  currentWorkspaceRole,
  isSuperadmin,
  isDemoDiagnostico,
  demoDiagnostico,
  verticalKey,
  modulosDoMenuNaDemo,
}: BuildNavParams): NavItem[] {
  const canReadFinance = isAuthenticatedWorkspace && (
    currentWorkspaceRole === 'company_admin' ||
    currentWorkspaceRole === 'company_agent' ||
    currentWorkspaceRole === 'superadmin_nech'
  );

  // No modo demo pós-diagnóstico, Financeiro e Estoque aparecem SEM login
  const showFinanceiroDemo = isDemoDiagnostico && temModulo(verticalData, 'financeiro');
  const showEstoqueDemo = isDemoDiagnostico && temModulo(verticalData, 'financeiro');

  // MODO DEMO: usa modulosDoMenuNaDemo (calculado em demoSession.ts)
  // MODO EMPRESA REAL: usa temModulo(verticalData, ...) e canReadFinance
  const isDemoMode = isDemoDiagnostico && demoDiagnostico && modulosDoMenuNaDemo;

  const nav: NavItem[] = [
    { label: 'Indicadores', to: '/', group: 'Início', icon: <LayoutDashboard className={iconClass} /> },
  ];

  if (isDemoMode) {
    // ========== MODO DEMONSTRAÇÃO ==========
    // Cada item vem de modulosDoMenuNaDemo (um por módulo do setor, com locked correto)
    for (const { modulo, locked } of modulosDoMenuNaDemo) {
      switch (modulo) {
        case 'mensagens': {
          nav.push({ label: 'Mensagens', to: '/mensagens', group: 'Relacionamento', icon: <MessageSquare className={iconClass} />, locked });
          break;
        }
        case 'clientes': {
          nav.push({
            label: verticalData.rotulos.clientes,
            to: '/clientes',
            group: 'Relacionamento',
            icon: <Users className={iconClass} />,
            locked,
          });
          break;
        }
        case 'agenda': {
          nav.push({
            label: verticalData.rotulos.agenda,
            to: '/agenda',
            group: 'Relacionamento',
            icon: <CalendarDays className={iconClass} />,
            locked,
          });
          break;
        }
        case 'vendas': {
          nav.push({
            label: 'Vendas',
            to: '/vendas',
            group: 'Relacionamento',
            icon: <TrendingUp className={iconClass} />,
            badge: activeLeads.length,
            locked,
          });
          break;
        }
        case 'financeiro': {
          // Financeiro e Estoque usam a mesma condição de bloqueio
          nav.push({
            label: 'Financeiro',
            to: '/financeiro',
            group: 'Gestão',
            icon: <Wallet className={iconClass} />,
            locked,
          });
          nav.push({
            label: 'Estoque',
            to: '/estoque',
            group: 'Gestão',
            icon: <Package className={iconClass} />,
            locked,
          });
          break;
        }
        case 'ia': {
          nav.push({
            label: 'Atendente IA',
            to: '/simulador',
            match: ['/atendente-ia', '/negocio', '/objecoes', '/prompt', '/ajuda-ia'],
            group: 'Inteligência Artificial',
            icon: <Bot className={iconClass} />,
            locked,
          });
          break;
        }
      }
    }

    // Canais e integrações, Plataforma, Ajustes continuam escondidos na demo
  } else {
    // ========== EMPRESA REAL / SANDBOX SEM DIAGNÓSTICO ==========
    // Determina quais módulos estão bloqueados (apenas no modo demo - mas aqui não é demo)
    let modulosBloqueados: ModuloVertical[] = [];
    if (isDemoDiagnostico && demoDiagnostico) {
      modulosBloqueados = modulosBloqueadosDaDemo(verticalKey, demoDiagnostico.modulos);
    }
    const bloqueadosSet = new Set(modulosBloqueados);

    // Mensagens
    if (temModulo(verticalData, 'mensagens')) {
      nav.push({ label: 'Mensagens', to: '/mensagens', group: 'Relacionamento', icon: <MessageSquare className={iconClass} /> });
    }

    // Clientes
    if (temModulo(verticalData, 'clientes')) {
      const locked = bloqueadosSet.has('clientes');
      nav.push({
        label: verticalData.rotulos.clientes,
        to: '/clientes',
        group: 'Relacionamento',
        icon: <Users className={iconClass} />,
        locked,
      });
    }

    // Agenda
    if (temModulo(verticalData, 'agenda')) {
      const locked = bloqueadosSet.has('agenda');
      nav.push({
        label: verticalData.rotulos.agenda,
        to: '/agenda',
        group: 'Relacionamento',
        icon: <CalendarDays className={iconClass} />,
        locked,
      });
    }

    // Vendas
    if (temModulo(verticalData, 'vendas')) {
      const locked = bloqueadosSet.has('vendas');
      nav.push({
        label: 'Vendas',
        to: '/vendas',
        group: 'Relacionamento',
        icon: <TrendingUp className={iconClass} />,
        badge: activeLeads.length,
        locked,
      });
    }

    // Financeiro
    if (temModulo(verticalData, 'financeiro') && (canReadFinance || showFinanceiroDemo)) {
      const locked = bloqueadosSet.has('financeiro');
      nav.push({
        label: 'Financeiro',
        to: '/financeiro',
        group: 'Gestão',
        icon: <Wallet className={iconClass} />,
        locked,
      });
    }

    // Estoque (mesmo módulo que Financeiro)
    if (temModulo(verticalData, 'financeiro') && (canReadFinance || showEstoqueDemo)) {
      const locked = bloqueadosSet.has('financeiro');
      nav.push({
        label: 'Estoque',
        to: '/estoque',
        group: 'Gestão',
        icon: <Package className={iconClass} />,
        locked,
      });
    }

    // Atendente IA
    if (temModulo(verticalData, 'ia')) {
      const locked = bloqueadosSet.has('ia');
      nav.push({
        label: 'Atendente IA',
        to: '/simulador',
        match: ['/atendente-ia', '/negocio', '/objecoes', '/prompt', '/ajuda-ia'],
        group: 'Inteligência Artificial',
        icon: <Bot className={iconClass} />,
        locked,
      });
    }

    // Canais e integrações (antes "Widget do site")
    if (temModulo(verticalData, 'mensagens') && !isDemoDiagnostico) {
      nav.push({ label: 'Canais e integrações', to: '/integracoes', group: 'Configurações', icon: <Plug className={iconClass} /> });
    }

    // Plataforma (superadmin)
    if (isSuperadmin && !isDemoDiagnostico) {
      nav.push({ label: 'Plataforma', to: '/plataforma', group: 'Plataforma', icon: <Landmark className={iconClass} /> });
    }

    // Ajustes (não no modo demo)
    if (!isDemoDiagnostico) {
      nav.push({
        label: 'Ajustes',
        to: '/ajustes',
        match: ['/equipe', '/contas', '/catalogo', '/tabelas'],
        group: 'Configurações',
        icon: <Settings className={iconClass} />,
      });
    }
  }

  // Ajuda
  nav.push({ label: 'Ajuda', to: '/ajuda', group: 'Conta', icon: <LifeBuoy className={iconClass} /> });

  return nav;
}

interface BuildTopbarParams {
  isAuthenticatedWorkspace: boolean;
  activeWorkspace: import('../types').CompanyWorkspacePayload | null;
  sessionProfile: import('../types').AuthSessionProfile | null;
  currentWorkspaceRole: string | null;
  isSuperadmin: boolean;
  sandboxBusinessConfig: import('../types').BusinessConfig;
  setSandboxBusinessConfig: (config: import('../types').BusinessConfig) => void;
  setActiveTab: (tab: string) => void;
  roleDisplayName: (role: string | null) => string;
  isDemoDiagnostico: boolean;
  demoDiagnostico: DiagnosticoDemo | null;
  verticalKey: VerticalKey;
  sairDaDemonstracao: () => void;
  activeCompanyId: string | null;
  setActiveCompanyId: (id: string | null) => void;
  setActiveWorkspace: (workspace: import('../types').CompanyWorkspacePayload | null) => void;
  handleOpenCompanyWorkspace: (companyId: string) => void;
  navigate: ReturnType<typeof useNavigate>;
  selectClass: string;
  handleLogout: () => Promise<void>;
}

function buildTopbar({
  isAuthenticatedWorkspace,
  activeWorkspace,
  sessionProfile,
  currentWorkspaceRole,
  isSuperadmin,
  sandboxBusinessConfig,
  setSandboxBusinessConfig,
  setActiveTab,
  roleDisplayName,
  isDemoDiagnostico,
  demoDiagnostico,
  verticalKey,
  sairDaDemonstracao,
  activeCompanyId,
  setActiveCompanyId,
  setActiveWorkspace,
  handleOpenCompanyWorkspace,
  navigate,
  selectClass,
  handleLogout,
}: BuildTopbarParams) {
  // Papel mostrado no menu do usuário (SuperAdmin sem empresa aberta não tem papel de empresa)
  const roleLabel = isSuperadmin
    ? roleDisplayName('superadmin_nech')
    : currentWorkspaceRole
      ? roleDisplayName(currentWorkspaceRole)
      : null;

  return (
    <>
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
          </select>
          <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-gray-500" />
        </div>
      ) : isDemoDiagnostico ? (
        // Topo no modo demo pós-diagnóstico: mostra setor + botões
        <div className="flex items-center gap-2">
          <Badge tone="warning">Dados de exemplo</Badge>
          <span className="hidden text-[11px] text-gray-500 lg:inline flex items-center gap-1.5">
            <Lock className="h-3.5 w-3.5 text-amber-600" strokeWidth={2} />
            <span className="font-medium">Demonstração: {verticals[verticalKey].nome}</span>
          </span>
          <button
            type="button"
            onClick={() => {
              sairDaDemonstracao();
              navigate({ to: '/demonstracao' });
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-50 transition-colors"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Refazer diagnóstico</span>
          </button>
          <button
            type="button"
            onClick={sairDaDemonstracao}
            className="inline-flex items-center gap-1.5 rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-50 transition-colors"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Sair da demonstração</span>
          </button>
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

      {/* Empresa real: setor como texto fixo (o setor é da empresa, não se troca) */}
      {isAuthenticatedWorkspace && activeWorkspace && (
        <span className="hidden text-[11px] text-gray-500 lg:inline">
          Setor: <span className="font-semibold text-gray-700">{verticals[verticalKey].nome}</span>
        </span>
      )}

      {sessionProfile ? (
        // Logado: sino + menu do usuário. O "Sair" usa handleLogout passado por parâmetro (NÃO chama hook no handler)
        <>
          <NotificationsButton />
          <UserMenu
            name={sessionProfile.fullName}
            email={sessionProfile.email}
            roleLabel={roleLabel}
            onAccount={isAuthenticatedWorkspace ? () => navigate({ to: '/ajustes' }) : undefined}
            onLogout={async () => {
              await handleLogout();
              navigate({ to: '/login', replace: true });
            }}
          />
        </>
      ) : (
        // Não logado (sandbox): botão "Entrar" abre painel de auth
        <button
          type="button"
          onClick={() => setActiveTab('auth')}
          className="flex cursor-pointer items-center gap-1.5 rounded-xl border border-gray-200 bg-gray-50 px-3 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-100 transition-colors"
        >
          <Lock className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Entrar</span>
        </button>
      )}
    </>
  );
}

// ============================================================================
// Componentes de fallback para módulos bloqueados/fora do setor
// ============================================================================

function ModuloForaDoSetorDemo() {
  const navigate = useNavigate();
  return (
    <div className="mx-auto max-w-xl rounded-2xl border border-amber-200 bg-amber-50 p-6 text-center">
      <AlertTriangle className="h-12 w-12 mx-auto text-amber-600" strokeWidth={2} />
      <h2 className="mt-4 text-lg font-bold text-amber-900">Este módulo não faz parte deste tipo de negócio</h2>
      <p className="mt-2 text-sm text-amber-800">
        O módulo que você tentou acessar não está disponível para o setor selecionado no diagnóstico.
      </p>
      <button
        type="button"
        onClick={() => navigate({ to: '/' })}
        className="mt-4 inline-flex items-center gap-2 rounded-xl bg-indigo-700 px-6 py-3 text-sm font-semibold text-white hover:bg-indigo-800 transition-colors"
      >
        Voltar aos Indicadores
      </button>
    </div>
  );
}