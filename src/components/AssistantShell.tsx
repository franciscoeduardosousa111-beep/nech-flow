import React from 'react';
import { useNavigate, useRouterState } from '@tanstack/react-router';
import { PageHeading } from './ui/custom/PageHeading';
import { Tabs } from './ui/custom/Tabs';
import { ASSISTANT_TABS, assistantTabFor, assistantTabPath } from '../app/assistantTabs';

const TAB_ITEMS = ASSISTANT_TABS.map((tab) => ({ id: tab.id, label: tab.label }));

/** Cabeçalho "Atendente IA" com as cinco abas, em volta de cada tela. Cada aba é uma rota própria. */
export function AssistantShell({ children }: { children: React.ReactNode }) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const navigate = useNavigate();
  const active = assistantTabFor(pathname);

  const handleChange = (id: string) => {
    const to = assistantTabPath(id);
    if (!to || id === active) return;
    void navigate({ to: to as never });
  };

  return (
    <section className="space-y-5">
      <PageHeading title="Atendente IA" subtitle="Seu atendente, do jeito do seu negócio" />

      <div className="overflow-x-auto">
        <Tabs
          items={TAB_ITEMS}
          activeId={active}
          onChange={handleChange}
          ariaLabel="Seções do Atendente IA"
          className="min-w-max"
        />
      </div>

      <div role="tabpanel" id={`panel-${active}`} aria-labelledby={`tab-${active}`}>
        {children}
      </div>
    </section>
  );
}
