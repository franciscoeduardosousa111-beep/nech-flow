import React from 'react';
import { Link } from '@tanstack/react-router';
import { ArrowRight, BookOpenCheck, MessageSquare, UserPlus } from 'lucide-react';
import type { BusinessConfig } from '../../types';
import { knowledgeProgress } from '../../app/assistantOverview';
import { StatCard } from '../ui/StatCard';
import { Badge } from '../ui/custom/Badge';
import { Card } from '../ui/custom/Card';

interface AssistantOverviewProps {
  businessConfig: BusinessConfig;
  /** Total de conversas da empresa; null quando não há empresa aberta. */
  conversationsCount: number | null;
  /** Contatos captados pelo atendente; null quando não há empresa aberta. */
  leadsCount: number | null;
}

const SHORTCUTS: Array<{ to: string; title: string; text: string }> = [
  { to: '/negocio', title: 'Configuração', text: 'Ensine ao atendente o que ele precisa saber sobre o seu negócio.' },
  { to: '/simulador', title: 'Simulador', text: 'Converse com o atendente como se fosse um cliente.' },
  { to: '/objecoes', title: 'Objeções', text: 'Teste como ele responde às dúvidas que travam a venda.' },
  { to: '/prompt', title: 'Prompt', text: 'Veja o prompt completo e as integrações.' },
];

/** Visão geral do Atendente IA. Só mostra números que existem de verdade. */
export function AssistantOverview({ businessConfig, conversationsCount, leadsCount }: AssistantOverviewProps) {
  const progress = knowledgeProgress(businessConfig);
  const tom = businessConfig.tomDeVoz && businessConfig.tomDeVoz.trim() ? businessConfig.tomDeVoz.trim() : 'Não definido';

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard
          label="Conversas"
          value={conversationsCount === null ? '—' : conversationsCount}
          note="Total registrado na empresa"
          icon={<MessageSquare className="h-[18px] w-[18px]" />}
          tone="info"
        />
        <StatCard
          label="Contatos captados"
          value={leadsCount === null ? '—' : leadsCount}
          note="Salvos pelo atendente"
          icon={<UserPlus className="h-[18px] w-[18px]" />}
          tone="success"
        />
        <StatCard
          label="Base de conhecimento"
          value={`${progress.filled} de ${progress.total}`}
          note="Campos essenciais preenchidos"
          icon={<BookOpenCheck className="h-[18px] w-[18px]" />}
          tone={progress.missing.length === 0 ? 'brand' : 'warning'}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card className="!p-5">
          <h3 className="text-sm font-semibold text-gray-900">Seu atendente</h3>
          <dl className="mt-3 space-y-2 text-sm">
            <div className="flex items-center justify-between gap-3">
              <dt className="text-gray-500">Negócio</dt>
              <dd className="truncate font-medium text-gray-900">{businessConfig.nomeEmpresa || 'Sem nome'}</dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-gray-500">Tom de voz</dt>
              <dd className="font-medium text-gray-900">{tom}</dd>
            </div>
          </dl>

          <div className="mt-4 border-t border-gray-100 pt-4">
            {progress.missing.length === 0 ? (
              <p className="text-sm text-gray-600">Os campos essenciais da base de conhecimento estão preenchidos.</p>
            ) : (
              <>
                <p className="mb-2 text-sm text-gray-600">Ainda faltam estes campos na base de conhecimento:</p>
                <div className="flex flex-wrap gap-2">
                  {progress.missing.map((label) => (
                    <span key={label}>
                      <Badge tone="warning">{label}</Badge>
                    </span>
                  ))}
                </div>
              </>
            )}
          </div>
        </Card>

        <Card className="!p-5">
          <h3 className="text-sm font-semibold text-gray-900">Atalhos</h3>
          <ul className="mt-3 divide-y divide-gray-100">
            {SHORTCUTS.map((item) => (
              <li key={item.to}>
                <Link
                  to={item.to as never}
                  className="group flex items-center justify-between gap-3 py-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                >
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold text-gray-900">{item.title}</span>
                    <span className="block text-xs text-gray-500">{item.text}</span>
                  </span>
                  <ArrowRight className="h-4 w-4 shrink-0 text-gray-400 group-hover:text-indigo-700" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  );
}
