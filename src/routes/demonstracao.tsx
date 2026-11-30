import React from 'react';
import { createFileRoute, useSearch, useNavigate } from '@tanstack/react-router';
import {
  Stethoscope,
  HeartPulse,
  PawPrint,
  Activity,
  Brain,
  Sparkles,
  UtensilsCrossed,
  Wheat,
  ShoppingBag,
  Wrench,
  CheckCircle2,
  XCircle,
  Info,
  Building2,
  MessageSquare,
  Users,
  CalendarDays,
  KanbanSquare,
  Wallet,
  Package,
  Bot,
  ChevronRight,
  ExternalLink,
  Pill,
  Smile,
  ArrowRight,
  RotateCcw,
} from 'lucide-react';
import { listDemoSectors, buildSectorOverview, parseDemoSector, MODULOS_EXTRA_NA_VENDA } from '../demo/demoSectors';
import { MODULO_DESCRICOES, MODULOS_ORDEM, ModuloChave } from '../demo/moduleDescriptions';
import { verticals } from '../config/verticals';
import { DemoPreview } from '../demo/DemoPreview';
import { DemoModulePreviews } from '../demo/DemoModulePreviews';
import { QuizDiagnostico } from '../demo/QuizDiagnosticoUI';
import { ResultadoDiagnostico } from '../demo/ResultadoDiagnostico';
import { diagnosticar } from '../demo/quizDiagnostico';
import type { RespostasQuiz, ResultadoDiagnostico as ResultadoDiagnosticoType } from '../demo/quizDiagnostico';

/** URL de contato — string vazia para não exibir o botão até ser preenchida. */
const DEMO_CONTACT_URL = '';

/** Mapa de ícones Lucide por setor. */
const ICONES_SETOR: Record<string, React.ComponentType<{ className?: string }>> = {
  odontologia: Smile,
  medicina: Stethoscope,
  veterinaria: PawPrint,
  fisioterapia: Activity,
  psicologia: Brain,
  estetica: Sparkles,
  restaurante: UtensilsCrossed,
  padaria: Wheat,
  loja: ShoppingBag,
  servicos: Wrench,
};

/** Mapa de ícones por módulo. */
const ICONES_MODULO: Record<ModuloChave, React.ComponentType<{ className?: string }>> = {
  clientes: Users,
  agenda: CalendarDays,
  vendas: KanbanSquare,
  mensagens: MessageSquare,
  financeiro: Wallet,
  ia: Bot,
};

/** Componente de ícone do setor (renderiza o componente Lucide correto). */
function SectorIcon({ chave, className }: { chave: string; className?: string }) {
  const Icon = ICONES_SETOR[chave] || Building2;
  return <Icon className={className} strokeWidth={2} />;
}

/** Componente de ícone do módulo. */
function ModuloIcon({ chave, className }: { chave: ModuloChave; className?: string }) {
  const Icon = ICONES_MODULO[chave] || Info;
  return <Icon className={className} strokeWidth={2} />;
}

/** Cartão de seleção de setor. */
function SectorCard({ sector, isSelected, onClick, key }: { sector: { chave: string; nome: string; icone: string }; isSelected: boolean; onClick: () => void; key?: React.Key }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={isSelected}
      className={`relative flex flex-col items-center gap-2 rounded-2xl border-2 p-4 transition-all min-h-[120px] w-full focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
        isSelected
          ? 'border-indigo-600 bg-indigo-50 shadow-lg ring-2 ring-indigo-200'
          : 'border-gray-200 bg-white hover:border-indigo-300 hover:bg-indigo-50'
      }`}
    >
      <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-100 text-indigo-700">
        <SectorIcon chave={sector.chave} className="h-6 w-6" />
      </div>
      <span className="text-sm font-semibold text-gray-900 text-center">{sector.nome}</span>
      {isSelected && (
        <span className="absolute top-2 right-2 flex h-5 w-5 items-center justify-center rounded-full bg-indigo-600 text-white text-[10px] font-bold">
          ✓
        </span>
      )}
    </button>
  );
}

