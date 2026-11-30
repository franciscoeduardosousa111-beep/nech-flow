/**
 * Componente de prévia "Veja como fica na prática" para a página /demonstracao.
 * Somente leitura, sem botões que gravem. Mobile-first, acessível.
 */

import React from 'react';
import {
  Users,
  CalendarDays,
  Wallet,
  Package,
  AlertTriangle,
  CheckCircle2,
} from 'lucide-react';
import { buildSectorSample, SectorSampleData, formatarReais } from './sampleData';
import { VerticalKey } from '../config/verticals';

interface DemoPreviewProps {
  setor: VerticalKey;
}

/** Selo "Exemplo fictício" — usado em todos os cartões. */
function ExemploFicticioBadge() {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
      <AlertTriangle className="h-3 w-3" strokeWidth={2} />
      Exemplo fictício
    </span>
  );
}

/** Cartão genérico com título, selo e conteúdo. */
function PreviewCard({
  title,
  icon: Icon,
  children,
}: {
  title: string;
  icon: React.ComponentType<{ className?: string }>;
  children: React.ReactNode;
}) {
  return (
    <article className="rounded-2xl border border-gray-200 bg-white p-4 sm:p-6">
      <div className="flex items-start gap-3 mb-4">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-100 text-indigo-700">
          <Icon className="h-5 w-5" strokeWidth={2} />
        </div>
        <div className="min-w-0 flex-1">
          <h4 className="font-semibold text-gray-900">{title}</h4>
          <ExemploFicticioBadge />
        </div>
      </div>
      <div>{children}</div>
    </article>
  );
}

/** Lista de clientes — usa <ul> semântica. */
function ClientesList({ clientes }: { clientes: SectorSampleData['clientes'] }) {
  return (
    <ul className="space-y-3" role="list" aria-label="Lista de clientes de exemplo">
      {clientes.map((cliente, i) => (
        <li key={i} className="flex items-start gap-3 p-3 rounded-xl bg-gray-50">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-indigo-100 text-indigo-700">
            <Users className="h-5 w-5" strokeWidth={2} />
          </div>
          <div className="min-w-0 flex-1">
            <p className="font-medium text-gray-900 truncate">{cliente.nome}</p>
            <p className="text-sm text-gray-600">{cliente.resumo}</p>
            <span className="inline-flex items-center gap-1 rounded-full bg-green-100 px-2 py-0.5 text-[10px] font-medium text-green-800 mt-1">
              <CheckCircle2 className="h-3 w-3" strokeWidth={2.5} />
              {cliente.situacao}
            </span>
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Lista de agenda — usa <ul> semântica. */
function AgendaList({ agenda }: { agenda: SectorSampleData['agenda'] }) {
  if (!agenda || agenda.length === 0) {
    return (
      <p className="text-sm text-gray-500 text-center py-4">
        Nenhum agendamento de exemplo.
      </p>
    );
  }

  return (
    <ul className="space-y-3" role="list" aria-label="Agenda de exemplo">
      {agenda.map((item, i) => (
        <li key={i} className="flex items-start gap-3 p-3 rounded-xl bg-gray-50">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-indigo-100 text-indigo-700">
            <CalendarDays className="h-5 w-5" strokeWidth={2} />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-mono text-sm font-semibold text-gray-900 whitespace-nowrap">
                {item.hora}
              </span>
              <span className="text-sm font-medium text-gray-900 truncate">
                {item.cliente}
              </span>
            </div>
            <p className="text-sm text-gray-600 mt-0.5">{item.descricao}</p>
            <p className="text-xs text-gray-500 mt-0.5">
              {item.profissional}
            </p>
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Resumo financeiro — entradas, saídas, saldo. */
function FinanceiroResumo({ financeiro }: { financeiro: SectorSampleData['financeiro'] }) {
  return (
    <div className="grid gap-3 sm:grid-cols-3">
      <div className="rounded-xl bg-green-50 p-4 border border-green-200">
        <p className="text-xs font-medium text-green-800 uppercase tracking-wide">Entradas</p>
        <p className="mt-1 text-lg font-bold text-green-900">
          {formatarReais(financeiro.totalEntradas)}
        </p>
      </div>
      <div className="rounded-xl bg-red-50 p-4 border border-red-200">
        <p className="text-xs font-medium text-red-800 uppercase tracking-wide">Saídas</p>
        <p className="mt-1 text-lg font-bold text-red-900">
          {formatarReais(financeiro.totalSaidas)}
        </p>
      </div>
      <div className="rounded-xl bg-indigo-50 p-4 border border-indigo-200">
        <p className="text-xs font-medium text-indigo-800 uppercase tracking-wide">Saldo</p>
        <p className="mt-1 text-lg font-bold text-indigo-900">
          {formatarReais(financeiro.saldo)}
        </p>
      </div>
    </div>
  );
}

/** Lista de estoque — aviso "Estoque baixo" em TEXTO (não só cor). */
function EstoqueList({ estoque }: { estoque: SectorSampleData['financeiro']['estoque'] }) {
  return (
    <ul className="space-y-2" role="list" aria-label="Estoque de exemplo">
      {estoque.map((item, i) => (
        <li key={i} className="flex items-center justify-between gap-2 p-3 rounded-xl bg-gray-50">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-indigo-100 text-indigo-700">
              <Package className="h-5 w-5" strokeWidth={2} />
            </div>
            <div className="min-w-0">
              <p className="font-medium text-gray-900 truncate">{item.item}</p>
              <p className="text-sm text-gray-600">
                {item.quantidade} {item.unidade} (mín: {item.minimo})
              </p>
            </div>
          </div>
          {item.baixo && (
            <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2 py-1 text-xs font-semibold text-red-800 whitespace-nowrap shrink-0">
              <AlertTriangle className="h-3 w-3" strokeWidth={2} />
              Estoque baixo
            </span>
          )}
        </li>
      ))}
    </ul>
  );
}

export function DemoPreview({ setor }: DemoPreviewProps) {
  const data = buildSectorSample(setor);

  return (
    <section className="mt-8" aria-labelledby="preview-heading">
      <h3 id="preview-heading" className="flex items-center gap-2 text-lg font-semibold text-gray-900">
        <CheckCircle2 className="h-5 w-5 text-indigo-600" strokeWidth={2.5} />
        Veja como fica na prática
      </h3>
      <p className="mt-1 text-sm text-gray-600 max-w-2xl">
        Dados de exemplo fixos para o setor selecionado. Nada é gravado.
      </p>

      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {/* Clientes */}
        <PreviewCard title={data.clientes[0]?.resumo.split('(')[1]?.replace(')', '') || 'Clientes'} icon={Users}>
          <ClientesList clientes={data.clientes} />
        </PreviewCard>

        {/* Agenda — só se o setor tem o módulo */}
        {data.agenda !== null && (
          <PreviewCard title="Agenda de hoje e amanhã" icon={CalendarDays}>
            <AgendaList agenda={data.agenda} />
          </PreviewCard>
        )}

        {/* Financeiro + Estoque */}
        <PreviewCard title="Financeiro e estoque" icon={Wallet}>
          <FinanceiroResumo financeiro={data.financeiro} />
          <div className="mt-4">
            <p className="text-xs font-medium text-gray-500 uppercase tracking-wide mb-2">Estoque</p>
            <EstoqueList estoque={data.financeiro.estoque} />
          </div>
        </PreviewCard>
      </div>
    </section>
  );
}