import React from 'react';
import { Phone } from 'lucide-react';
import { useNavigate } from '@tanstack/react-router';
import { useSession } from '../app/SessionProvider';
import { LeadForm } from './LeadForm';
import { montarDiagnosticoDemo } from './demoSession';
import { QuizDiagnosticoResultado } from './QuizDiagnosticoResultado';
import { buildSandboxConfig } from './quizDiagnostico';
import type { RespostasQuiz, ResultadoDiagnostico } from './quizDiagnostico';

interface Props {
  respostas: RespostasQuiz;
  resultado: ResultadoDiagnostico;
  onRefazer: () => void;
}

/** Tela final visual + as ações reais do app: entrar na demo (sandbox) e abrir o formulário de lead. */
export function QuizDiagnosticoResultadoApp({ respostas, resultado, onRefazer }: Props) {
  const { setSandboxBusinessConfig, setSandboxLeads, getDefaultSandboxLeadsForBusiness, setDemoDiagnostico } = useSession();
  const navigate = useNavigate();
  const [showLeadForm, setShowLeadForm] = React.useState(false);

  const handleEntrarNaDemo = () => {
    const config = buildSandboxConfig(respostas.setor, respostas.tamanho);
    setSandboxBusinessConfig(config);
    setSandboxLeads(getDefaultSandboxLeadsForBusiness(config.id));
    setDemoDiagnostico(montarDiagnosticoDemo(respostas, resultado));
    navigate({ to: '/' });
  };

  return (
    <>
      <QuizDiagnosticoResultado
        respostas={respostas}
        rotuloAvancar="Entrar na demonstração"
        onAvancar={handleEntrarNaDemo}
        onRefazer={onRefazer}
        acaoExtra={
          <button
            type="button"
            onClick={() => setShowLeadForm(true)}
            className="inline-flex items-center gap-2 rounded-full border border-indigo-200 bg-indigo-50 px-5 py-3 text-sm font-semibold text-indigo-700 transition-colors hover:bg-indigo-100"
          >
            <Phone className="h-4 w-4" strokeWidth={2.5} />
            Quero isso no meu negócio
          </button>
        }
      />
      {showLeadForm && (
        <LeadForm
          respostas={respostas}
          resultadoModulos={resultado.modulosRecomendados.map(m => m.chave)}
          onClose={() => setShowLeadForm(false)}
        />
      )}
    </>
  );
}
