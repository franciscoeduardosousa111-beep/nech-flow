import React from 'react';
import { ChevronLeft, ChevronRight, Check } from 'lucide-react';
import {
  OPCOES_SETOR,
  OPCOES_TAMANHO,
  OPCOES_DORES_ATUAIS,
  OPCOES_DORES_CRESCIMENTO,
  RespostasQuiz,
} from './quizDiagnostico';
import type { VerticalKey } from '../config/verticals';

// As 4 perguntas do quiz. O resultado NÃO é uma etapa daqui: quem monta a tela
// de resultado é a página (/demonstracao), que recebe as respostas em onComplete.
type EtapaQuiz = 'setor' | 'tamanho' | 'doresAtuais' | 'doresCrescimento';

const ETAPAS: EtapaQuiz[] = ['setor', 'tamanho', 'doresAtuais', 'doresCrescimento'];

const TITULOS_ETAPA: Record<EtapaQuiz, string> = {
  setor: 'Qual é o seu tipo de negócio?',
  tamanho: 'Quantas pessoas trabalham no negócio?',
  doresAtuais: 'Quais são suas maiores dificuldades hoje? (pode marcar várias)',
  doresCrescimento: 'O que mais impede você de ganhar mais / crescer? (pode marcar várias)',
};

const SUBTITULOS_ETAPA: Record<EtapaQuiz, string> = {
  setor: 'Escolha o setor que melhor representa sua atividade.',
  tamanho: 'Incluindo você. Isso ajuda a dimensionar os módulos.',
  doresAtuais: 'Selecione todas que se aplicam — usamos para recomendar os módulos certos.',
  doresCrescimento: 'Selecione todas que se aplicam — completam o diagnóstico.',
};

interface QuizDiagnosticoProps {
  /** Chamado ao concluir a 4ª pergunta, com as respostas completas. */
  onComplete: (respostas: RespostasQuiz) => void;
  onVoltarInicio?: () => void;
  /** Setor pré-selecionado (ex.: vindo de ?setor= na URL). */
  setorInicial?: VerticalKey;
}

