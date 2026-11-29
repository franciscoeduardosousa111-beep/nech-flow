import React from 'react';
import { Link, useRouterState } from '@tanstack/react-router';

// As quatro telas do Atendente IA continuam sendo rotas próprias; esta barra só liga uma à outra.
const ASSISTANT_TABS: Array<{ label: string; to: string }> = [
  { label: 'Simulador', to: '/simulador' },
  { label: 'Base de conhecimento', to: '/negocio' },
  { label: 'Quebra de objeções', to: '/objecoes' },
  { label: 'Prompt e API', to: '/prompt' },
];

function isActive(pathname: string, to: string): boolean {
  const clean = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  return clean === to || clean.startsWith(`${to}/`);
}

/** Cabeçalho "Atendente IA" com as abas, em volta de cada uma das quatro telas. */
export function AssistantShell({ children }: { children: React.ReactNode }) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  return (
    <section className="space-y-5">
      <div>
        <p className="text-xs font-medium text-gray-500">Seu atendente, do jeito do seu negócio</p>
        <h2 className="font-display text-3xl font-bold text-gray-900">Atendente IA</h2>
      </div>

      <nav aria-label="Seções do Atendente IA" className="flex flex-wrap gap-1 border-b border-gray-200">
        {ASSISTANT_TABS.map((tab) => {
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
