import React from 'react';
import { Link, useRouterState } from '@tanstack/react-router';

export type NavItem = {
  label: string;
  to: string;
  group?: string;
  icon?: React.ReactNode;
  badge?: number;
};

interface AppShellProps {
  nav: NavItem[];
  topbar?: React.ReactNode;
  children: React.ReactNode;
}

function isActivePath(pathname: string, to: string): boolean {
  const clean = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  return clean === to || (to !== '/' && clean.startsWith(`${to}/`));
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
  return (
    <Link
      to={item.to as never}
      className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
        active
          ? 'bg-indigo-600/20 text-indigo-200'
          : 'text-slate-300 hover:bg-slate-800 hover:text-white'
      }`}
      aria-current={active ? 'page' : undefined}
    >
      {item.icon}
      <span>{item.label}</span>
      {item.badge !== undefined && (
        <span className="ml-auto rounded-full bg-slate-800 px-1.5 text-[10px] font-normal text-slate-300">
          {item.badge}
        </span>
      )}
    </Link>
  );
}

export function AppShell({ nav, topbar, children }: AppShellProps) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const groups = groupNav(nav);

  return (
    <div className="flex min-h-screen flex-col bg-[#F3F4F6] text-gray-900 font-sans md:flex-row">
      {/* Menu lateral (telas médias e grandes) */}
      <aside className="hidden w-60 shrink-0 flex-col border-r border-slate-700/80 bg-[#1E293B] md:flex">
        <div className="flex h-16 items-center gap-3 px-4">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-600 text-white shadow-sm">
            <span className="text-sm font-black tracking-wider">NF</span>
          </div>
          <span className="font-display text-lg font-semibold tracking-tight text-white">Nech Flow</span>
        </div>
        <nav className="flex-1 space-y-4 overflow-y-auto px-3 pb-6" aria-label="Menu principal">
          {groups.map(({ group, items }) => (
            <div key={group || '_'}>
              {group && (
                <p className="px-3 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-500">{group}</p>
              )}
              <div className="space-y-0.5">
                {items.map((item) => (
                  <NavLink key={item.to} item={item} active={isActivePath(pathname, item.to)} />
                ))}
              </div>
            </div>
          ))}
        </nav>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Barra superior; no celular traz a marca e o menu em linha rolável */}
        <header className="sticky top-0 z-40 border-b border-slate-700/80 bg-[#1E293B] shadow-md">
          <div className="flex min-h-16 items-center justify-between gap-3 px-4 sm:px-6">
            <span className="font-display text-base font-semibold text-white md:hidden">Nech Flow</span>
            <div className="ml-auto flex flex-wrap items-center justify-end gap-2">{topbar}</div>
          </div>
          <nav
            className="no-scrollbar flex gap-1 overflow-x-auto border-t border-slate-700/60 px-3 py-1 md:hidden"
            aria-label="Menu principal (celular)"
          >
            {nav.map((item) => (
              <NavLink key={item.to} item={item} active={isActivePath(pathname, item.to)} />
            ))}
          </nav>
        </header>

        {children}
      </div>
    </div>
  );
}
