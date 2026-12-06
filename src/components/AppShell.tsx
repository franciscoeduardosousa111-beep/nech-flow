import React from 'react';
import { Link, useRouterState } from '@tanstack/react-router';
import { Activity, Lock, PanelLeftClose, PanelLeftOpen, Sparkles } from 'lucide-react';
import { CHAVE_MENU_RECOLHIDO, interpretarMenuRecolhido, separarRodape } from '../app/sidebarFooter';

export type NavItem = {
  label: string;
  to: string;
  group?: string;
  icon?: React.ReactNode;
  badge?: number;
  /** Outros caminhos em que este item também fica marcado como ativo. */
  match?: string[];
  /** Quando true, o item aparece com cadeado e visual apagado (módulo disponível para adicionar). */
  locked?: boolean;
};

interface AppShellProps {
  nav: NavItem[];
  topbar?: React.ReactNode;
  /** Caminho da página (só telas médias e grandes; no celular fica a marca). */
  breadcrumb?: React.ReactNode;
  /** Texto do bloco "Plano" do rodapé (dado real da empresa); null/ausente esconde o bloco. */
  planLabel?: string | null;
  children: React.ReactNode;
}

function isActivePath(pathname: string, to: string): boolean {
  const clean = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  return clean === to || (to !== '/' && clean.startsWith(`${to}/`));
}

function isItemActive(pathname: string, item: NavItem): boolean {
  return isActivePath(pathname, item.to) || (item.match ?? []).some((m) => isActivePath(pathname, m));
}

// Agrupa os itens preservando a ordem em que aparecem em `nav`.
function groupNav(nav: NavItem[]): Array<{ group: string; items: NavItem[] }> {
  const groups: Array<{ group: string; items: NavItem[] }> = [];
  for (const item of nav) {
    const name = item.group ?? '';
    let current = groups.find((g) => g.group === name);
    if (!current) {
      current = { group: name, items: [] };
      groups.push(current);
    }
    current.items.push(item);
  }
  return groups;
}

function NavLink({
  item,
  active,
  compact = false,
}: {
  item: NavItem;
  active: boolean;
  /** Menu recolhido: só o ícone aparece (o nome continua para leitores de tela e no balão). */
  compact?: boolean;
  key?: React.Key;
}) {
  const isLocked = item.locked === true;

  return (
    <Link
      to={item.to as never}
      data-tour-nav={item.to}
      className={`flex items-center rounded-[13px] text-[12px] font-medium transition-colors whitespace-nowrap ${
        compact ? 'justify-center px-0 py-[11px]' : 'gap-3 px-3.5 py-[11px]'
      } ${
        isLocked
          ? 'text-slate-500 hover:text-slate-400 cursor-pointer opacity-70'
          : active
            ? 'bg-highlight text-highlight-foreground font-semibold shadow-[0_0_0_1px_rgba(255,255,255,0.15)]'
            : 'text-slate-300 hover:bg-slate-800 hover:text-white'
      }`}
      aria-current={active ? 'page' : undefined}
      aria-disabled={isLocked}
      title={
        isLocked
          ? compact
            ? `${item.label} — módulo disponível para adicionar`
            : 'Módulo disponível para adicionar'
          : compact
            ? item.label
            : undefined
      }
    >
      {isLocked ? (
        <Lock className="h-4 w-4 flex-shrink-0 text-slate-400" strokeWidth={2} aria-hidden="true" />
      ) : (
        item.icon
      )}
      <span className={[isLocked ? 'text-slate-500' : '', compact ? 'sr-only' : ''].filter(Boolean).join(' ') || undefined}>
        {item.label}
      </span>
      {isLocked && !compact && (
        <span className="ml-auto text-[10px] font-medium text-slate-500" aria-hidden="true">
          Adicionar
        </span>
      )}
      {item.badge !== undefined && !isLocked && !compact && (
        <span
          className={`ml-auto rounded-full px-1.5 text-[10px] font-semibold ${
            active ? 'bg-highlight-foreground/10' : 'bg-slate-800 text-slate-300'
          }`}
        >
          {item.badge}
        </span>
      )}
    </Link>
  );
}

