import React from 'react';
import {
  ChevronLeft, ChevronRight, Check, Sparkles, Stethoscope, PawPrint, Activity,
  Brain, Scissors, UtensilsCrossed, Croissant, ShoppingBag, Wrench, User, Users, UsersRound, Building2,
} from 'lucide-react';
import {
  OPCOES_SETOR, OPCOES_TAMANHO, OPCOES_DORES_ATUAIS, OPCOES_DORES_CRESCIMENTO, RespostasQuiz,
} from './quizDiagnostico';
import type { VerticalKey } from '../config/verticals';

// Visual v3 (moderno) — mantém a paleta original (indigo + cinzas). Lógica idêntica à v1.
type EtapaQuiz = 'setor' | 'tamanho' | 'doresAtuais' | 'doresCrescimento';
const ETAPAS: EtapaQuiz[] = ['setor', 'tamanho', 'doresAtuais', 'doresCrescimento'];

const ROTULO_CURTO: Record<EtapaQuiz, string> = {
  setor: 'Negócio', tamanho: 'Equipe', doresAtuais: 'Dificuldades', doresCrescimento: 'Crescimento',
};
const TITULOS_ETAPA: Record<EtapaQuiz, string> = {
  setor: 'Qual é o seu tipo de negócio?',
  tamanho: 'Quantas pessoas trabalham no negócio?',
  doresAtuais: 'Quais são suas maiores dificuldades hoje?',
  doresCrescimento: 'O que mais impede você de crescer?',
};
const SUBTITULOS_ETAPA: Record<EtapaQuiz, string> = {
  setor: 'Escolha o setor que melhor representa sua atividade.',
  tamanho: 'Incluindo você. Isso ajuda a dimensionar os módulos.',
  doresAtuais: 'Pode marcar várias — usamos para recomendar os módulos certos.',
  doresCrescimento: 'Pode marcar várias — completam o seu diagnóstico.',
};

const ICONE_SETOR: Record<string, React.ElementType> = {
  odontologia: Sparkles, medicina: Stethoscope, veterinaria: PawPrint, fisioterapia: Activity,
  psicologia: Brain, estetica: Scissors, restaurante: UtensilsCrossed, padaria: Croissant,
  loja: ShoppingBag, servicos: Wrench,
};
const ICONE_TAMANHO: Record<string, React.ElementType> = {
  so_eu: User, '2_a_5': Users, '6_a_15': UsersRound, mais_de_15: Building2,
};


interface QuizDiagnosticoProps {
  onComplete: (respostas: RespostasQuiz) => void;
  onVoltarInicio?: () => void;
  setorInicial?: VerticalKey;
}

const cardBase =
  'group relative w-full overflow-hidden rounded-3xl border transition-all duration-300 ease-out active:scale-[0.98] focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2';
const cardOn = 'border-indigo-600 bg-gradient-to-br from-indigo-50 to-white ring-4 ring-indigo-100 shadow-lg shadow-indigo-100/70';
const cardOff = 'border-gray-200/80 bg-white/80 backdrop-blur-sm hover:-translate-y-1 hover:border-indigo-300 hover:shadow-xl hover:shadow-indigo-100/60';

