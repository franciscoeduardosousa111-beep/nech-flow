import React from 'react';
import { QuizDiagnostico } from './QuizDiagnosticoUI';
import { QuizDiagnosticoInicio } from './QuizDiagnosticoInicio';
import { QuizDiagnosticoResultado } from './QuizDiagnosticoResultado';
import type { RespostasQuiz } from './quizDiagnostico';
import type { VerticalKey } from '../config/verticals';

type EtapaFluxo = 'inicio' | 'quiz' | 'resultado';

interface QuizDiagnosticoFluxoProps {
  /** Chamado na chamada principal da tela final (ex.: abrir a demonstração). */
  onFinalizar?: (respostas: RespostasQuiz) => void;
  /** Chamado quando a pessoa sai do fluxo pela tela inicial. */
  onSair?: () => void;
  setorInicial?: VerticalKey;
}

/**
 * Fluxo completo do diagnóstico: abertura → 4 etapas → resultado.
 * Sem dependência de rotas: funciona em qualquer página que já renderize o quiz.
 */
export function QuizDiagnosticoFluxo({ onFinalizar, onSair, setorInicial }: QuizDiagnosticoFluxoProps) {
  const [etapa, setEtapa] = React.useState<EtapaFluxo>('inicio');
  const [respostas, setRespostas] = React.useState<RespostasQuiz | null>(null);

  if (etapa === 'inicio') {
    return <QuizDiagnosticoInicio onStart={() => setEtapa('quiz')} />;
  }

  if (etapa === 'resultado' && respostas) {
    return (
      <QuizDiagnosticoResultado
        respostas={respostas}
        onRefazer={() => setEtapa('quiz')}
        onAvancar={() => onFinalizar?.(respostas)}
      />
    );
  }

  return (
    <QuizDiagnostico
      {...(setorInicial ? { setorInicial } : {})}
      onVoltarInicio={() => {
        setEtapa('inicio');
        onSair?.();
      }}
      onComplete={nova => {
        setRespostas(nova);
        setEtapa('resultado');
      }}
    />
  );
}
