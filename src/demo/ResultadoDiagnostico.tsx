import React from 'react';
import { ChevronRight, CheckCircle2, Sparkles, Users, CalendarDays, KanbanSquare, MessageSquare, Wallet, Package, Bot, ArrowRight, Phone } from 'lucide-react';
import { ModuloChave, getModuloDescricao, MODULOS_ORDEM } from './moduleDescriptions';
import { ResultadoDiagnostico as ResultadoDiagnosticoType, RespostasQuiz, buildSandboxConfig } from './quizDiagnostico';
import { verticals, VerticalKey } from '../config/verticals';
import { useSession } from '../app/SessionProvider';
import { useNavigate } from '@tanstack/react-router';
import { LeadForm } from './LeadForm';
import { montarDiagnosticoDemo } from './demoSession';

const ICONES_MODULO: Record<ModuloChave, React.ComponentType<{ className?: string }>> = {
  clientes: Users,
  agenda: CalendarDays,
  vendas: KanbanSquare,
  mensagens: MessageSquare,
  financeiro: Wallet,
  ia: Bot,
};

interface ResultadoDiagnosticoProps {
  resultado: ResultadoDiagnosticoType;
  respostas: RespostasQuiz;
  onRefazer: () => void;
}

export function ResultadoDiagnostico({ resultado, respostas, onRefazer }: ResultadoDiagnosticoProps) {
  const { setSandboxBusinessConfig, setSandboxLeads, getDefaultSandboxLeadsForBusiness } = useSession();
  const navigate = useNavigate();
  const [showLeadForm, setShowLeadForm] = React.useState(false);

  // Guarda: nunca renderizar tela vazia se o resultado ou as respostas não chegarem
  const v = respostas ? verticals[respostas.setor] : undefined;
  if (!resultado || !respostas || !v) {
    return (
      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-center">
        <h2 className="text-lg font-semibold text-amber-900">Não foi possível montar o seu diagnóstico</h2>
        <p className="mt-2 text-sm text-amber-800">Refaça o diagnóstico para ver os módulos recomendados.</p>
        <button
          type="button"
          onClick={onRefazer}
          className="mt-4 inline-flex items-center gap-2 rounded-xl bg-indigo-700 px-6 py-3 text-sm font-semibold text-white hover:bg-indigo-800 transition-colors"
        >
          Refazer diagnóstico
        </button>
      </div>
    );
  }

  const { setDemoDiagnostico } = useSession();

  const handleEntrarNaDemo = () => {
    // 1. Configura o sandboxBusinessConfig
    const config = buildSandboxConfig(respostas.setor, respostas.tamanho);
    setSandboxBusinessConfig(config);

    // 2. Define os leads de exemplo para esse businessId
    const leads = getDefaultSandboxLeadsForBusiness(config.id);
    setSandboxLeads(leads);

    // 3. Salva o diagnóstico para a sessão de demonstração
    const diag = montarDiagnosticoDemo(respostas, resultado);
    setDemoDiagnostico(diag);

    // 4. Navega para a rota raiz do app (modo sandbox)
    navigate({ to: '/' });
  };

  const getIconeModulo = (chave: ModuloChave) => {
    const Icon = ICONES_MODULO[chave] || Sparkles;
    return <Icon className="h-5 w-5" strokeWidth={2} />;
  };

  return (
    <div className="min-h-[500px] flex flex-col">
      {/* Header do resultado */}
      <header className="mb-8 text-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-indigo-100 mx-auto mb-4">
          <Sparkles className="h-8 w-8 text-indigo-600" strokeWidth={2.5} />
        </div>
        <h2 className="text-2xl sm:text-3xl font-bold text-gray-900">Diagnóstico concluído</h2>
        <p className="mt-2 text-base sm:text-lg text-gray-600 max-w-2xl mx-auto">
          {resultado.resumo}
        </p>
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
          <span className="inline-flex items-center gap-1 rounded-full bg-indigo-100 px-3 py-1 text-sm font-medium text-indigo-700">
            <span className="text-[10px] font-bold">{v.nome}</span>
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-gray-100 px-3 py-1 text-sm font-medium text-gray-700">
            {respostas.tamanho === 'so_eu' ? 'Negócio individual' : respostas.tamanho.replace('_', ' a ') + ' pessoas'}
          </span>
        </div>
      </header>

      {/* Módulos recomendados */}
      <section className="mb-8" aria-labelledby="modulos-heading">
        <h3 id="modulos-heading" className="flex items-center gap-2 text-lg font-semibold text-gray-900 mb-4">
          <CheckCircle2 className="h-5 w-5 text-indigo-600" strokeWidth={2.5} />
          Módulos ideais para o seu negócio
        </h3>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {MODULOS_ORDEM
            .filter(m => (resultado.modulosRecomendados ?? []).some(r => r.chave === m))
            .map(modulo => {
              const recomendado = resultado.modulosRecomendados.find(r => r.chave === modulo)!;
              const Icon = ICONES_MODULO[modulo];
              return (
                <article
                  key={modulo}
                  className="relative rounded-2xl border border-indigo-200 bg-indigo-50 p-5 sm:p-6"
                >
                  <div className="flex items-start gap-3">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-indigo-100 text-indigo-700">
                      <Icon className="h-6 w-6" strokeWidth={2} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <h4 className="font-semibold text-gray-900">{recomendado.rotulo}</h4>
                      <p className="mt-1 text-sm text-gray-600">{recomendado.descricao}</p>
                      <ul className="mt-3 space-y-1.5 text-sm text-gray-700">
                        {getModuloDescricao(modulo).itens.slice(0, 3).map((item, i) => (
                          <li key={i} className="flex items-start gap-2">
                            <CheckCircle2 className="flex h-4 w-4 shrink-0 mt-0.5 text-indigo-600" strokeWidth={2.5} />
                            <span>{item}</span>
                          </li>
                        ))}
                        {getModuloDescricao(modulo).itens.length > 3 && (
                          <li className="flex items-start gap-2 text-indigo-600">
                            <span>+{getModuloDescricao(modulo).itens.length - 3} mais</span>
                          </li>
                        )}
                      </ul>
                    </div>
                  </div>
                  <span className="absolute top-3 right-3 inline-flex items-center gap-1 rounded-full bg-indigo-600 px-2 py-0.5 text-[10px] font-semibold text-white">
                    Recomendado
                  </span>
                </article>
              );
            })}
        </div>
      </section>

      {/* Explicação por aba */}
      <section className="mb-8" aria-labelledby="abas-heading">
        <h3 id="abas-heading" className="flex items-center gap-2 text-lg font-semibold text-gray-900 mb-4">
          <Sparkles className="h-5 w-5 text-indigo-600" strokeWidth={2.5} />
          Como cada aba resolve suas dores
        </h3>
        <div className="space-y-4">
          {(resultado.explicacaoPorAba ?? []).map((explicacao, i) => (
            <article
              key={i}
              className="rounded-2xl border border-gray-200 bg-white p-5 sm:p-6"
            >
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-100 text-indigo-700">
                  <Sparkles className="h-5 w-5" strokeWidth={2} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <h4 className="font-semibold text-gray-900">{explicacao.aba}</h4>
                  </div>
                  <p className="mt-1 text-sm text-gray-600">{explicacao.comoResolveDor}</p>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {explicacao.subAbas.map(subAba => (
                      <span key={subAba.chave} className="inline-flex items-center gap-1 rounded-full bg-gray-100 px-2.5 py-0.5 text-xs font-medium text-gray-700">
                        {subAba.nome}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Botão "Quero isso no meu negócio" - abre formulário de lead */}
      <div className="mt-auto border-t border-gray-200 pt-6 space-y-4">
        <button
          type="button"
          onClick={() => setShowLeadForm(true)}
          className="w-full flex items-center justify-center gap-2 rounded-xl bg-emerald-700 px-8 py-4 text-base font-semibold text-white hover:bg-emerald-800 transition-colors shadow-lg shadow-emerald-700/25"
        >
          <Phone className="h-5 w-5" strokeWidth={2.5} />
          <span>Quero isso no meu negócio</span>
        </button>

        {/* Botão principal - Entrar na demonstração */}
        <button
          type="button"
          onClick={handleEntrarNaDemo}
          className="w-full flex items-center justify-center gap-2 rounded-xl bg-indigo-700 px-8 py-4 text-base font-semibold text-white hover:bg-indigo-800 transition-colors shadow-lg shadow-indigo-700/25"
        >
          <span>Entrar na demonstração</span>
          <ArrowRight className="h-5 w-5" strokeWidth={2.5} />
        </button>
        <p className="mt-4 text-center text-sm text-gray-500">
          Você será levado ao app real em <strong>Modo Sandbox Local</strong> — dados de exemplo, nada é gravado.
        </p>

        {/* Botão secundário - Refazer */}
        <button
          type="button"
          onClick={onRefazer}
          className="mt-4 w-full flex items-center justify-center gap-2 rounded-xl border border-gray-300 bg-white px-8 py-3 text-base font-medium text-gray-700 hover:bg-gray-50 transition-colors"
        >
          <ChevronRight className="h-4 w-4" strokeWidth={2.5} />
          Refazer diagnóstico
        </button>
      </div>

      {/* Formulário de lead (modal) */}
      {showLeadForm && (
        <LeadForm
          respostas={respostas}
          resultadoModulos={resultado.modulosRecomendados.map(m => m.rotulo)}
          onClose={() => setShowLeadForm(false)}
        />
      )}
    </div>
  );
}