import React from 'react';
import { ArrowRight, Clock, ListChecks, Sparkles, Target, Wand2 } from 'lucide-react';

interface QuizDiagnosticoInicioProps {
  /** Chamado quando a pessoa clica em "Começar o diagnóstico". */
  onStart: () => void;
}

const BENEFICIOS = [
  {
    icone: Target,
    titulo: 'Onde você está perdendo',
    texto: 'Apontamos as etapas do seu atendimento que estão deixando cliente escapar.',
  },
  {
    icone: ListChecks,
    titulo: 'Os módulos certos',
    texto: 'Nada de pacote fechado: você vê só o que resolve as suas dificuldades.',
  },
  {
    icone: Wand2,
    titulo: 'Um plano para começar',
    texto: 'Saia sabendo o que ajustar primeiro, hoje, sem precisar de consultoria.',
  },
];

const ETAPAS = ['Negócio', 'Equipe', 'Dificuldades', 'Crescimento', 'Resultado'];

/** Tela de abertura do diagnóstico: explica o que a pessoa recebe e convida para começar. */
export function QuizDiagnosticoInicio({ onStart }: QuizDiagnosticoInicioProps) {
  return (
    <div className="relative overflow-hidden rounded-[2rem] border border-gray-100 bg-gradient-to-b from-white to-indigo-50/40 p-6 shadow-2xl shadow-indigo-100/50 sm:p-12">
      <div aria-hidden className="pointer-events-none absolute -top-24 right-0 h-64 w-64 rounded-full bg-indigo-200/40 blur-3xl" />
      <div aria-hidden className="pointer-events-none absolute -bottom-28 -left-10 h-56 w-56 rounded-full bg-indigo-100/60 blur-3xl" />

      <div className="relative">
        <span className="inline-flex items-center gap-2 rounded-full bg-indigo-100 px-3.5 py-1.5 text-xs font-semibold text-indigo-700 ring-1 ring-indigo-200">
          <Sparkles className="h-3.5 w-3.5" strokeWidth={2.5} />
          Diagnóstico gratuito
        </span>

        <h1 className="mt-5 text-3xl font-extrabold tracking-tight text-gray-900 sm:text-5xl">
          Descubra o que está
          <span className="bg-gradient-to-r from-indigo-600 to-indigo-700 bg-clip-text text-transparent"> travando o seu negócio</span>
        </h1>

        <p className="mt-4 max-w-2xl text-base leading-relaxed text-gray-600 sm:text-lg">
          Quatro perguntas rápidas sobre o seu dia a dia. No final, você recebe o retrato do que
          está fazendo cliente escapar e o caminho para organizar tudo.
        </p>

        <div className="mt-8 flex flex-wrap items-center gap-4">
          <button
            type="button"
            onClick={onStart}
            className="group/btn inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-indigo-600 to-indigo-700 px-8 py-4 text-sm font-semibold text-white shadow-lg shadow-indigo-200 transition-all hover:-translate-y-0.5 hover:shadow-xl hover:shadow-indigo-300 sm:text-base"
          >
            Começar o diagnóstico
            <ArrowRight className="h-4 w-4 transition-transform group-hover/btn:translate-x-1" strokeWidth={2.5} />
          </button>
          <span className="inline-flex items-center gap-1.5 text-sm text-gray-500">
            <Clock className="h-4 w-4" strokeWidth={2} />
            Leva menos de 2 minutos
          </span>
        </div>

        <ul className="mt-10 grid gap-3 sm:grid-cols-3">
          {BENEFICIOS.map(b => (
            <li
              key={b.titulo}
              className="rounded-2xl border border-gray-100 bg-white/80 p-4 backdrop-blur-sm transition-all duration-300 hover:-translate-y-1 hover:border-indigo-200 hover:shadow-lg hover:shadow-indigo-100/60"
            >
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-100 text-indigo-700">
                <b.icone className="h-5 w-5" strokeWidth={2} />
              </span>
              <h3 className="mt-3 text-sm font-semibold text-gray-900">{b.titulo}</h3>
              <p className="mt-1 text-sm leading-relaxed text-gray-600">{b.texto}</p>
            </li>
          ))}
        </ul>

        <ol className="mt-8 flex flex-wrap items-center gap-2 text-xs font-medium text-gray-500">
          {ETAPAS.map((etapa, i) => (
            <li key={etapa} className="flex items-center gap-2">
              <span className="rounded-full bg-white px-3 py-1.5 ring-1 ring-gray-200">{etapa}</span>
              {i < ETAPAS.length - 1 && <span aria-hidden className="text-gray-300">→</span>}
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}
