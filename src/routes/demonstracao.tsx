import React from 'react';
import { createFileRoute, useSearch } from '@tanstack/react-router';
import { Activity, ArrowRight } from 'lucide-react';
import { parseDemoSector } from '../demo/demoSectors';
import { QuizDiagnostico } from '../demo/QuizDiagnosticoUI';
import { ResultadoDiagnostico } from '../demo/ResultadoDiagnostico';
import { diagnosticar } from '../demo/quizDiagnostico';
import type { RespostasQuiz, ResultadoDiagnostico as ResultadoDiagnosticoType } from '../demo/quizDiagnostico';

/** Tela de boas-vindas enxuta (primeira tela de /demonstracao). */
function BoasVindasDemo({ onComecar }: { onComecar: () => void }) {
  return (
    <div className="text-center py-12 sm:py-20">
      <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-indigo-100 mx-auto mb-6">
        <Activity className="h-8 w-8 text-indigo-600" strokeWidth={2.5} />
      </div>
      <h1 className="font-display text-3xl sm:text-4xl font-bold text-gray-900">Nech Flow</h1>
      <h2 className="mt-3 text-lg sm:text-xl font-medium text-gray-700">
        Descubra quais módulos são ideais para o seu negócio
      </h2>
      <p className="mt-4 text-base text-gray-500 max-w-xl mx-auto">
        Responda 4 perguntas rápidas e veja o diagnóstico do seu negócio.
      </p>
      <div className="mt-8 flex flex-col items-center gap-3">
        <button
          type="button"
          onClick={onComecar}
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-700 px-8 py-4 text-base font-semibold text-white hover:bg-indigo-800 transition-colors shadow-lg shadow-indigo-700/25"
        >
          <span>Começar diagnóstico</span>
          <ArrowRight className="h-5 w-5" strokeWidth={2.5} />
        </button>
        <p className="text-sm text-gray-500">Leva menos de 1 minuto • Sem cadastro</p>
      </div>
    </div>
  );
}

type EstadoFluxo = 'boasvindas' | 'quiz' | 'resultado';

export const Route = createFileRoute('/demonstracao')({
  validateSearch: (search) => ({
    setor: search.setor ?? '',
  }),
  component: () => {
    const { setor: setorUrl } = useSearch({ strict: false });

    // Setor inicial do quiz: vem de ?setor= (deep-link); valor inválido cai no primeiro setor
    const [setorQuiz, setSetorQuiz] = React.useState(() => parseDemoSector(setorUrl));
    const [estadoFluxo, setEstadoFluxo] = React.useState<EstadoFluxo>('boasvindas');
    const [respostasQuiz, setRespostasQuiz] = React.useState<RespostasQuiz | null>(null);
    const [resultadoQuiz, setResultadoQuiz] = React.useState<ResultadoDiagnosticoType | null>(null);

    const handleComecarQuiz = () => {
      setEstadoFluxo('quiz');
    };

    // Ao terminar a 4ª pergunta: calcula o diagnóstico aqui, guarda e troca de tela.
    // diagnosticar() é lógica pura (sem rede, sem IA, sem gravação).
    const handleQuizCompleto = (respostas: RespostasQuiz) => {
      let resultado: ResultadoDiagnosticoType | null = null;
      try {
        resultado = diagnosticar(respostas);
      } catch {
        resultado = null;
      }
      setRespostasQuiz(respostas);
      setResultadoQuiz(resultado);
      setSetorQuiz(respostas.setor);
      setEstadoFluxo('resultado');
    };

    const handleRefazerQuiz = () => {
      setRespostasQuiz(null);
      setResultadoQuiz(null);
      setEstadoFluxo('quiz');
    };

    const handleVoltarInicio = () => {
      setRespostasQuiz(null);
      setResultadoQuiz(null);
      setEstadoFluxo('boasvindas');
    };

    return (
      <div className="min-h-screen bg-gray-50 font-sans text-gray-900">
        {/* Faixa de aviso fixa */}
        <div className="sticky top-0 z-50 border-b border-amber-200 bg-amber-50 px-4 py-2 text-center text-xs font-medium text-amber-900 sm:px-6 lg:px-8">
          Demonstração: somente visualização. Nada é gravado.
        </div>

        <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          {estadoFluxo === 'boasvindas' && <BoasVindasDemo onComecar={handleComecarQuiz} />}

          {estadoFluxo === 'quiz' && (
            <div className="max-w-3xl mx-auto">
              <QuizDiagnostico
                setorInicial={setorQuiz}
                onComplete={handleQuizCompleto}
                onVoltarInicio={handleVoltarInicio}
              />
            </div>
          )}

          {estadoFluxo === 'resultado' && (
            <div className="max-w-4xl mx-auto">
              {resultadoQuiz && respostasQuiz ? (
                <ResultadoDiagnostico
                  resultado={resultadoQuiz}
                  respostas={respostasQuiz}
                  onRefazer={handleRefazerQuiz}
                />
              ) : (
                // Guarda: nunca deixar a tela em branco se o resultado não existir
                <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-center">
                  <h2 className="text-lg font-semibold text-amber-900">Não foi possível montar o seu diagnóstico</h2>
                  <p className="mt-2 text-sm text-amber-800">Refaça o diagnóstico para ver os módulos recomendados.</p>
                  <button
                    type="button"
                    onClick={handleRefazerQuiz}
                    className="mt-4 inline-flex items-center gap-2 rounded-xl bg-indigo-700 px-6 py-3 text-sm font-semibold text-white hover:bg-indigo-800 transition-colors"
                  >
                    Refazer diagnóstico
                  </button>
                </div>
              )}
            </div>
          )}
        </main>

        <footer className="border-t border-gray-200 bg-white py-6 text-center text-xs text-gray-500">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <p>Nech Flow · Atendimento com IA para várias empresas</p>
          </div>
        </footer>
      </div>
    );
  },
});
