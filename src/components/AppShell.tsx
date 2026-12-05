import React from 'react';
import { Link, useRouterState } from '@tanstack/react-router';
import { Activity, Lock } from 'lucide-react';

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

function NavLink({ item, active }: { item: NavItem; active: boolean; key?: React.Key }) {
  const isLocked = item.locked === true;

  return (
    <Link
      to={item.to as never}
      className={`flex items-center gap-3 rounded-[13px] px-3.5 py-[11px] text-[12px] font-medium transition-colors whitespace-nowrap ${
        isLocked
          ? 'text-slate-500 hover:text-slate-400 cursor-pointer opacity-70'
          : active
            ? 'bg-highlight text-highlight-foreground font-semibold shadow-[0_0_0_1px_rgba(255,255,255,0.15)]'
            : 'text-slate-300 hover:bg-slate-800 hover:text-white'
      }`}
      aria-current={active ? 'page' : undefined}
      aria-disabled={isLocked}
      title={isLocked ? 'Módulo disponível para adicionar' : undefined}
    >
      {isLocked ? (
        <Lock className="h-4 w-4 flex-shrink-0 text-slate-400" strokeWidth={2} aria-hidden="true" />
      ) : (
        item.icon
      )}
      <span className={isLocked ? 'text-slate-500' : undefined}>{item.label}</span>
      {isLocked && (
        <span className="ml-auto text-[10px] font-medium text-slate-500" aria-hidden="true">
          Adicionar
        </span>
      )}
      {item.badge !== undefined && !isLocked && (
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

export function AppShell({ nav, topbar, breadcrumb, children }: AppShellProps) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const groups = groupNav(nav);

  return (
    <div className="flex min-h-screen flex-col bg-gray-100 font-sans text-gray-900 md:flex-row md:gap-3 md:p-3">
      {/* Menu lateral flutuante (telas médias e grandes) */}
      <aside className="sticky top-3 hidden h-[calc(100vh-1.5rem)] w-[220px] shrink-0 flex-col rounded-[26px] bg-slate-900 pt-[25px] px-3 pb-[18px] md:flex">
        <div className="flex h-14 shrink-0 items-center gap-3 px-3">
          <div className="flex h-[35px] w-[35px] items-center justify-center rounded-[12px] bg-highlight text-highlight-foreground">
            <Activity className="h-6 w-6" strokeWidth={2.5} />
          </div>
          <span className="whitespace-nowrap font-display text-[26px] font-semibold leading-none text-white">Nech Flow</span>
        </div>
        <nav className="flex-1 space-y-3 overflow-y-auto" aria-label="Menu principal">
          {groups.map(({ group, items }) => (
            <div key={group || '_'}>
              {group && (
                <p className="px-3.5 pt-3 pb-1.5 text-[9px] font-semibold uppercase tracking-wider text-slate-500">{group}</p>
              )}
              <div className="space-y-1">
                {items.map((item) => (
                  <NavLink key={item.to} item={item} active={isItemActive(pathname, item)} />
                ))}
              </div>
            </div>
          ))}
        </nav>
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
