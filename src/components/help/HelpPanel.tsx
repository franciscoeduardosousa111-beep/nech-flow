import React, { useMemo, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { useSession } from '../../app/SessionProvider';
import { Badge } from '../ui/custom/Badge';
import { Card } from '../ui/custom/Card';
import { EmptyState } from '../ui/custom/EmptyState';
import { PageHeading, SectionHeading } from '../ui/custom/PageHeading';
import { SearchInput } from '../ui/custom/SearchInput';
import { HELP_FAQS, HELP_TOPICS, audienceAllowed, matchesHelpQuery } from '../../lib/helpContent';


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
      <PageHeading title="Central de ajuda" subtitle="Como usar cada parte do Nech Flow" />

      <SearchInput placeholder="Buscar na ajuda" value={query} onChange={setQuery} />

      {empty && (
        <Card className="!p-6">
          <EmptyState
            icon="search"
            title="Nada encontrado para essa busca"
            description='Tente outra palavra, por exemplo "caixa", "cliente" ou "agenda".'
            className="!py-6"
          />
        </Card>
      )}

      {topics.length > 0 && (
        <Card className="!p-6">
          <SectionHeading title="Guias por área" action={<Badge tone="muted">{`${topics.length} guias`}</Badge>} />
          <div className="mt-3 divide-y divide-gray-100">
            {topics.map((topic) => {
              const isOpen = openTopic === topic.id || query.trim() !== '';
              return (
                <div key={topic.id} className="py-1">
                  <button
                    type="button"
                    onClick={() => setOpenTopic(openTopic === topic.id ? null : topic.id)}
                    aria-expanded={isOpen}
                    className="flex w-full items-center justify-between gap-3 rounded-[12px] py-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                  >
                    <span>
                      <span className="block text-sm font-semibold text-gray-900">{topic.title}</span>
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
        </Card>
      )}

      {faqs.length > 0 && (
        <Card className="!p-6">
          <SectionHeading title="Perguntas frequentes" />
          <dl className="mt-3 space-y-4">
            {faqs.map((faq) => (
              <div key={faq.id}>
                <dt className="text-sm font-semibold text-gray-900">{faq.question}</dt>
                <dd className="mt-1 text-sm text-gray-700">{faq.answer}</dd>
              </div>
            ))}
          </dl>
        </Card>
      )}
    </section>
  );
}