export function AppShell({ nav, topbar, breadcrumb, planLabel, children }: AppShellProps) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const { principais, rodape } = separarRodape(nav);
  const groups = groupNav(principais);

  // Menu recolhido: preferência deste navegador (se o armazenamento falhar, abre expandido).
  const [recolhido, setRecolhido] = React.useState<boolean>(() => {
    try {
      return typeof window !== 'undefined' && interpretarMenuRecolhido(window.localStorage.getItem(CHAVE_MENU_RECOLHIDO));
    } catch {
      return false;
    }
  });
  const alternarMenu = () => {
    const proximo = !recolhido;
    setRecolhido(proximo);
    try {
      window.localStorage.setItem(CHAVE_MENU_RECOLHIDO, proximo ? '1' : '0');
    } catch {
      // sem armazenamento: vale só até recarregar a página
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-gray-100 font-sans text-gray-900 md:flex-row md:gap-3 md:p-3">
      {/* Menu lateral flutuante (telas médias e grandes) */}
      <aside
        data-recolhido={recolhido ? 'true' : 'false'}
        className={`sticky top-3 hidden h-[calc(100vh-1.5rem)] shrink-0 flex-col rounded-[26px] bg-slate-900 pt-[25px] px-3 pb-[18px] transition-[width] duration-200 md:flex ${
          recolhido ? 'w-[76px]' : 'w-[220px]'
        }`}
      >
        <div className={`flex h-14 shrink-0 items-center ${recolhido ? 'justify-center' : 'gap-3 px-3'}`}>
          <div className="flex h-[35px] w-[35px] items-center justify-center rounded-[12px] bg-highlight text-highlight-foreground">
            <Activity className="h-6 w-6" strokeWidth={2.5} />
          </div>
          {!recolhido && (
            <span className="whitespace-nowrap font-display text-[26px] font-semibold leading-none text-white">Nech Flow</span>
          )}
        </div>
        <nav className="flex-1 space-y-3 overflow-y-auto" aria-label="Menu principal">
          {groups.map(({ group, items }) => (
            <div key={group || '_'}>
              {group &&
                (recolhido ? (
                  <div className="mx-3 mb-1 mt-3 border-t border-slate-800" aria-hidden="true" />
                ) : (
                  <p className="px-3.5 pt-3 pb-1.5 text-[9px] font-semibold uppercase tracking-wider text-slate-500">{group}</p>
                ))}
              <div className="space-y-1">
                {items.map((item) => (
                  <NavLink key={item.to} item={item} active={isItemActive(pathname, item)} compact={recolhido} />
                ))}
              </div>
            </div>
          ))}
        </nav>

        {/* Rodapé do menu: Central de ajuda, Recolher menu e Plano */}
        <div className="shrink-0 pt-3">
          {rodape.map((item) => (
            <NavLink key={item.to} item={item} active={isItemActive(pathname, item)} compact={recolhido} />
          ))}
          <button
            type="button"
            onClick={alternarMenu}
            aria-expanded={!recolhido}
            title={recolhido ? 'Expandir menu' : 'Recolher menu'}
            className={`mt-1 flex w-full cursor-pointer items-center rounded-[13px] py-[11px] text-[12px] font-medium text-slate-300 transition-colors hover:bg-slate-800 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-highlight ${
              recolhido ? 'justify-center px-0' : 'gap-3 px-3.5'
            }`}
          >
            {recolhido ? (
              <PanelLeftOpen className="h-[17px] w-[17px] flex-shrink-0" aria-hidden="true" />
            ) : (
              <PanelLeftClose className="h-[17px] w-[17px] flex-shrink-0" aria-hidden="true" />
            )}
            <span className={recolhido ? 'sr-only' : undefined}>{recolhido ? 'Expandir menu' : 'Recolher menu'}</span>
          </button>
          {planLabel && !recolhido && (
            <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-800 px-3 py-3 text-[10px] text-slate-500">
              <span className="min-w-0">{planLabel}</span>
              <Sparkles className="h-[13px] w-[13px] shrink-0" aria-hidden="true" />
            </div>
          )}
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col bg-gray-50 md:rounded-[26px] md:border md:border-gray-200">
        {/* Barra superior; no celular traz a marca e o menu em linha rolável */}
        <header className="sticky top-0 z-40 border-b border-gray-200 bg-white md:rounded-t-[25px]">
          <div className="flex min-h-16 flex-wrap items-center justify-between gap-x-3 gap-y-2 px-4 py-2 sm:px-6 md:min-h-[76px] md:px-8">
            <span className="font-display text-lg font-semibold text-gray-900 md:hidden">Nech Flow</span>
            {breadcrumb && <div className="hidden min-w-0 md:block">{breadcrumb}</div>}
            <div className="ml-auto flex min-w-0 max-w-full flex-wrap items-center justify-end gap-2">{topbar}</div>
          </div>
          <nav
            className="no-scrollbar flex gap-1 overflow-x-auto bg-slate-900 px-3 py-1.5 md:hidden"
            aria-label="Menu principal (celular)"
          >
            {nav.map((item) => (
              <NavLink key={item.to} item={item} active={isItemActive(pathname, item)} />
            ))}
          </nav>
        </header>

        {children}
      </div>
    </div>
  );
}
