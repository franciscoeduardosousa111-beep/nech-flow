import React, { useMemo, useState } from 'react';
import { ChevronDown, LifeBuoy, Search } from 'lucide-react';
import { useSession } from '../../app/SessionProvider';
import { HELP_FAQS, HELP_TOPICS, audienceAllowed, matchesHelpQuery } from '../../lib/helpContent';

const inputClass =
  'w-full rounded-xl border border-gray-200 bg-white py-2.5 pl-9 pr-3 text-sm text-gray-900 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500';

export function HelpPanel() {
  const { isAuthenticatedWorkspace, currentWorkspaceRole } = useSession();
  const [query, setQuery] = useState('');
  const [openTopic, setOpenTopic] = useState<string | null>(null);

  // Mesmas regras do menu: Financeiro para administrador e atendente; Equipe para administrador.
  const canSeeFinance =
    isAuthenticatedWorkspace &&
    (currentWorkspaceRole === 'company_admin' ||
      currentWorkspaceRole === 'company_agent' ||
      currentWorkspaceRole === 'superadmin_nech');
  const canSeeTeam =
    isAuthenticatedWorkspace && (currentWorkspaceRole === 'company_admin' || currentWorkspaceRole === 'superadmin_nech');

  const topics = useMemo(
    () =>
      HELP_TOPICS.filter(
        (t) =>
          audienceAllowed(t.audience, canSeeFinance, canSeeTeam) &&
          matchesHelpQuery(`${t.title} ${t.summary} ${t.steps.join(' ')}`, query)
      ),
    [canSeeFinance, canSeeTeam, query]
  );

  const faqs = useMemo(
    () =>
      HELP_FAQS.filter(
        (f) =>
          audienceAllowed(f.audience, canSeeFinance, canSeeTeam) &&
          matchesHelpQuery(`${f.question} ${f.answer}`, query)
      ),
    [canSeeFinance, canSeeTeam, query]
  );

  const empty = topics.length === 0 && faqs.length === 0;

  return (
    <section className="space-y-5">
      <div>
        <p className="text-xs font-medium text-gray-500">Como usar cada parte do Nech Flow</p>
        <h2 className="font-display text-3xl font-bold text-gray-900">Ajuda</h2>
      </div>

      <div className="relative max-w-md">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Buscar na ajuda"
          aria-label="Buscar na ajuda"
          className={inputClass}
        />
      </div>

      {empty && (
        <div className="rounded-3xl border border-gray-200 bg-white p-6 shadow-sm">
          <div className="flex items-start gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
              <LifeBuoy className="h-6 w-6" />
            </div>
            <div>
              <p className="text-sm font-bold text-gray-900">Nada encontrado para essa busca</p>
              <p className="mt-1 text-xs text-gray-500">Tente outra palavra, por exemplo "caixa", "cliente" ou "agenda".</p>
            </div>
          </div>
        </div>
      )}

      {topics.length > 0 && (
        <div className="rounded-3xl border border-gray-200 bg-white p-6 shadow-sm">
          <h3 className="font-display text-lg font-bold text-gray-900">Guias por área</h3>
          <div className="mt-3 divide-y divide-gray-100">
            {topics.map((topic) => {
              const isOpen = openTopic === topic.id || query.trim() !== '';
              return (
                <div key={topic.id} className="py-1">
                  <button
                    type="button"
                    onClick={() => setOpenTopic(openTopic === topic.id ? null : topic.id)}
                    aria-expanded={isOpen}
                    className="flex w-full items-center justify-between gap-3 py-3 text-left"
                  >
                    <span>
                      <span className="block text-sm font-bold text-gray-900">{topic.title}</span>
                      <span className="block text-xs text-gray-500">{topic.summary}</span>
                    </span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-gray-500 transition-transform ${isOpen ? 'rotate-180' : ''}`}
                    />
                  </button>
                  {isOpen && (
                    <ol className="mb-3 list-decimal space-y-1.5 pl-9 pr-2 text-sm text-gray-700">
                      {topic.steps.map((step) => (
                        <li key={step}>{step}</li>
                      ))}
                    </ol>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {faqs.length > 0 && (
        <div className="rounded-3xl border border-gray-200 bg-white p-6 shadow-sm">
          <h3 className="font-display text-lg font-bold text-gray-900">Perguntas frequentes</h3>
          <dl className="mt-3 space-y-4">
            {faqs.map((faq) => (
              <div key={faq.id}>
                <dt className="text-sm font-bold text-gray-900">{faq.question}</dt>
                <dd className="mt-1 text-sm text-gray-700">{faq.answer}</dd>
              </div>
            ))}
          </dl>
        </div>
      )}
    </section>
  );
}
