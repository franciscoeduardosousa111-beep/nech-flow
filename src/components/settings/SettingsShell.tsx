import React from 'react';
import { useNavigate, useRouterState } from '@tanstack/react-router';
import { useSession } from '../../app/SessionProvider';
import { PageHeading } from '../ui/custom/PageHeading';
import { Tabs } from '../ui/custom/Tabs';

function isActive(pathname: string, to: string): boolean {
  const clean = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  return clean === to || clean.startsWith(`${to}/`);
}

/** Cabeçalho "Ajustes" com as abas Empresa, Equipe, Contas, Catálogo, Tabelas de preço e Questionários, em volta de cada tela. */
export function SettingsShell({ children }: { children: React.ReactNode }) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const navigate = useNavigate();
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

  // Cada aba é uma rota própria: o id da aba é o próprio endereço.
  const active = tabs.find((tab) => isActive(pathname, tab.to))?.to ?? '/ajustes';

  const handleChange = (to: string) => {
    if (to === active) return;
    if (!tabs.some((tab) => tab.to === to)) return;
    void navigate({ to: to as never });
  };

  return (
    <section className="space-y-5">
      <PageHeading title="Ajustes" subtitle="Seu negócio, do seu jeito" />

      <div className="overflow-x-auto">
        <Tabs
          items={tabs.map((tab) => ({ id: tab.to, label: tab.label }))}
          activeId={active}
          onChange={handleChange}
          ariaLabel="Seções de Ajustes"
          className="min-w-max"
        />
      </div>

      <div role="tabpanel">{children}</div>
    </section>
  );
}