function Selo() {
  return (
    <span className="absolute right-2.5 top-2.5 flex h-5 w-5 items-center justify-center rounded-full bg-indigo-600 text-white shadow-md animate-in zoom-in duration-200">
      <Check className="h-3 w-3" strokeWidth={3} />
    </span>
  );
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
  const progresso = Math.round(((etapaIndex + 1) / ETAPAS.length) * 100);

  const handleOpcaoClick = (chave: string, multiplo = false) => {
    setRespostas(prev => {
      if (multiplo) {
        const k = etapaAtual === 'doresAtuais' ? 'doresAtuais' : 'doresCrescimento';
        const atuais = prev[k] || [];
        return { ...prev, [k]: atuais.includes(chave) ? atuais.filter(c => c !== chave) : [...atuais, chave] };
      }
      if (etapaAtual === 'setor') return { ...prev, setor: chave as VerticalKey };
      if (etapaAtual === 'tamanho') return { ...prev, tamanho: chave };
      return prev;
    });
  };

  const handleAvancar = () => {
    if (isUltimaEtapa) return onComplete(respostas);
    setEtapaAtual(ETAPAS[etapaIndex + 1] ?? etapaAtual);
  };
  const handleVoltar = () => {
    if (isPrimeiraEtapa) return onVoltarInicio?.();
    setEtapaAtual(ETAPAS[etapaIndex - 1] ?? etapaAtual);
  };
  const podeAvancar = () => {
    if (etapaAtual === 'doresAtuais') return respostas.doresAtuais.length > 0;
    if (etapaAtual === 'doresCrescimento') return respostas.doresCrescimento.length > 0;
    return true;
  };

  const renderSetor = () => (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5" role="radiogroup" aria-label="Tipo de negócio">
      {OPCOES_SETOR.map(o => {
        const on = respostas.setor === o.chave;
        const Icone = ICONE_SETOR[o.chave] ?? Wrench;
        return (
          <button key={o.chave} type="button" role="radio" aria-checked={on}
            onClick={() => handleOpcaoClick(o.chave)}
            className={`${cardBase} flex min-h-[116px] flex-col items-center justify-center gap-2.5 p-4 ${on ? cardOn : cardOff}`}>
            <span className={`flex h-12 w-12 items-center justify-center rounded-2xl transition-all duration-300 group-hover:scale-110 ${on ? 'bg-gradient-to-br from-indigo-500 to-indigo-700 text-white shadow-lg shadow-indigo-200' : 'bg-indigo-100 text-indigo-700 group-hover:bg-indigo-200'}`}>
              <Icone className="h-6 w-6" strokeWidth={2} />
            </span>
            <span className="text-center text-sm font-semibold text-gray-900">{o.nome}</span>
            {on && <Selo />}
          </button>
        );
      })}
    </div>
  );

  const renderTamanho = () => (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" role="radiogroup" aria-label="Tamanho da equipe">
      {OPCOES_TAMANHO.map(o => {
        const on = respostas.tamanho === o.chave;
        const Icone = ICONE_TAMANHO[o.chave] ?? User;
        return (
          <button key={o.chave} type="button" role="radio" aria-checked={on}
            onClick={() => handleOpcaoClick(o.chave)}
            className={`${cardBase} flex min-h-[110px] flex-col items-center justify-center gap-3 p-5 ${on ? cardOn : cardOff}`}>
            <span className={`flex h-14 w-14 items-center justify-center rounded-2xl transition-all duration-300 group-hover:scale-110 ${on ? 'bg-gradient-to-br from-indigo-500 to-indigo-700 text-white shadow-lg shadow-indigo-200' : 'bg-gray-100 text-gray-600 group-hover:bg-indigo-100 group-hover:text-indigo-700'}`}>
              <Icone className="h-7 w-7" strokeWidth={2} />
            </span>
            <span className="text-center text-sm font-semibold text-gray-900">{o.nome}</span>
            {on && <Selo />}
          </button>
        );
      })}
    </div>
  );

  const renderMultiplas = (opcoes: typeof OPCOES_DORES_ATUAIS, k: 'doresAtuais' | 'doresCrescimento') => (
    <div className="grid gap-3 md:grid-cols-2" role="group" aria-label={k === 'doresAtuais' ? 'Dores atuais' : 'Dores de crescimento'}>
      {opcoes.map(o => {
        const on = respostas[k].includes(o.chave);
        return (
          <button key={o.chave} type="button" role="checkbox" aria-checked={on}
            onClick={() => handleOpcaoClick(o.chave, true)}
            className={`${cardBase} p-4 text-left ${on ? cardOn : cardOff}`}>
            <div className="flex items-start gap-3">
              <span className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border-2 transition-colors ${on ? 'border-indigo-600 bg-indigo-600' : 'border-gray-300 bg-white group-hover:border-indigo-400'}`}>
                {on && <Check className="h-3.5 w-3.5 text-white" strokeWidth={3} />}
              </span>
              <span className={`flex-1 text-sm leading-relaxed ${on ? 'font-medium text-indigo-900' : 'text-gray-800'}`}>{o.texto}</span>
            </div>
          </button>
        );
      })}
    </div>
  );

  const etapaConteudo = {
    setor: renderSetor,
    tamanho: renderTamanho,
    doresAtuais: () => renderMultiplas(OPCOES_DORES_ATUAIS, 'doresAtuais'),
    doresCrescimento: () => renderMultiplas(OPCOES_DORES_CRESCIMENTO, 'doresCrescimento'),
  }[etapaAtual];

  const qtdSelecionadas =
    etapaAtual === 'doresAtuais' ? respostas.doresAtuais.length
    : etapaAtual === 'doresCrescimento' ? respostas.doresCrescimento.length : null;

  return (
    <div className="relative flex min-h-[500px] flex-col rounded-[2rem] border border-gray-100 bg-gradient-to-b from-white to-indigo-50/40 p-5 shadow-2xl shadow-indigo-100/50 sm:p-8">
      <div aria-hidden className="pointer-events-none absolute -top-24 right-0 h-56 w-56 rounded-full bg-indigo-200/30 blur-3xl" />
      {/* Progresso */}
      <nav className="mb-8" aria-label="Progresso do diagnóstico">
        <div className="mb-3 flex items-center justify-between text-xs font-medium">
          <span className="rounded-full bg-indigo-100 px-2.5 py-1 text-indigo-700">Etapa {etapaIndex + 1} de {ETAPAS.length}</span>
          <span className="text-gray-500">{progresso}% concluído</span>
        </div>
        <div className="h-2.5 w-full overflow-hidden rounded-full bg-gray-100 shadow-inner">
          <div className="h-full rounded-full bg-gradient-to-r from-indigo-400 via-indigo-600 to-indigo-700 transition-all duration-700 ease-out" style={{ width: `${progresso}%` }} />
        </div>
        <ol className="mt-4 grid grid-cols-5 gap-2">
          {ETAPAS.map((etapa, i) => (
            <li key={etapa}>
              <button type="button" disabled={i > etapaIndex}
                onClick={() => i < etapaIndex && setEtapaAtual(etapa)}
                aria-current={i === etapaIndex ? 'step' : undefined}
                className={`flex w-full items-center justify-center gap-1.5 rounded-full px-2 py-2 text-xs font-medium transition-colors sm:text-sm ${
                  i < etapaIndex ? 'cursor-pointer bg-indigo-600 text-white hover:bg-indigo-700'
                  : i === etapaIndex ? 'bg-indigo-100 text-indigo-700 ring-1 ring-indigo-200'
                  : 'cursor-not-allowed bg-gray-100 text-gray-400'}`}>
                <span className="flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-bold">
                  {i < etapaIndex ? <Check className="h-3.5 w-3.5" strokeWidth={3} /> : i + 1}
                </span>
                <span className="hidden sm:inline">{ROTULO_CURTO[etapa]}</span>
              </button>
            </li>
          ))}
          <li className="flex items-center justify-center gap-1.5 rounded-full bg-gray-100 px-2 py-2 text-xs font-medium text-gray-400 sm:text-sm">
            <Sparkles className="h-4 w-4" /><span className="hidden sm:inline">Resultado</span>
          </li>
        </ol>
      </nav>

      <div className="flex-1">
        <header className="mb-6 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-2xl font-extrabold tracking-tight text-gray-900 sm:text-3xl">{TITULOS_ETAPA[etapaAtual]}</h2>
            <p className="mt-1 text-sm text-gray-600">{SUBTITULOS_ETAPA[etapaAtual]}</p>
          </div>
          {qtdSelecionadas !== null && (
            <span className={`rounded-full px-3 py-1 text-xs font-semibold ${qtdSelecionadas > 0 ? 'bg-indigo-600 text-white shadow-md animate-in zoom-in' : 'bg-gray-100 text-gray-500'}`}>
              {qtdSelecionadas} selecionada{qtdSelecionadas === 1 ? '' : 's'}
            </span>
          )}
        </header>
        <div key={etapaAtual} className="animate-in fade-in slide-in-from-bottom-4 duration-500">{etapaConteudo()}</div>
      </div>

      <div className="mt-8 flex items-center justify-between gap-4 border-t border-gray-200 pt-6">
        <button type="button" onClick={handleVoltar} disabled={isPrimeiraEtapa && !onVoltarInicio}
          className="flex items-center gap-2 rounded-full border border-gray-200 bg-white/80 px-5 py-3 backdrop-blur text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50">
          <ChevronLeft className="h-4 w-4" strokeWidth={2.5} />Voltar
        </button>
        {!podeAvancar() && <span className="hidden text-xs text-gray-500 sm:inline">Marque ao menos uma opção para continuar</span>}
        <button type="button" onClick={handleAvancar} disabled={!podeAvancar()}
          className="flex items-center gap-2 group/btn rounded-full bg-gradient-to-r from-indigo-600 to-indigo-700 px-7 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-200 transition-all hover:-translate-y-0.5 hover:shadow-xl hover:shadow-indigo-300 disabled:cursor-not-allowed disabled:opacity-50 disabled:shadow-none">
          {isUltimaEtapa ? 'Ver meu diagnóstico' : 'Avançar'}
          {isUltimaEtapa ? <Sparkles className="h-4 w-4" /> : <ChevronRight className="h-4 w-4 transition-transform group-hover/btn:translate-x-1" strokeWidth={2.5} />}
        </button>
      </div>
    </div>
  );
}
