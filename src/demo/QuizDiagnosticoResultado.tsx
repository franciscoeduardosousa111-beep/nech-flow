import React from 'react';
import {
  ArrowRight, CalendarCheck, CheckCircle2, CreditCard, MessageSquare, RefreshCw,
  Sparkles, TrendingUp, Users,
} from 'lucide-react';
import { diagnosticar, type RespostasQuiz } from './quizDiagnostico';

interface QuizDiagnosticoResultadoProps {
  respostas: RespostasQuiz;
  /** Voltar para as perguntas. */
  onRefazer: () => void;
  /** Chamada principal da tela (ex.: abrir a demonstração com os módulos recomendados). */
  onAvancar: () => void;
  /** Texto do botão principal. */
  rotuloAvancar?: string;
  /** Ação extra opcional, exibida ao lado dos botões (ex.: formulário de lead). */
  acaoExtra?: React.ReactNode;
}

const ICONE_MODULO: Record<string, React.ElementType> = {
  clientes: Users,
  agenda: CalendarCheck,
  vendas: TrendingUp,
  mensagens: MessageSquare,
  financeiro: CreditCard,
  ia: Sparkles,
};

/** Tela final do diagnóstico: usa o próprio `diagnosticar()` para mostrar módulos e explicações. */
export function QuizDiagnosticoResultado({
  respostas, onRefazer, onAvancar, rotuloAvancar = 'Ver o que ajustar primeiro', acaoExtra,
}: QuizDiagnosticoResultadoProps) {
  const resultado = diagnosticar(respostas);

  return (
    <div className="relative overflow-hidden rounded-[2rem] border border-gray-100 bg-gradient-to-b from-white to-indigo-50/40 p-6 shadow-2xl shadow-indigo-100/50 sm:p-10">
      <div aria-hidden className="pointer-events-none absolute -top-24 right-0 h-64 w-64 rounded-full bg-indigo-200/40 blur-3xl" />

      <div className="relative">
        <span className="inline-flex items-center gap-2 rounded-full bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-md shadow-indigo-200">
          <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={2.5} />
          Diagnóstico concluído
        </span>

        <h2 className="mt-5 text-2xl font-extrabold tracking-tight text-gray-900 sm:text-4xl">
          O que o seu negócio precisa{' '}
          <span className="bg-gradient-to-r from-indigo-600 to-indigo-700 bg-clip-text text-transparent">agora</span>
        </h2>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-gray-600 sm:text-base">
          {resultado.resumo}
        </p>

        <ul className="mt-8 grid gap-3">
          {resultado.modulosRecomendados.map((modulo, i) => {
            const Icone = ICONE_MODULO[modulo.chave] ?? Sparkles;
            return (
              <li
                key={modulo.chave}
                className="group flex items-start gap-4 rounded-2xl border border-gray-100 bg-white/80 p-5 backdrop-blur-sm transition-all duration-300 hover:-translate-y-1 hover:border-indigo-200 hover:shadow-xl hover:shadow-indigo-100/60"
              >
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 to-indigo-700 text-white shadow-lg shadow-indigo-200 transition-transform duration-300 group-hover:scale-110">
                  <Icone className="h-6 w-6" strokeWidth={2} />
                </span>
                <div>
                  <span className="text-xs font-semibold uppercase tracking-wide text-indigo-600">
                    Prioridade {i + 1}
                  </span>
                  <h3 className="text-base font-bold text-gray-900 sm:text-lg">{modulo.rotulo}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-gray-600">{modulo.descricao}</p>
                </div>
              </li>
            );
          })}
        </ul>

        {resultado.explicacaoPorAba.length > 0 && (
          <section className="mt-8">
            <h3 className="text-sm font-bold uppercase tracking-wide text-gray-500">
              Como isso resolve a sua dificuldade
            </h3>
            <ul className="mt-3 grid gap-2">
              {resultado.explicacaoPorAba.map((exp, i) => (
                <li key={`${exp.aba}-${i}`} className="rounded-xl border border-gray-100 bg-white/70 p-4 backdrop-blur-sm">
                  <span className="text-sm font-semibold text-indigo-700">{exp.aba}</span>
                  <p className="mt-1 text-sm leading-relaxed text-gray-600">{exp.comoResolveDor}</p>
                </li>
              ))}
            </ul>
          </section>
        )}

        <div className="mt-8 flex flex-wrap items-center gap-4 border-t border-gray-200 pt-6">
          <button
            type="button"
            onClick={onAvancar}
            className="group/btn inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-indigo-600 to-indigo-700 px-7 py-3.5 text-sm font-semibold text-white shadow-lg shadow-indigo-200 transition-all hover:-translate-y-0.5 hover:shadow-xl hover:shadow-indigo-300"
          >
            {rotuloAvancar}
            <ArrowRight className="h-4 w-4 transition-transform group-hover/btn:translate-x-1" strokeWidth={2.5} />
          </button>
          <button
            type="button"
            onClick={onRefazer}
            className="inline-flex items-center gap-2 rounded-full border border-gray-200 bg-white/80 px-5 py-3 text-sm font-medium text-gray-700 backdrop-blur transition-colors hover:bg-gray-50"
          >
            <RefreshCw className="h-4 w-4" strokeWidth={2} />
            Refazer diagnóstico
          </button>
          {acaoExtra}
        </div>
      </div>
    </div>
  );
}