export function QuizDiagnostico({ onComplete, onVoltarInicio, setorInicial }: QuizDiagnosticoProps) {
  const [etapaAtual, setEtapaAtual] = React.useState<EtapaQuiz>('setor');
  const [respostas, setRespostas] = React.useState<RespostasQuiz>({
    setor: setorInicial ?? 'odontologia',
    tamanho: 'so_eu',
    doresAtuais: [],
    doresCrescimento: [],
  });

  const etapaIndex = ETAPAS.indexOf(etapaAtual);
  const isPrimeiraEtapa = etapaIndex === 0;
  const isUltimaEtapa = etapaIndex === ETAPAS.length - 1;

  const handleOpcaoClick = (chave: string, multiplo = false) => {
    setRespostas(prev => {
      if (multiplo) {
        const chaveAtual = etapaAtual === 'doresAtuais' ? 'doresAtuais' : 'doresCrescimento';
        const atuais = prev[chaveAtual] || [];
        const novas = atuais.includes(chave)
          ? atuais.filter(c => c !== chave)
          : [...atuais, chave];
        return { ...prev, [chaveAtual]: novas };
      }
      // Seleção única: só as etapas setor e tamanho chegam aqui
      if (etapaAtual === 'setor') {
        return { ...prev, setor: chave as VerticalKey };
      }
      if (etapaAtual === 'tamanho') {
        return { ...prev, tamanho: chave };
      }
      return prev;
    });
  };

  const handleAvancar = () => {
    if (isUltimaEtapa) {
      // 4ª pergunta respondida: entrega as respostas para a página montar o resultado
      onComplete(respostas);
      return;
    }
    setEtapaAtual(ETAPAS[etapaIndex + 1]);
  };

  const handleVoltar = () => {
    if (isPrimeiraEtapa) {
      onVoltarInicio?.();
      return;
    }
    setEtapaAtual(ETAPAS[etapaIndex - 1]);
  };

  const podeAvancar = () => {
    if (etapaAtual === 'setor' || etapaAtual === 'tamanho') return true;
    if (etapaAtual === 'doresAtuais' || etapaAtual === 'doresCrescimento') {
      const chave = etapaAtual === 'doresAtuais' ? 'doresAtuais' : 'doresCrescimento';
      return respostas[chave].length > 0;
    }
    return true;
  };

  const renderOpcoesSetor = () => (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5" role="radiogroup" aria-label="Tipo de negócio">
      {OPCOES_SETOR.map(opcao => (
        <button
          key={opcao.chave}
          type="button"
          role="radio"
          aria-checked={respostas.setor === opcao.chave}
          onClick={() => handleOpcaoClick(opcao.chave)}
          className={`relative flex flex-col items-center gap-2 rounded-2xl border-2 p-4 transition-all min-h-[120px] w-full focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
            respostas.setor === opcao.chave
              ? 'border-indigo-600 bg-indigo-50 shadow-lg ring-2 ring-indigo-200'
              : 'border-gray-200 bg-white hover:border-indigo-300 hover:bg-indigo-50'
          }`}
        >
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-100 text-indigo-700">
            {/* Ícone simplificado - poderia usar Lucide */}
            <span className="text-2xl">{opcao.chave === 'odontologia' ? '🦷' : opcao.chave === 'medicina' ? '🏥' : opcao.chave === 'veterinaria' ? '🐾' : opcao.chave === 'fisioterapia' ? '💪' : opcao.chave === 'psicologia' ? '🧠' : opcao.chave === 'estetica' ? '✨' : opcao.chave === 'restaurante' ? '🍽️' : opcao.chave === 'padaria' ? '🍞' : opcao.chave === 'loja' ? '🛍️' : '🔧'}</span>
          </div>
          <span className="text-sm font-semibold text-gray-900 text-center">{opcao.nome}</span>
          {respostas.setor === opcao.chave && (
            <span className="absolute top-2 right-2 flex h-5 w-5 items-center justify-center rounded-full bg-indigo-600 text-white text-[10px] font-bold">
              <Check className="h-3 w-3" strokeWidth={3} />
            </span>
          )}
        </button>
      ))}
    </div>
  );

  const renderOpcoesTamanho = () => (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" role="radiogroup" aria-label="Tamanho da equipe">
      {OPCOES_TAMANHO.map(opcao => (
        <button
          key={opcao.chave}
          type="button"
          role="radio"
          aria-checked={respostas.tamanho === opcao.chave}
          onClick={() => handleOpcaoClick(opcao.chave)}
          className={`relative flex flex-col items-center gap-3 rounded-2xl border-2 p-5 transition-all min-h-[100px] w-full focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
            respostas.tamanho === opcao.chave
              ? 'border-indigo-600 bg-indigo-50 shadow-lg ring-2 ring-indigo-200'
              : 'border-gray-200 bg-white hover:border-indigo-300 hover:bg-indigo-50'
          }`}
        >
          <div className={`flex h-14 w-14 items-center justify-center rounded-xl ${respostas.tamanho === opcao.chave ? 'bg-indigo-100 text-indigo-700' : 'bg-gray-100 text-gray-600'}`}>
            <span className="text-2xl">{opcao.chave === 'so_eu' ? '👤' : opcao.chave === '2_a_5' ? '👥' : opcao.chave === '6_a_15' ? '👨‍👩‍👧‍👦' : '🏢'}</span>
          </div>
          <span className="text-sm font-semibold text-gray-900 text-center">{opcao.nome}</span>
          {respostas.tamanho === opcao.chave && (
            <span className="absolute top-2 right-2 flex h-5 w-5 items-center justify-center rounded-full bg-indigo-600 text-white text-[10px] font-bold">
              <Check className="h-3 w-3" strokeWidth={3} />
            </span>
          )}
        </button>
      ))}
    </div>
  );

  const renderOpcoesMultiplas = (opcoes: typeof OPCOES_DORES_ATUAIS, chaveResposta: 'doresAtuais' | 'doresCrescimento') => (
    <div className="space-y-3" role="group" aria-label={chaveResposta === 'doresAtuais' ? 'Dores atuais' : 'Dores de crescimento'}>
      {opcoes.map(opcao => {
        const selecionado = respostas[chaveResposta].includes(opcao.chave);
        return (
          <button
            key={opcao.chave}
            type="button"
            role="checkbox"
            aria-checked={selecionado}
            onClick={() => handleOpcaoClick(opcao.chave, true)}
            className={`w-full relative rounded-2xl border-2 p-4 transition-all text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
              selecionado
                ? 'border-indigo-600 bg-indigo-50 ring-2 ring-indigo-200'
                : 'border-gray-200 bg-white hover:border-indigo-300 hover:bg-indigo-50'
            }`}
          >
            <div className="flex items-start gap-3">
              <div className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border-2 transition-colors ${
                selecionado ? 'border-indigo-600 bg-indigo-600' : 'border-gray-300 bg-white'
              }`}>
                {selecionado && <Check className="h-3.5 w-3.5 text-white" strokeWidth={3} />}
              </div>
              <span className="flex-1 text-sm text-gray-900 leading-relaxed">{opcao.texto}</span>
            </div>
          </button>
        );
      })}
    </div>
  );

  const renderEtapaAtual = () => {
    switch (etapaAtual) {
      case 'setor':
        return renderOpcoesSetor();
      case 'tamanho':
        return renderOpcoesTamanho();
      case 'doresAtuais':
        return renderOpcoesMultiplas(OPCOES_DORES_ATUAIS, 'doresAtuais');
      case 'doresCrescimento':
        return renderOpcoesMultiplas(OPCOES_DORES_CRESCIMENTO, 'doresCrescimento');
      default:
        return null;
    }
  };

  return (
    <div className="min-h-[500px] flex flex-col">
      {/* Stepper superior */}
      <nav className="mb-8" aria-label="Progresso do diagnóstico">
        <ol className="flex items-center gap-2 overflow-x-auto pb-2">
          {ETAPAS.map((etapa, i) => (
            <li key={etapa} className="flex items-center gap-2 flex-shrink-0">
              <button
                type="button"
                disabled={i > etapaIndex}
                onClick={() => i < etapaIndex && setEtapaAtual(etapa)}
                className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-medium transition-colors ${
                  i < etapaIndex
                    ? 'bg-indigo-600 text-white cursor-pointer hover:bg-indigo-700'
                    : i === etapaIndex
                    ? 'bg-indigo-100 text-indigo-700'
                    : 'bg-gray-100 text-gray-400 cursor-not-allowed'
                }`}
                aria-current={i === etapaIndex ? 'step' : undefined}
              >
                <span className="flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold">
                  {i < etapaIndex ? <Check className="h-3.5 w-3.5" strokeWidth={3} /> : i + 1}
                </span>
                <span className="hidden sm:inline">{TITULOS_ETAPA[etapa]}</span>
              </button>
              <div className={`h-1 w-8 rounded flex-shrink-0 ${i < etapaIndex ? 'bg-indigo-600' : 'bg-gray-200'}`} />
            </li>
          ))}
          {/* Passo final: só aparece depois de concluir a 4ª pergunta (aí a página troca para o resultado) */}
          <li className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-gray-100 text-gray-400 text-sm font-medium flex-shrink-0">
            <span className="flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold">✓</span>
            <span className="hidden sm:inline">Resultado</span>
          </li>
        </ol>
      </nav>

      {/* Conteúdo da etapa */}
      <div className="flex-1">
        <header className="mb-6">
          <h2 className="text-xl sm:text-2xl font-bold text-gray-900">{TITULOS_ETAPA[etapaAtual]}</h2>
          {SUBTITULOS_ETAPA[etapaAtual] && (
            <p className="mt-1 text-sm text-gray-600">{SUBTITULOS_ETAPA[etapaAtual]}</p>
          )}
        </header>

        <div className="space-y-4">
          {renderEtapaAtual()}
        </div>
      </div>

      {/* Botões de navegação */}
      <div className="mt-8 flex items-center justify-between gap-4 border-t border-gray-200 pt-6">
        <button
          type="button"
          onClick={handleVoltar}
          disabled={isPrimeiraEtapa && !onVoltarInicio}
          className="flex items-center gap-2 rounded-xl border border-gray-300 bg-white px-5 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <ChevronLeft className="h-4 w-4" strokeWidth={2.5} />
          <span>{isPrimeiraEtapa ? 'Voltar' : 'Voltar'}</span>
        </button>

        <div className="flex-1" />

        <button
          type="button"
          onClick={handleAvancar}
          disabled={!podeAvancar()}
          className="flex items-center gap-2 rounded-xl bg-indigo-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <span>{isUltimaEtapa ? 'Ver meu diagnóstico' : 'Avançar'}</span>
          <ChevronRight className="h-4 w-4" strokeWidth={2.5} />
        </button>
      </div>
    </div>
  );
}