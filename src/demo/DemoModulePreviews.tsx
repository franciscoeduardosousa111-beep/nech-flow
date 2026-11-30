/**
 * Componente de prévia dos módulos Vendas, Mensagens e IA para a página /demonstracao.
 * Somente leitura, sem botões que gravem. Mobile-first, acessível.
 * Reaproveita cartão e selo do DemoPreview.tsx.
 */

import React from 'react';
import {
  KanbanSquare,
  MessageSquare,
  Bot,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Eye,
  ExternalLink,
} from 'lucide-react';
import {
  buildModulePreviews,
  ModulePreviews,
  formatarReais,
  ETAPAS_FUNIL_VENDAS,
  VerticalKey,
} from './modulePreviewData';

interface DemoModulePreviewsProps {
  setor: VerticalKey;
}

/** Selo "Exemplo fictício" — igual ao do DemoPreview. */
function ExemploFicticioBadge() {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
      <AlertTriangle className="h-3 w-3" strokeWidth={2} />
      Exemplo fictício
    </span>
  );
}

/** Cartão genérico com título, selo e conteúdo — igual ao do DemoPreview. */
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

/** Badge de etapa do funil (texto + cor). */
function EtapaBadge({ etapa, titulo }: { etapa: string; titulo: string }) {
  const cores: Record<string, string> = {
    FRIO: 'bg-sky-100 text-sky-800 border-sky-200',
    MORNO: 'bg-amber-100 text-amber-800 border-amber-200',
    QUENTE: 'bg-rose-100 text-rose-800 border-rose-200',
    PRONTO: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  };
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold border ${cores[etapa] || 'bg-gray-100 text-gray-800 border-gray-200'}`}>
      {titulo}
    </span>
  );
}

/** Card de venda no Kanban. */
function VendaCard({ card, key }: { card: { titulo: string; cliente: string; valorCentavos: number }; key?: React.Key }) {
  return (
    <div className="p-3 rounded-xl bg-gray-50 border border-gray-200 space-y-1.5">
      <p className="font-medium text-gray-900 text-sm">{card.titulo}</p>
      <p className="text-xs text-gray-600">{card.cliente}</p>
      <p className="text-xs font-bold text-emerald-700">{formatarReais(card.valorCentavos)}</p>
    </div>
  );
}

/** Coluna do Kanban de vendas. */
function VendaColumn({ coluna, key }: { coluna: { etapa: string; titulo: string; cards: { titulo: string; cliente: string; valorCentavos: number }[] }; key?: React.Key }) {
  return (
    <div className="flex flex-col min-w-[280px] max-w-[280px] flex-shrink-0">
      <div className="mb-3">
        <EtapaBadge etapa={coluna.etapa} titulo={coluna.titulo} />
      </div>
      <div className="space-y-2 flex-1 overflow-y-auto max-h-[400px] bg-gray-50/50 rounded-xl p-2">
        {coluna.cards.map((card, i) => (
          <VendaCard key={i} card={card} />
        ))}
      </div>
    </div>
  );
}

/** Prévia do módulo Vendas (Kanban). */
function VendasPreview({ data }: { data: NonNullable<ModulePreviews['vendas']> }) {
  return (
    <PreviewCard title="Funil de vendas (Kanban)" icon={KanbanSquare}>
      <p className="text-sm text-gray-600 mb-4">
        Quadro com as etapas reais do funil. Arraste os contatos entre etapas no sistema real.
      </p>
      <div className="flex gap-3 overflow-x-auto pb-4 px-2 -mx-2">
        {data.colunas.map((coluna) => (
          <VendaColumn key={coluna.etapa} coluna={coluna} />
        ))}
      </div>
      <p className="mt-3 text-xs text-gray-500">
        Valores em {formatarReais(100).replace('1,00', '')} (centavos no código). 2 cards por etapa.
      </p>
    </PreviewCard>
  );
}

/** Item de conversa na lista de Mensagens. */
function ConversaItem({ conversa, key }: { conversa: { cliente: string; ultimaMensagem: string; horario: string; lida: boolean }; key?: React.Key }) {
  return (
    <li className="flex items-start gap-3 p-3 rounded-xl bg-gray-50">
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-indigo-100 text-indigo-700">
        <MessageSquare className="h-5 w-5" strokeWidth={2} />
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="font-medium text-gray-900 truncate">{conversa.cliente}</span>
          <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium ${
            conversa.lida ? 'bg-green-100 text-green-800' : 'bg-rose-100 text-rose-800'
          }`}>
            {conversa.lida ? (
              <>
                <CheckCircle2 className="h-3 w-3" strokeWidth={2.5} />
                Lida
              </>
            ) : (
              <>
                <Clock className="h-3 w-3" strokeWidth={2.5} />
                Não lida
              </>
            )}
          </span>
        </div>
        <p className="text-sm text-gray-600 mt-0.5 truncate">{conversa.ultimaMensagem}</p>
        <p className="text-xs text-gray-500 mt-0.5">{conversa.horario}</p>
      </div>
    </li>
  );
}

