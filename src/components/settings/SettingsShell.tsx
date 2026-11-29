import React from 'react';
import { Link, useRouterState } from '@tanstack/react-router';
import { useSession } from '../../app/SessionProvider';

function isActive(pathname: string, to: string): boolean {
  const clean = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  return clean === to || clean.startsWith(`${to}/`);
}

/** Cabeçalho "Ajustes" com as abas Empresa, Equipe, Contas, Catálogo, Tabelas de preço e Questionários, em volta de cada tela. */
export function SettingsShell({ children }: { children: React.ReactNode }) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const { isAuthenticatedWorkspace, currentWorkspaceRole } = useSession();

  // A aba Equipe só aparece para quem pode gerenciar a equipe (administrador da empresa ou superadmin).
  const canSeeTeam =
    isAuthenticatedWorkspace && (currentWorkspaceRole === 'company_admin' || currentWorkspaceRole === 'superadmin_nech');

  // A aba Contas segue a mesma regra: só administrador da empresa ou superadmin.
  const canSeeAccounts = canSeeTeam;

  // Catálogo e Tabelas de preço também: só administrador da empresa ou superadmin.
  const canSeeCatalog = canSeeTeam;

  // Questionários: mesma regra (só administrador cria modelo; atendente vê/usa na ficha).
  const canSeeQuestionnaires = canSeeTeam;

  const tabs: Array<{ label: string; to: string }> = [
    { label: 'Empresa', to: '/ajustes' },
    ...(canSeeTeam ? [{ label: 'Equipe', to: '/equipe' }] : []),
    ...(canSeeAccounts ? [{ label: 'Contas', to: '/contas' }] : []),
    ...(canSeeCatalog ? [{ label: 'Catálogo', to: '/catalogo' }] : []),
    ...(canSeeCatalog ? [{ label: 'Tabelas de preço', to: '/tabelas' }] : []),
    ...(canSeeQuestionnaires ? [{ label: 'Questionários', to: '/questionarios' }] : []),
  ];

  return (
    <section className="space-y-5">
      <div>
        <p className="text-xs font-medium text-gray-500">Seu negócio, do seu jeito</p>
        <h2 className="font-display text-3xl font-bold text-gray-900">Ajustes</h2>
      </div>

      <nav aria-label="Seções de Ajustes" className="flex flex-wrap gap-1 border-b border-gray-200">
        {tabs.map((tab) => {
          const active = isActive(pathname, tab.to);
          return (
            <Link
              key={tab.to}
              to={tab.to as never}
              aria-current={active ? 'page' : undefined}
              className={`-mb-px border-b-2 px-4 py-2.5 text-sm font-semibold ${
                active ? 'border-indigo-600 text-indigo-700' : 'border-transparent text-gray-500 hover:text-gray-800'
              }`}
            >
              {tab.label}
            </Link>
          );
        })}
      </nav>

      <div>{children}</div>
    </section>
  );
}