/** Badge "Módulo extra". */
function ExtraBadge() {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
      Módulo extra
    </span>
  );
}

/** Seção de vocabulário do setor. */
type Vocabulario = ReturnType<typeof buildSectorOverview>['vocabulario'];
type AbasDaFicha = ReturnType<typeof buildSectorOverview>['abasDaFicha'];

interface VocabularioSectionProps {
  vocabulario: Vocabulario;
  mapaRegioes: string;
  abasDaFicha: AbasDaFicha;
}

function VocabularioSection({ vocabulario, mapaRegioes, abasDaFicha }: VocabularioSectionProps) {
  return (
    <section className="rounded-2xl border border-gray-200 bg-white p-4 sm:p-6">
      <h3 className="flex items-center gap-2 text-lg font-semibold text-gray-900">
        <Info className="h-5 w-5 text-indigo-600" />
        Como o Nech Flow fala com o seu negócio
      </h3>
      <dl className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4 text-sm">
        <div>
          <dt className="text-gray-500">Cliente</dt>
          <dd className="font-medium text-gray-900">{vocabulario.cliente}</dd>
        </div>
        <div>
          <dt className="text-gray-500">Agenda</dt>
          <dd className="font-medium text-gray-900">{vocabulario.agenda}</dd>
        </div>
        <div>
          <dt className="text-gray-500">Profissional</dt>
          <dd className="font-medium text-gray-900">{vocabulario.profissional}</dd>
        </div>
        <div>
          <dt className="text-gray-500">Agendamento</dt>
          <dd className="font-medium text-gray-900">{vocabulario.agendamento}</dd>
        </div>
      </dl>
      <div className="mt-4 flex flex-wrap items-center gap-2 text-sm">
        <span className="text-gray-500">Mapa de regiões:</span>
        <span className="font-medium text-gray-900 capitalize">{mapaRegioes}</span>
      </div>
      <div className="mt-4">
        <p className="text-sm text-gray-500">Abas da ficha neste setor:</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {abasDaFicha.map((aba) => (
            <span key={aba.chave} className="inline-flex items-center gap-1 rounded-full bg-gray-100 px-3 py-1 text-sm font-medium text-gray-700">
              {aba.nome}
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}

/** Cartão de módulo incluso. */
interface ModuloCardProps {
  modulo: ReturnType<typeof buildSectorOverview>['modulos'][0];
  key?: React.Key;
}

function ModuloInclusoCard({ modulo }: ModuloCardProps) {
  const Icon = ICONES_MODULO[modulo.chave];
  return (
    <article className="rounded-2xl border border-gray-200 bg-white p-4 sm:p-6">
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-100 text-indigo-700">
          <Icon className="h-5 w-5" strokeWidth={2} />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h4 className="font-semibold text-gray-900">{modulo.rotulo}</h4>
            {modulo.tag && <ExtraBadge />}
          </div>
          <p className="mt-1 text-sm text-gray-600">{modulo.descricao}</p>
          <ul className="mt-3 space-y-1.5 text-sm text-gray-700">
            {modulo.itens.map((item, i) => (
              <li key={i} className="flex items-start gap-2">
                <CheckCircle2 className="flex h-4 w-4 shrink-0 mt-0.5 text-indigo-600" strokeWidth={2.5} />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </article>
  );
}

/** Cartão de módulo não incluso. */
function ModuloNaoInclusoCard({ modulo }: ModuloCardProps) {
  const Icon = ICONES_MODULO[modulo.chave];
  return (
    <article className="rounded-2xl border border-gray-200 bg-gray-50 p-4 sm:p-6 opacity-70">
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gray-200 text-gray-500">
          <Icon className="h-5 w-5" strokeWidth={2} />
        </div>
        <div className="min-w-0 flex-1">
          <h4 className="font-semibold text-gray-900">{modulo.rotulo}</h4>
          <p className="mt-1 text-sm text-gray-600">{modulo.descricao}</p>
          <p className="mt-3 text-sm text-gray-500">Não vem incluído neste setor. Pode ser contratado à parte.</p>
        </div>
      </div>
    </article>
  );
}

/** Botão de contato (só aparece se DEMO_CONTACT_URL não estiver vazia). */
function ContactButton() {
  if (!DEMO_CONTACT_URL) return null;
  return (
    <div className="mt-8 rounded-2xl border border-indigo-200 bg-indigo-50 p-6 text-center">
      <h3 className="text-lg font-semibold text-indigo-900">Gostou do que viu?</h3>
      <p className="mt-2 text-sm text-indigo-700">Fale com a gente e veja como o Nech Flow pode ajudar o seu negócio.</p>
      <a
        href={DEMO_CONTACT_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="mt-4 inline-flex items-center gap-2 rounded-xl bg-indigo-700 px-6 py-3 text-sm font-semibold text-white hover:bg-indigo-800 transition-colors"
      >
        Falar com a Nech Flow
        <ExternalLink className="h-4 w-4" strokeWidth={2.5} />
      </a>
    </div>
  );
}

/** Tela de Boas-vindas inicial. */
function BoasVindasDemo({ onComecar }: { onComecar: () => void }) {
  return (
    <div className="text-center py-12 sm:py-16">
      <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-indigo-100 mx-auto mb-6">
        <Activity className="h-8 w-8 text-indigo-600" strokeWidth={2.5} />
      </div>
      <h1 className="font-display text-3xl sm:text-4xl font-bold text-gray-900">Nech Flow</h1>
      <h2 className="mt-2 text-lg sm:text-xl font-medium text-gray-700">Descubra quais módulos são ideais para o seu negócio</h2>
      <p className="mt-4 text-base sm:text-lg text-gray-500 max-w-2xl mx-auto">
        Responda 4 perguntas rápidas e receba um diagnóstico personalizado com os módulos recomendados,
        explicação aba por aba e um botão para entrar direto na demonstração interativa com dados de exemplo.
      </p>
      <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-4">
        <button
          type="button"
          onClick={onComecar}
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-700 px-8 py-4 text-base font-semibold text-white hover:bg-indigo-800 transition-colors shadow-lg shadow-indigo-700/25"
        >
          <span>Começar diagnóstico</span>
          <ArrowRight className="h-5 w-5" strokeWidth={2.5} />
        </button>
        <p className="text-sm text-gray-500 whitespace-nowrap">Leva menos de 1 minuto • 100% gratuito • Sem cadastro</p>
      </div>
    </div>
  );
}

/** Seção de setores e prévias (reutilizada do layout original). */
function SecaoSetoresEPrevias({ selectedSector, onSectorChange }: { selectedSector: string; onSectorChange: (chave: string) => void }) {
  const sectors = listDemoSectors();
  const overview = buildSectorOverview(selectedSector as any);
  const modulosInclusos = overview.modulos.filter((m) => m.incluido);
  const modulosNaoInclusos = overview.modulos.filter((m) => !m.incluido);

  return (
    <section aria-labelledby={overview.nome}>
      {/* Vocabulário, mapa, abas */}
      <VocabularioSection
        vocabulario={overview.vocabulario}
        mapaRegioes={overview.mapaRegioes}
        abasDaFicha={overview.abasDaFicha}
      />

      {/* Prévia prática — dados de exemplo do setor */}
      <DemoPreview setor={selectedSector as any} />

      {/* Prévias dos módulos Vendas, Mensagens e IA */}
      <DemoModulePreviews setor={selectedSector as any} />

      {/* Módulos incluídos */}
      {modulosInclusos.length > 0 && (
        <div className="mt-8">
          <h3 className="flex items-center gap-2 text-lg font-semibold text-gray-900">
            <CheckCircle2 className="h-5 w-5 text-indigo-600" strokeWidth={2.5} />
            Módulos incluídos
          </h3>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {modulosInclusos.map((modulo) => (
              <ModuloInclusoCard key={modulo.chave} modulo={modulo} />
            ))}
          </div>
        </div>
      )}

      {/* Módulos não incluídos */}
      {modulosNaoInclusos.length > 0 && (
        <div className="mt-8">
          <h3 className="flex items-center gap-2 text-lg font-semibold text-gray-900">
            <XCircle className="h-5 w-5 text-gray-500" strokeWidth={2.5} />
            Não vêm neste setor
          </h3>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {modulosNaoInclusos.map((modulo) => (
              <ModuloNaoInclusoCard key={modulo.chave} modulo={modulo} />
            ))}
          </div>
        </div>
      )}

      {/* Botão de contato */}
      <ContactButton />
    </section>
  );
}

export const Route = createFileRoute('/demonstracao')({
  validateSearch: (search) => ({
    setor: search.setor ?? '',
  }),
  component: () => {
    const navigate = useNavigate();
    const { setor: setorUrl } = useSearch({ strict: false });
    const sectors = listDemoSectors();
    const initialSector = parseDemoSector(setorUrl);
    const [selectedSector, setSelectedSector] = React.useState(initialSector);

    // Estados do fluxo de 3 telas
    type EstadoFluxo = 'boasvindas' | 'quiz' | 'resultado';
    const [estadoFluxo, setEstadoFluxo] = React.useState<EstadoFluxo>('boasvindas');
    const [resultadoQuiz, setResultadoQuiz] = React.useState<ResultadoDiagnosticoType | null>(null);
    const [respostasQuiz, setRespostasQuiz] = React.useState<RespostasQuiz | null>(null);

    // Atualiza a URL quando o setor muda (sem recarregar)
    React.useEffect(() => {
      navigate({ to: `/demonstracao?setor=${selectedSector}` as never, replace: true });
    }, [selectedSector, navigate]);

    const handleComecarQuiz = () => {
      setEstadoFluxo('quiz');
    };

    const handleResultadoQuiz = (resultado: ResultadoDiagnosticoType, respostas: RespostasQuiz) => {
      setResultadoQuiz(resultado);
      setRespostasQuiz(respostas);
      setEstadoFluxo('resultado');
    };

    const handleRefazerQuiz = () => {
      setResultadoQuiz(null);
      setRespostasQuiz(null);
      setEstadoFluxo('quiz');
    };

    const handleVoltarInicio = () => {
      setEstadoFluxo('boasvindas');
      setResultadoQuiz(null);
      setRespostasQuiz(null);
    };

    const handleMudarSetorNoQuiz = (setor: string) => {
      setSelectedSector(setor);
    };

    return (
      <div className="min-h-screen bg-gray-50 font-sans text-gray-900">
        {/* Faixa de aviso fixa */}
        <div className="sticky top-0 z-50 border-b border-amber-200 bg-amber-50 px-4 py-2 text-center text-xs font-medium text-amber-900 sm:px-6 lg:px-8">
          Demonstração: somente visualização. Nada é gravado.
        </div>

        {/* Conteúdo principal */}
        <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          {/* Header */}
          <header className="mb-8 text-center sm:mb-12">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-highlight mx-auto mb-4">
              <Activity className="h-7 w-7 text-highlight-foreground" strokeWidth={2.5} />
            </div>
            <h1 className="font-display text-3xl sm:text-4xl font-bold text-gray-900">Nech Flow</h1>
            <h2 className="mt-2 text-lg sm:text-xl font-medium text-gray-700">
              {estadoFluxo === 'boasvindas' ? 'Veja o Nech Flow funcionando no seu tipo de negócio' : 'Diagnóstico personalizado'}
            </h2>
            <p className="mt-2 text-sm sm:text-base text-gray-500 max-w-2xl mx-auto">
              {estadoFluxo === 'boasvindas'
                ? 'Escolha o setor abaixo e descubra quais módulos vêm incluídos, quais não vêm e o que cada um faz.'
                : estadoFluxo === 'quiz'
                ? 'Responda 4 perguntas rápidas para receber sua recomendação personalizada.'
                : 'Seus módulos ideais e como cada aba resolve suas dores.'}
            </p>
          </header>

          {/* Renderização condicional baseada no estado do fluxo */}
          {estadoFluxo === 'boasvindas' && (
            <>
              <BoasVindasDemo onComecar={handleComecarQuiz} />

              {/* Seleção de setor (acessível mesmo no fluxo de boas-vindas) */}
              <section className="mt-12 mb-8" aria-labelledby="setor-heading">
                <h3 id="setor-heading" className="sr-only">Escolha o tipo de negócio</h3>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                  {sectors.map((sector) => (
                    <SectorCard
                      key={sector.chave}
                      sector={sector}
                      isSelected={selectedSector === sector.chave}
                      onClick={() => setSelectedSector(sector.chave)}
                    />
                  ))}
                </div>
              </section>

              {/* Seção de setores e prévias completa */}
              <SecaoSetoresEPrevias selectedSector={selectedSector} onSectorChange={handleMudarSetorNoQuiz} />
            </>
          )}

          {estadoFluxo === 'quiz' && (
            <div className="max-w-3xl mx-auto">
              <QuizDiagnostico
                onResultado={handleResultadoQuiz}
                onVoltarInicio={handleVoltarInicio}
              />
            </div>
          )}

          {estadoFluxo === 'resultado' && resultadoQuiz && respostasQuiz && (
            <div className="max-w-4xl mx-auto">
              <ResultadoDiagnostico
                resultado={resultadoQuiz}
                respostas={respostasQuiz}
                onRefazer={handleRefazerQuiz}
              />
            </div>
          )}

          {/* Se estiver no quiz ou resultado, ainda mostra seletor de setor compacto no topo */}
          {(estadoFluxo === 'quiz' || estadoFluxo === 'resultado') && (
            <div className="mb-6 flex items-center justify-between">
              <h3 className="text-sm font-medium text-gray-700">Setor do diagnóstico:</h3>
              <select
                value={selectedSector}
                onChange={(e) => {
                  const novoSetor = e.target.value;
                  setSelectedSector(novoSetor);
                  // Se estiver no quiz, a seleção de setor já é a P1 - mas mantemos sincronizado
                }}
                className="rounded-xl border border-gray-300 bg-white px-3 py-2 text-sm font-medium text-gray-900 focus:outline-none focus:border-indigo-500"
              >
                {sectors.map((sector) => (
                  <option key={sector.chave} value={sector.chave}>
                    {sector.nome}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Botão para voltar ao início (quando no quiz ou resultado) */}
          {(estadoFluxo === 'quiz' || estadoFluxo === 'resultado') && (
            <div className="mt-8 text-center">
              <button
                type="button"
                onClick={handleVoltarInicio}
                className="inline-flex items-center gap-2 rounded-xl border border-gray-300 bg-white px-6 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors"
              >
                <RotateCcw className="h-4 w-4" strokeWidth={2.5} />
                Voltar à página inicial da demonstração
              </button>
            </div>
          )}
        </main>

        {/* Footer simples */}
        <footer className="border-t border-gray-200 bg-white py-6 text-center text-xs text-gray-500">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <p>Nech Flow · Atendimento com IA para várias empresas</p>
            <p className="mt-1">Dúvida → Entendimento → Necessidade → Solução → Confiança → Conversão</p>
          </div>
        </footer>
      </div>
    );
  },
});