/** Prévia do módulo Mensagens. */
function MensagensPreview({ data }: { data: NonNullable<ModulePreviews['mensagens']> }) {
  return (
    <PreviewCard title="Mensagens e canais" icon={MessageSquare}>
      <ul className="space-y-3" role="list" aria-label="Conversas de exemplo">
        {data.conversas.map((conversa, i) => (
          <ConversaItem key={i} conversa={conversa} />
        ))}
      </ul>
      <div className="mt-4 p-3 rounded-xl bg-indigo-50 border border-indigo-200">
        <p className="text-sm text-indigo-900 font-medium">Widget do site</p>
        <p className="mt-1 text-sm text-indigo-800">{data.explicacaoWidget}</p>
      </div>
    </PreviewCard>
  );
}

/** Item da base de conhecimento. */
function ConhecimentoItem({ item, key }: { item: { topico: string; conteudo: string }; key?: React.Key }) {
  return (
    <li className="p-3 rounded-xl bg-gray-50 border border-gray-200">
      <p className="font-medium text-gray-900">{item.topico}</p>
      <p className="mt-1 text-sm text-gray-700">{item.conteudo}</p>
    </li>
  );
}

/** Prévia do módulo IA. */
function IaPreview({ data }: { data: NonNullable<ModulePreviews['ia']> }) {
  return (
    <PreviewCard title="Atendente IA" icon={Bot}>
      <div className="space-y-4">
        {/* Conversa simulada */}
        <div className="p-3 rounded-xl bg-gray-50 border border-gray-200 space-y-3">
          <div className="flex items-start gap-2">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gray-300 text-gray-600">
              <span className="text-xs font-bold">C</span>
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-medium text-gray-900 text-sm">Cliente</p>
              <p className="text-sm text-gray-700">{data.conversaSimulada.perguntaCliente}</p>
            </div>
          </div>
          <div className="flex items-start gap-2 ml-10">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-indigo-700">
              <Bot className="h-4 w-4" strokeWidth={2} />
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-medium text-gray-900 text-sm">Atendente IA</p>
              <p className="text-sm text-gray-700">{data.conversaSimulada.respostaRobo}</p>
            </div>
          </div>
        </div>

        {/* Base de conhecimento */}
        <div>
          <p className="text-sm font-medium text-gray-900 mb-2">Exemplos da base de conhecimento</p>
          <ul className="space-y-2" role="list" aria-label="Itens da base de conhecimento">
            {data.baseConhecimento.map((item, i) => (
              <ConhecimentoItem key={i} item={item} />
            ))}
          </ul>
        </div>

        {/* Quebra de objeção */}
        <div className="p-3 rounded-xl bg-amber-50 border border-amber-200">
          <p className="text-sm font-medium text-amber-900 mb-2">Exemplo de quebra de objeção</p>
          <div className="space-y-1.5 text-sm">
            <p className="text-amber-800"><strong>Objeção:</strong> {data.quebraObjecao.objeccao}</p>
            <p className="text-amber-800"><strong>Resposta:</strong> {data.quebraObjecao.resposta}</p>
          </div>
        </div>
      </div>
    </PreviewCard>
  );
}

export function DemoModulePreviews({ setor }: DemoModulePreviewsProps) {
  const previews = buildModulePreviews(setor);

  // Se não há nenhum módulo para mostrar, não renderiza nada
  if (!previews.vendas && !previews.mensagens && !previews.ia) {
    return null;
  }

  return (
    <section className="mt-8" aria-labelledby="module-previews-heading">
      <h3 id="module-previews-heading" className="flex items-center gap-2 text-lg font-semibold text-gray-900">
        <CheckCircle2 className="h-5 w-5 text-indigo-600" strokeWidth={2.5} />
        Prévias dos módulos
      </h3>
      <p className="mt-1 text-sm text-gray-600 max-w-2xl">
        Visualização somente leitura dos módulos Vendas, Mensagens e IA. Dados de exemplo fixos. Nada é gravado.
      </p>

      <div className="mt-6 grid gap-4 sm:grid-cols-1 lg:grid-cols-3">
        {previews.vendas && <VendasPreview data={previews.vendas} />}
        {previews.mensagens && <MensagensPreview data={previews.mensagens} />}
        {previews.ia && <IaPreview data={previews.ia} />}
      </div>
    </section>
  );
}